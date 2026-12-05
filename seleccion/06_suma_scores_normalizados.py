"""Combinación por suma de scores normalizados (curso, e_seleccion_filtro.m, p. 97-100).

Cada filtro da scores en escalas distintas, así que primero se llevan a [0, 1] con min-max
(`normalize(..., 'range')` en el curso) y luego se suman. Máximo posible = número de filtros.

Nota: el script del curso ordena el resultado de menor a mayor, pero en estos tres filtros un
score más alto es mejor, así que aquí se ordena de mayor a menor.

Requiere haber corrido antes 01, 02 y 03.

Salidas (resultados/seleccion/):
    06_suma_normalizada.csv          score normalizado de cada filtro, suma y ranking
    06_suma_normalizada_barras.png   barras apiladas: cuánto aporta cada filtro a la suma

Uso:  python seleccion/06_suma_scores_normalizados.py [--k 15]
"""

import argparse

import matplotlib.pyplot as plt
import pandas as pd

from utilidades import SALIDA, grupo, leer_scores

FILTROS = {"Pearson |r|": ("01_pearson", "pearson_abs"),
           "Fisher score": ("02_fisher", "fisher"),
           "Gain Ratio": ("03_gain_ratio", "gain_ratio")}
COLOR_FILTRO = {"Pearson |r|": "#4c72b0", "Fisher score": "#dd8452", "Gain Ratio": "#55a868"}

ap = argparse.ArgumentParser()
ap.add_argument("--k", type=int, default=15, help="cuántas marcar como seleccionadas")
a = ap.parse_args()

scores = pd.DataFrame({nombre: leer_scores(arch)[col] for nombre, (arch, col) in FILTROS.items()})
norm = (scores - scores.min()) / (scores.max() - scores.min())
norm["suma"] = norm[list(FILTROS)].sum(axis=1)
norm = norm.sort_values("suma", ascending=False)
norm["ranking"] = range(1, len(norm) + 1)
norm["seleccionada_top_k"] = norm["ranking"] <= a.k
norm["grupo"] = [grupo(c) for c in norm.index]
norm.index.name = "caracteristica"
norm.to_csv(SALIDA / "06_suma_normalizada.csv", encoding="utf-8-sig")

t = norm.iloc[::-1]
fig, ax = plt.subplots(figsize=(9, max(6, 0.24 * len(t))))
izq = 0
for f in FILTROS:
    ax.barh(t.index, t[f], left=izq, color=COLOR_FILTRO[f], label=f)
    izq = izq + t[f]
ax.axhline(len(t) - a.k - 0.5, color="black", ls="--", lw=1)
ax.text(len(FILTROS), len(t) - a.k - 0.5, f" top {a.k} ", va="bottom", ha="right", fontsize=8)
ax.set_xlim(0, len(FILTROS))
ax.set_xlabel(f"suma de scores normalizados (máx. {len(FILTROS)})")
ax.set_title("Suma de scores normalizados (min-max) de los tres filtros")
ax.tick_params(axis="y", labelsize=8)
ax.legend(loc="lower right", fontsize=8)
fig.tight_layout()
fig.savefig(SALIDA / "06_suma_normalizada_barras.png", dpi=130)
plt.close(fig)

print(f"Top {a.k} por suma de scores normalizados:")
print(norm[list(FILTROS) + ["suma", "grupo"]].head(a.k).round(3).to_string())
