"""Crea la base SQLite `dengue.db` a partir de `dengue_gold_ml_corregido.csv`.

Estructura:
    entidades       una fila por entidad territorial (atributos que no cambian en el tiempo)
    dengue_semanal  una fila por entidad y semana epidemiológica (llave: entidad_id, semana_id)
    vista_gold      une las dos tablas y devuelve el CSV corregido tal cual, con sus 93 columnas
                    en el mismo orden

Uso (desde la carpeta Dengue):
    python scripts/crear_base_sql.py

Antes de terminar, el script lee `vista_gold` y comprueba que es idéntica al CSV.
"""

import sqlite3
import sys
from pathlib import Path

import pandas as pd

RAIZ = Path(__file__).resolve().parent.parent
CSV = RAIZ / "dengue_gold_ml_corregido.csv"
DB = RAIZ / "dengue.db"

LLAVE = ["entidad_id", "semana_id"]
COLS_ENTIDAD = [
    "entidad_id", "entidad_territorial", "tipo", "es_distrito",
    "latitud", "longitud", "elevacion_cabecera_m",
]


def tipo_sql(serie: pd.Series) -> str:
    if serie.name == "entidad_id" or serie.dtype == object:
        return "TEXT"
    if pd.api.types.is_integer_dtype(serie):
        return "INTEGER"
    return "REAL"


def crear_tabla(con, nombre, df, llave, extra=""):
    cols = ",\n    ".join(f'"{c}" {tipo_sql(df[c])}' + (" NOT NULL" if c in llave else "") for c in df.columns)
    pk = ", ".join(f'"{c}"' for c in llave)
    con.execute(f'CREATE TABLE "{nombre}" (\n    {cols},\n    PRIMARY KEY ({pk}){extra}\n)')
    marcas = ", ".join("?" for _ in df.columns)
    filas = df.astype(object).where(df.notna(), None).itertuples(index=False, name=None)
    con.executemany(f'INSERT INTO "{nombre}" VALUES ({marcas})', filas)


def main():
    df = pd.read_csv(CSV, encoding="utf-8-sig", dtype={"entidad_id": str})
    orden = list(df.columns)

    assert not df.duplicated(LLAVE).any(), "hay filas repetidas por entidad y semana"
    entidades = df[COLS_ENTIDAD].drop_duplicates()
    assert entidades["entidad_id"].is_unique, "una entidad tiene atributos distintos entre semanas"
    semanal = df.drop(columns=COLS_ENTIDAD[1:])

    if DB.exists():
        DB.unlink()
    con = sqlite3.connect(DB)
    con.execute("PRAGMA foreign_keys = ON")
    with con:
        crear_tabla(con, "entidades", entidades, ["entidad_id"])
        crear_tabla(
            con, "dengue_semanal", semanal, LLAVE,
            extra=',\n    FOREIGN KEY ("entidad_id") REFERENCES entidades ("entidad_id")',
        )
        con.execute('CREATE INDEX idx_semanal_particion ON dengue_semanal ("particion")')
        con.execute('CREATE INDEX idx_semanal_semana ON dengue_semanal ("semana_id")')
        seleccion = ", ".join(
            f'e."{c}"' if c in COLS_ENTIDAD[1:] else f's."{c}"' for c in orden
        )
        con.execute(
            f"CREATE VIEW vista_gold AS SELECT {seleccion} "
            "FROM dengue_semanal s JOIN entidades e USING (entidad_id)"
        )

    # Comprobación: la vista debe devolver exactamente el CSV.
    vista = pd.read_sql("SELECT * FROM vista_gold", con)
    con.close()
    a = df.sort_values(LLAVE).reset_index(drop=True)
    b = vista.sort_values(LLAVE).reset_index(drop=True)
    for c in orden:
        if a[c].dtype.kind in "fi" and b[c].dtype.kind in "fi":
            b[c] = b[c].astype(a[c].dtype)
    pd.testing.assert_frame_equal(a, b[orden], check_exact=False, rtol=1e-12)

    print(f"{DB.name}: {len(entidades)} entidades, {len(semanal)} filas semanales, "
          f"vista_gold con {len(orden)} columnas idéntica al CSV")


if __name__ == "__main__":
    sys.exit(main())
