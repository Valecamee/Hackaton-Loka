"""Filtro 2: Fisher score (curso, FisherScore.m).

    F_j = sum_c n_c (mu_cj - mu_j)^2  /  sum_c n_c var_cj

Separación entre las medias de las clases (alerta / sin alerta) dividida por la dispersión
dentro de cada clase. Más alto = la característica separa mejor las clases.

Salidas (resultados/seleccion/):
    02_fisher.csv                  score, ranking y grupo
    02_fisher_barras.png           ranking de Fisher score
    02_fisher_cajas_top8.png       distribución por clase de las 8 mejores (para ver la separación)

Uso:  python seleccion/02_fisher_score.py
"""

import matplotlib.pyplot as plt
import pandas as pd

from utilidades import SALIDA, barras, guardar_scores
from comun import train_preprocesado


def fisher_score(X: pd.DataFrame, y: pd.Series) -> pd.Series:
    mu = X.mean()
    num = sum((y == c).sum() * (X[y == c].mean() - mu) ** 2 for c in y.unique())
    den = sum((y == c).sum() * X[y == c].var() for c in y.unique())
    return num / den


X, y = train_preprocesado()
tabla = guardar_scores("02_fisher", fisher_score(X, y), "fisher")
barras(tabla, "fisher", "Fisher score con la alerta a 8 semanas (train)", "02_fisher_barras.png", "Fisher score")

top = list(tabla.index[:8])
fig, axes = plt.subplots(2, 4, figsize=(14, 6.5))
for ax, col in zip(axes.ravel(), top):
    ax.boxplot([X.loc[y == 0, col], X.loc[y == 1, col]], showfliers=False, widths=0.6,
               patch_artist=True, boxprops=dict(facecolor="#cfe2f3"), medianprops=dict(color="black"))
    ax.set_xticks([1, 2], ["sin alerta", "alerta"])
    ax.set_title(f"{col}\nF = {tabla.loc[col, 'fisher']:.3f}", fontsize=9)
    ax.set_ylabel("valor estandarizado (z)", fontsize=8)
fig.suptitle("Las 8 características con mayor Fisher score: distribución por clase (train, sin atípicos en el dibujo)")
fig.tight_layout()
fig.savefig(SALIDA / "02_fisher_cajas_top8.png", dpi=130)
plt.close(fig)

print("Top 15 por Fisher score:")
print(tabla[["fisher", "grupo"]].head(15).round(4).to_string())
