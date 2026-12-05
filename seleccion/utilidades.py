"""Utilidades compartidas por los scripts de selección de características."""

import sys
from pathlib import Path

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt  # noqa: E402
import pandas as pd  # noqa: E402

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ))

SALIDA = RAIZ / "resultados" / "seleccion"
SALIDA.mkdir(parents=True, exist_ok=True)

# Grupos de características, para colorear las gráficas
GRUPOS = [
    ("casos_", "Casos"), ("cambio_casos", "Casos"), ("incidencia_3", "Vecinos"),
    ("incidencia", "Incidencia"), ("umbral_", "Umbral"), ("nasa_qt", "Q(T)"),
    ("nasa_temp", "Temperatura"), ("nasa_hum", "Humedad"), ("nasa_lluvia", "Lluvia"),
    ("oni_", "ONI"), ("sen_", "Estacionalidad"), ("cos_", "Estacionalidad"),
    ("irca", "Agua (IRCA)"), ("camas", "Salud (camas)"), ("log_poblacion", "Población"),
]
COLORES = {
    "Casos": "#1f77b4", "Incidencia": "#4a90d9", "Vecinos": "#9467bd", "Umbral": "#17becf",
    "Q(T)": "#d62728", "Temperatura": "#ff7f0e", "Humedad": "#2ca02c", "Lluvia": "#8fbc8f",
    "ONI": "#8c564b", "Estacionalidad": "#e377c2", "Agua (IRCA)": "#bcbd22",
    "Salud (camas)": "#7f7f7f", "Población": "#aec7e8", "Geografía": "#c49c94",
}


def grupo(col: str) -> str:
    for prefijo, nombre in GRUPOS:
        if col.startswith(prefijo):
            return nombre
    return "Geografía"


def guardar_scores(nombre: str, scores: pd.Series, columna: str) -> pd.DataFrame:
    tabla = (scores.sort_values(ascending=False).rename(columna).to_frame()
             .assign(ranking=lambda t: range(1, len(t) + 1),
                     grupo=lambda t: [grupo(c) for c in t.index]))
    tabla.index.name = "caracteristica"
    tabla.to_csv(SALIDA / f"{nombre}.csv", encoding="utf-8-sig")
    return tabla


def leer_scores(nombre: str) -> pd.DataFrame:
    ruta = SALIDA / f"{nombre}.csv"
    if not ruta.exists():
        raise SystemExit(f"Falta {ruta.name}: corra primero el script que lo genera.")
    return pd.read_csv(ruta, index_col=0, encoding="utf-8-sig")


def barras(tabla: pd.DataFrame, columna: str, titulo: str, archivo: str, xlabel: str, k_marca=None):
    """Barras horizontales ordenadas, coloreadas por grupo de característica."""
    t = tabla.sort_values(columna)
    fig, ax = plt.subplots(figsize=(9, max(6, 0.24 * len(t))))
    ax.barh(t.index, t[columna], color=[COLORES[grupo(c)] for c in t.index])
    if k_marca:
        ax.axhline(len(t) - k_marca - 0.5, color="black", ls="--", lw=1)
        ax.text(ax.get_xlim()[1], len(t) - k_marca - 0.5, f" top {k_marca} ", va="bottom", ha="right", fontsize=8)
    ax.set_title(titulo)
    ax.set_xlabel(xlabel)
    ax.tick_params(axis="y", labelsize=8)
    leyenda(ax, t.index)
    fig.tight_layout()
    fig.savefig(SALIDA / archivo, dpi=130)
    plt.close(fig)


def leyenda(ax, cols):
    presentes = dict.fromkeys(grupo(c) for c in cols)
    handles = [plt.Rectangle((0, 0), 1, 1, color=COLORES[g]) for g in presentes]
    ax.legend(handles, presentes, fontsize=7, loc="lower right", title="Grupo", title_fontsize=8)
