"""Mapa de correlación entre características (curso, g_mapas_correlacion.m, p. 117-118).

Sirve para encontrar redundancia: si dos características están muy correlacionadas entre sí
contienen información parecida y se puede dejar solo una. Las características se ordenan por
agrupamiento jerárquico para que los bloques de variables redundantes queden juntos.

Salidas (resultados/seleccion/):
    04_mapa_correlacion.png          mapa completo, ordenado por agrupamiento
    04_mapa_correlacion_valores.png  igual, con el valor de r escrito en cada celda
    04_pares_redundantes.csv         pares con |r| >= umbral
    04_grupos_redundantes.csv        bloques de variables conectadas por |r| >= umbral

Uso:  python seleccion/04_mapa_correlacion.py [--umbral 0.9]
"""

import argparse

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from scipy.cluster.hierarchy import leaves_list, linkage
from scipy.spatial.distance import squareform

from utilidades import SALIDA, COLORES, grupo
from comun import train_preprocesado

ap = argparse.ArgumentParser()
ap.add_argument("--umbral", type=float, default=0.9)
a = ap.parse_args()

X, _ = train_preprocesado()
R = X.corr(method="pearson")

# orden por agrupamiento jerárquico con distancia 1 - |r|
dist = squareform((1 - R.abs()).clip(lower=0).to_numpy(), checks=False)
orden = R.columns[leaves_list(linkage(dist, method="average"))]
R = R.loc[orden, orden]


def dibujar(con_valores: bool, archivo: str):
    n = len(R)
    fig, ax = plt.subplots(figsize=(0.32 * n + 4, 0.32 * n + 2))
    im = ax.imshow(R, cmap="RdBu_r", vmin=-1, vmax=1)
    ax.set_xticks(range(n), R.columns, rotation=90, fontsize=7)
    ax.set_yticks(range(n), R.index, fontsize=7)
    for lbl in ax.get_xticklabels() + ax.get_yticklabels():
        lbl.set_color(COLORES[grupo(lbl.get_text())])
    if con_valores:
        for i in range(n):
            for j in range(n):
                v = R.iat[i, j]
                ax.text(j, i, f"{v:.1f}".replace("0.", "."), ha="center", va="center", fontsize=4.5,
                        color="white" if abs(v) > 0.6 else "black")
    fig.colorbar(im, ax=ax, shrink=0.6, label="r de Pearson")
    ax.set_title("Mapa de correlación entre características (train)\n"
                 "ordenado por agrupamiento; color del nombre = grupo")
    fig.tight_layout()
    fig.savefig(SALIDA / archivo, dpi=140)
    plt.close(fig)


dibujar(False, "04_mapa_correlacion.png")
dibujar(True, "04_mapa_correlacion_valores.png")

# pares redundantes
cols = list(R.columns)
pares = [(c1, c2, R.loc[c1, c2]) for i, c1 in enumerate(cols) for c2 in cols[i + 1:]
         if abs(R.loc[c1, c2]) >= a.umbral]
pares = pd.DataFrame(pares, columns=["caracteristica_1", "caracteristica_2", "r"])
pares = pares.reindex(pares["r"].abs().sort_values(ascending=False).index)
pares.to_csv(SALIDA / "04_pares_redundantes.csv", index=False, encoding="utf-8-sig")

# grupos: componentes conectados del grafo de pares redundantes
vecinos = {c: set() for c in cols}
for c1, c2, _ in pares.itertuples(index=False):
    vecinos[c1].add(c2)
    vecinos[c2].add(c1)
vistos, grupos = set(), []
for c in cols:
    if c in vistos or not vecinos[c]:
        continue
    pila, comp = [c], set()
    while pila:
        n = pila.pop()
        if n not in comp:
            comp.add(n)
            pila.extend(vecinos[n])
    vistos |= comp
    grupos.append(sorted(comp))
pd.DataFrame({"grupo": range(1, len(grupos) + 1), "n": [len(g) for g in grupos],
              "caracteristicas": [", ".join(g) for g in grupos]}).to_csv(
    SALIDA / "04_grupos_redundantes.csv", index=False, encoding="utf-8-sig")

print(f"{len(cols)} características, {len(pares)} pares con |r| >= {a.umbral}, {len(grupos)} grupos redundantes:")
for i, g in enumerate(grupos, 1):
    print(f"  {i}. ({len(g)}) {', '.join(g)}")
print(f"Si de cada grupo se deja una, quedan {len(cols) - sum(len(g) - 1 for g in grupos)} características.")
