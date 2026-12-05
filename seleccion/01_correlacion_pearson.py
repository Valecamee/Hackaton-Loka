"""Filtro 1: correlación de Pearson con la clase (curso, correlacionPearson.m).

Para cada característica se calcula r entre ella y la etiqueta (alerta a 8 semanas) y se
ordena por |r|: interesa la magnitud, no el signo.

Salidas (resultados/seleccion/):
    01_pearson.csv           |r|, r con signo, ranking y grupo
    01_pearson_barras.png    ranking de |r| (gris claro = relación negativa)

Uso:  python seleccion/01_correlacion_pearson.py
"""

import matplotlib.pyplot as plt

from utilidades import SALIDA, COLORES, grupo, guardar_scores, leyenda
from comun import train_preprocesado

X, y = train_preprocesado()
r = X.corrwith(y.astype(float))

tabla = guardar_scores("01_pearson", r.abs(), "pearson_abs")
tabla["r_con_signo"] = r.reindex(tabla.index)
tabla.to_csv(SALIDA / "01_pearson.csv", encoding="utf-8-sig")

t = tabla.sort_values("pearson_abs")
fig, ax = plt.subplots(figsize=(9, max(6, 0.24 * len(t))))
colores = [COLORES[grupo(c)] for c in t.index]
barras = ax.barh(t.index, t["pearson_abs"], color=colores)
for b, signo in zip(barras, t["r_con_signo"]):
    if signo < 0:
        b.set_hatch("///")
        b.set_edgecolor("white")
ax.set_title("Correlación de Pearson con la alerta a 8 semanas (train)\nrayado = relación negativa")
ax.set_xlabel("|r|")
ax.tick_params(axis="y", labelsize=8)
leyenda(ax, t.index)
fig.tight_layout()
fig.savefig(SALIDA / "01_pearson_barras.png", dpi=130)
plt.close(fig)

print("Top 15 por |r| de Pearson:")
print(tabla[["r_con_signo", "pearson_abs", "grupo"]].head(15).round(3).to_string())
