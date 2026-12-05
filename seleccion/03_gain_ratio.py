"""Filtro 3: Gain Ratio (curso, GainRatio.m y entropy_calc.m).

    GR_j = (H(Y) - H(Y | X_j)) / H(X_j)

Ganancia de información de la característica (cuánto reduce la incertidumbre sobre la
alerta) dividida por su propia entropía, para no favorecer variables con muchos valores.
Las características se discretizan en `--bins` intervalos (el curso usa 5).

Discretización:
    ancho     intervalos de igual ancho, como `discretize` de Matlab en el curso (por defecto)
    cuantiles intervalos con el mismo número de datos; útil porque los casos son muy
              asimétricos y con igual ancho casi todo cae en el primer intervalo

Salidas (resultados/seleccion/):
    03_gain_ratio.csv            score, ranking y grupo
    03_gain_ratio_barras.png     ranking de Gain Ratio

Uso:  python seleccion/03_gain_ratio.py [--bins 5] [--discretizacion ancho|cuantiles]
"""

import argparse

import numpy as np
import pandas as pd

from utilidades import barras, guardar_scores
from comun import train_preprocesado


def entropia(v) -> float:
    p = pd.Series(v).value_counts(normalize=True).to_numpy()
    return float(-(p * np.log2(p)).sum())


def discretizar(x: pd.Series, bins: int, modo: str) -> np.ndarray:
    if modo == "cuantiles":
        return pd.qcut(x, bins, labels=False, duplicates="drop").to_numpy()
    bordes = np.linspace(x.min(), x.max(), bins + 1)
    return np.clip(np.digitize(x, bordes[1:-1]), 0, bins - 1)


def gain_ratio(X: pd.DataFrame, y: pd.Series, bins: int, modo: str) -> pd.Series:
    hy = entropia(y)
    out = {}
    for col in X.columns:
        xd = discretizar(X[col], bins, modo)
        h_cond = sum((xd == v).mean() * entropia(y[xd == v]) for v in np.unique(xd))
        hx = entropia(xd)
        out[col] = (hy - h_cond) / hx if hx > 0 else 0.0
    return pd.Series(out)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--bins", type=int, default=5)
    ap.add_argument("--discretizacion", choices=["ancho", "cuantiles"], default="ancho")
    a = ap.parse_args()

    X, y = train_preprocesado()
    tabla = guardar_scores("03_gain_ratio", gain_ratio(X, y, a.bins, a.discretizacion), "gain_ratio")
    barras(tabla, "gain_ratio",
           f"Gain Ratio con la alerta a 8 semanas (train, {a.bins} intervalos de {a.discretizacion})",
           "03_gain_ratio_barras.png", "Gain Ratio")
    print(f"Top 15 por Gain Ratio ({a.bins} intervalos, {a.discretizacion}):")
    print(tabla[["gain_ratio", "grupo"]].head(15).round(4).to_string())
