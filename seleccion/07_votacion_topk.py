"""Combinación por votación top-k (curso, e_seleccion_filtro.m, p. 97-99).

Cada filtro vota por sus k mejores características; se cuentan los votos. Con tres filtros,
una característica puede tener de 0 a 3 votos. El curso advierte que suele haber empates
(p. 99): para desempatar se usa la suma de scores normalizados si existe (script 06).

Requiere haber corrido antes 01, 02 y 03.

Salidas (resultados/seleccion/):
    07_votacion_top{k}.csv             votos, en qué filtros quedó en el top-k y ranking
    07_votacion_top{k}.png             matriz característica x filtro (quién votó por quién)
    07_votos_segun_k.png               cómo cambian los votos al variar k (estabilidad)

Uso:  python seleccion/07_votacion_topk.py [--k 10]
"""

import argparse

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

from utilidades import SALIDA, COLORES, grupo, leer_scores

FILTROS = {"Pearson |r|": "01_pearson", "Fisher score": "02_fisher", "Gain Ratio": "03_gain_ratio"}

ap = argparse.ArgumentParser()
ap.add_argument("--k", type=int, default=10)
a = ap.parse_args()

rankings = pd.DataFrame({f: leer_scores(arch)["ranking"] for f, arch in FILTROS.items()})
desempate = None
if (SALIDA / "06_suma_normalizada.csv").exists():
    desempate = leer_scores("06_suma_normalizada")["suma"]


def votar(k: int) -> pd.DataFrame:
    en_top = rankings <= k
    t = en_top.astype(int)
    t["votos"] = t.sum(axis=1)
    t["ranking_promedio"] = rankings.mean(axis=1)
    if desempate is not None:
        t["suma_normalizada"] = desempate
        return t.sort_values(["votos", "suma_normalizada"], ascending=[False, False])
    return t.sort_values(["votos", "ranking_promedio"], ascending=[False, True])


tabla = votar(a.k)
tabla["grupo"] = [grupo(c) for c in tabla.index]
tabla.index.name = "caracteristica"
tabla.to_csv(SALIDA / f"07_votacion_top{a.k}.csv", encoding="utf-8-sig")

# matriz de votos: solo las que recibieron al menos un voto
con_voto = tabla[tabla["votos"] > 0]
fig, ax = plt.subplots(figsize=(6.5, max(4, 0.32 * len(con_voto))))
ax.imshow(con_voto[list(FILTROS)].to_numpy(), cmap="Greens", vmin=0, vmax=1.4, aspect="auto")
ax.set_xticks(range(len(FILTROS)), list(FILTROS), fontsize=9)
ax.set_yticks(range(len(con_voto)), [f"{c}  ({v})" for c, v in zip(con_voto.index, con_voto["votos"])], fontsize=8)
for lbl in ax.get_yticklabels():
    lbl.set_color(COLORES[grupo(lbl.get_text().split("  (")[0])])
for i in range(len(con_voto)):
    for j, f in enumerate(FILTROS):
        if con_voto[f].iat[i]:
            ax.text(j, i, f"#{rankings.loc[con_voto.index[i], f]}", ha="center", va="center", fontsize=7)
ax.set_title(f"Votación top-{a.k}: quién votó por quién\n(número = posición en ese filtro; entre paréntesis, votos)")
fig.tight_layout()
fig.savefig(SALIDA / f"07_votacion_top{a.k}.png", dpi=130)
plt.close(fig)

# estabilidad: votos según k
ks = list(range(3, 26))
interes = tabla.index[:20]
votos_k = pd.DataFrame({k: votar(k)["votos"] for k in ks}).loc[interes]
fig, ax = plt.subplots(figsize=(11, 0.32 * len(interes) + 2))
im = ax.imshow(votos_k.to_numpy(), cmap="YlGnBu", vmin=0, vmax=len(FILTROS), aspect="auto")
ax.set_xticks(range(len(ks)), ks, fontsize=8)
ax.set_yticks(range(len(interes)), interes, fontsize=8)
ax.axvline(ks.index(a.k) if a.k in ks else -1, color="red", lw=1.5)
ax.set_xlabel("k (tamaño del top de cada filtro)")
ax.set_title(f"Votos según k (rojo = k elegido). Las filas que se oscurecen pronto son las más estables")
fig.colorbar(im, ax=ax, label="votos", ticks=range(len(FILTROS) + 1))
fig.tight_layout()
fig.savefig(SALIDA / "07_votos_segun_k.png", dpi=130)
plt.close(fig)

print(f"Votación top-{a.k} (filtros: {', '.join(FILTROS)}):")
print(tabla[tabla["votos"] > 0][list(FILTROS) + ["votos", "grupo"]].to_string())
print("\nResumen:", {v: int((tabla["votos"] == v).sum()) for v in range(len(FILTROS), 0, -1)}, "(votos: n características)")
