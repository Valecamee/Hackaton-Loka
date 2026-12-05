"""Carga común para todos los modelos: objetivo de alerta a 8 semanas.

Lee la base del equipo (`dengue.db`, vista `vista_gold`, la misma del CSV corregido).

Objetivo (misma regla que la base usa para y_alerta_4sem, verificada al 100 %):
    y_casos_acum_8sem(t) = casos de las semanas t+1 ... t+8 de la entidad
    umbral_p90_8sem(t)   = percentil 90 de las sumas móviles de 8 semanas que caben
                           completas en las últimas 52 semanas hasta t (45 ventanas)
    y_alerta_8sem(t)     = 1 si y_casos_acum_8sem(t) > umbral_p90_8sem(t)

Sin fuga de información:
    - El umbral solo usa semanas <= t (el pasado).
    - Una fila es apta solo si sus 8 semanas futuras están en su misma partición: la
      etiqueta de train nunca usa casos de 2024, ni la de validación casos de 2025.
    - Las columnas y_* de la base (el futuro) nunca entran como características.
"""

import sqlite3
from pathlib import Path

import numpy as np
import pandas as pd

RAIZ = Path(__file__).resolve().parent
DB = RAIZ / "dengue.db"

HORIZONTE = 8
VENTANA_HISTORIA = 52
OBJETIVO = f"y_alerta_{HORIZONTE}sem"
PARTICIONES = ["train", "validacion_2024", "test_2025"]

# Columnas que nunca entran al modelo
NO_ENTRADAS = {
    # identificadores y partición
    "entidad_id", "entidad_territorial", "tipo", "semana_id", "fecha_inicio", "particion",
    # el año solo identifica la partición (no se puede extrapolar a 2025); la semana ya
    # entra como sen_semana / cos_semana
    "anio_epi", "semana_epi",
    "apto_t1", "apto_4sem", "apto_alerta_t1", "apto_alerta_4sem",
    # el futuro (fuga) y objetivos de otros horizontes
    "y_casos_t1", "y_casos_acum_4sem", "y_casos_t4", "y_alerta_t1", "y_alerta_4sem",
    "umbral_p90_t1", "umbral_p90_4sem",
    # metadatos de la base corregida
    "fuente_casos", "fuente_nasa", "fuente_ideam", "fuente_qt", "fuente_irca",
    "fuente_camas", "fuente_poblacion", "fuente_oni",
    "casos_boletin_negativo", "casos_publicado_boletin",  # solo existen en 2026
}


def leer_base() -> pd.DataFrame:
    with sqlite3.connect(DB) as con:
        return pd.read_sql("SELECT * FROM vista_gold", con)


def agregar_objetivo(d: pd.DataFrame) -> pd.DataFrame:
    d = d.sort_values(["entidad_id", "semana_id"]).reset_index(drop=True)
    casos = d.groupby("entidad_id")["casos_t"]

    acum = f"y_casos_acum_{HORIZONTE}sem"
    umbral = f"umbral_p90_{HORIZONTE}sem"
    apto = f"apto_alerta_{HORIZONTE}sem"

    d[acum] = sum(casos.shift(-k) for k in range(1, HORIZONTE + 1))
    suma_movil = casos.transform(lambda s: s.rolling(HORIZONTE).sum())
    n_ventanas = VENTANA_HISTORIA - HORIZONTE + 1
    d[umbral] = suma_movil.groupby(d["entidad_id"]).transform(
        lambda s: s.rolling(n_ventanas, min_periods=n_ventanas).quantile(0.9)
    )
    particion_futura = d.groupby("entidad_id")["particion"].shift(-HORIZONTE)
    d[apto] = (
        d[acum].notna() & d[umbral].notna()
        & (particion_futura == d["particion"]) & d["particion"].isin(PARTICIONES)
    ).astype(int)
    d[OBJETIVO] = np.where(d[apto] == 1, (d[acum] > d[umbral]).astype(float), np.nan)
    return d


def columnas_entrada(d: pd.DataFrame, solo_nasa: bool = True) -> list:
    excluir = NO_ENTRADAS | {OBJETIVO, f"y_casos_acum_{HORIZONTE}sem", f"apto_alerta_{HORIZONTE}sem"}
    cols = [c for c in d.columns if c not in excluir and pd.api.types.is_numeric_dtype(d[c])]
    if solo_nasa:  # IDEAM tiene entre 29 % y 76 % de faltantes
        cols = [c for c in cols if not c.startswith("ideam_")]
    return cols


def cargar(solo_nasa: bool = True):
    """Devuelve ({'train': (X, y), 'validacion_2024': ..., 'test_2025': ...}, columnas, tabla completa).

    La tabla completa incluye provisional_2026 (sin etiqueta) para la demo de alertas actuales.
    """
    d = agregar_objetivo(leer_base())
    cols = columnas_entrada(d, solo_nasa)
    aptas = d[d[f"apto_alerta_{HORIZONTE}sem"] == 1]
    datos = {
        p: (aptas.loc[aptas["particion"] == p, cols].reset_index(drop=True),
            aptas.loc[aptas["particion"] == p, OBJETIVO].astype(int).reset_index(drop=True))
        for p in PARTICIONES
    }
    return datos, cols, d


class Preprocesador:
    """Pasos 1 y 2 del curso, con parámetros estimados SOLO en train (p. 46).

    - Valores atípicos: no se eliminan; los picos epidémicos son información real (p. 43).
    - Faltantes: mediana de train.
    - Normalización: z-score con media y desviación de train.
    """

    def ajustar(self, X: pd.DataFrame):
        self.mediana = X.median()
        Xi = X.fillna(self.mediana)
        self.media, self.desv = Xi.mean(), Xi.std().replace(0, 1)
        return self

    def transformar(self, X: pd.DataFrame) -> pd.DataFrame:
        return (X.fillna(self.mediana) - self.media) / self.desv


def train_preprocesado(solo_nasa: bool = True):
    """X de entrenamiento imputado y estandarizado, y su etiqueta: lo que usan los filtros."""
    datos, cols, _ = cargar(solo_nasa)
    X, y = datos["train"]
    return Preprocesador().ajustar(X).transformar(X), y
