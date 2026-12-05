"""Wrapper: selección secuencial hacia adelante o hacia atrás (curso, f_selection_wrappers.m,
`sequentialfs`, p. 103-114).

Hacia adelante: se parte de 0 características y en cada paso se agrega la que más mejora el
desempeño junto con las ya elegidas. Hacia atrás: se parte de todas y en cada paso se quita la
que menos aporta.

Como pide el curso (p. 110), la búsqueda se hace con EL MISMO clasificador que se va a usar.
Adaptación a series de tiempo: en vez de validación cruzada aleatoria (mezclaría semanas
futuras con pasadas) se entrena con train y se evalúa en validación 2024. El test 2025 no se
toca. El preprocesamiento (mediana y z-score) se ajusta solo con train.

Métrica: PR-AUC (average precision), adecuada porque las alertas son minoría. Se reporta
también el MCC con umbral 0.5, la métrica de los notebooks del curso.

El curso advierte que los wrappers tienden al sobre-entrenamiento (p. 103). Por eso, además del
mejor subconjunto, se propone el MÁS PEQUEÑO cuyo PR-AUC queda a menos de `--tolerancia` del
mejor.

Salidas (resultados/seleccion/):
    05_wrapper_{modelo}_{direccion}.csv   historial paso a paso
    05_wrapper_{modelo}_{direccion}.png   curva PR-AUC según el número de características
    05_wrapper_{modelo}_{direccion}_seleccion.txt   subconjunto propuesto

Uso:
    python seleccion/05_wrapper.py --modelo logistica
    python seleccion/05_wrapper.py --modelo naive_bayes --direccion atras
    python seleccion/05_wrapper.py --modelo random_forest --candidatas 25   # top 25 de la suma (06)
Modelos: naive_bayes, logistica, random_forest, xgboost, mlp
"""

import argparse
import time

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
from sklearn.metrics import average_precision_score, matthews_corrcoef

from utilidades import SALIDA, COLORES, grupo, leer_scores
from comun import Preprocesador, cargar


def crear_modelo(nombre: str):
    if nombre == "naive_bayes":
        from sklearn.naive_bayes import GaussianNB
        return GaussianNB()
    if nombre == "logistica":
        from sklearn.linear_model import LogisticRegression
        return LogisticRegression(max_iter=2000)
    if nombre == "random_forest":
        from sklearn.ensemble import RandomForestClassifier
        return RandomForestClassifier(n_estimators=200, min_samples_leaf=5, n_jobs=-1, random_state=0)
    if nombre == "xgboost":
        try:
            from xgboost import XGBClassifier
        except ImportError:
            raise SystemExit("Falta xgboost: python -m pip install xgboost")
        return XGBClassifier(n_estimators=200, max_depth=4, learning_rate=0.1, subsample=0.8,
                             eval_metric="logloss", n_jobs=-1, random_state=0)
    if nombre == "mlp":
        from sklearn.neural_network import MLPClassifier
        # pocas neuronas: regla del curso N >= 5M (1.665 datos de train)
        return MLPClassifier(hidden_layer_sizes=(8,), alpha=1e-3, max_iter=2000,
                             early_stopping=True, random_state=0)
    raise SystemExit(f"Modelo desconocido: {nombre}")


def evaluar(modelo_nombre, Xtr, ytr, Xva, yva, cols):
    m = crear_modelo(modelo_nombre).fit(Xtr[cols], ytr)
    p = m.predict_proba(Xva[cols])[:, 1]
    return average_precision_score(yva, p), matthews_corrcoef(yva, (p >= 0.5).astype(int))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--modelo", default="logistica",
                    choices=["naive_bayes", "logistica", "random_forest", "xgboost", "mlp"])
    ap.add_argument("--direccion", default="adelante", choices=["adelante", "atras"])
    ap.add_argument("--max", type=int, default=20, help="adelante: máximo de características a agregar")
    ap.add_argument("--candidatas", type=int, default=0,
                    help="0 = todas; N = solo las N mejores de la suma normalizada (script 06)")
    ap.add_argument("--tolerancia", type=float, default=0.01)
    a = ap.parse_args()

    datos, cols, _ = cargar()
    Xtr, ytr = datos["train"]
    Xva, yva = datos["validacion_2024"]
    pre = Preprocesador().ajustar(Xtr)
    Xtr, Xva = pre.transformar(Xtr), pre.transformar(Xva)

    if a.candidatas:
        cols = list(leer_scores("06_suma_normalizada").index[: a.candidatas])
    print(f"Wrapper {a.direccion} con {a.modelo}: {len(cols)} candidatas, "
          f"train {len(Xtr)} filas, validación 2024 {len(Xva)} filas")

    t0 = time.time()
    historial = []
    if a.direccion == "adelante":
        elegidas, restantes = [], list(cols)
        while restantes and len(elegidas) < a.max:
            res = {c: evaluar(a.modelo, Xtr, ytr, Xva, yva, elegidas + [c]) for c in restantes}
            mejor = max(res, key=lambda c: res[c][0])
            elegidas.append(mejor)
            restantes.remove(mejor)
            historial.append((len(elegidas), "agrega", mejor, *res[mejor], list(elegidas)))
            print(f"  {len(elegidas):2d}. + {mejor:40s} PR-AUC={res[mejor][0]:.3f}  MCC={res[mejor][1]:.3f}")
    else:
        actuales = list(cols)
        historial.append((len(actuales), "inicio", "", *evaluar(a.modelo, Xtr, ytr, Xva, yva, actuales), list(actuales)))
        print(f"  {len(actuales):2d}. todas                                   PR-AUC={historial[-1][3]:.3f}")
        while len(actuales) > 1:
            res = {c: evaluar(a.modelo, Xtr, ytr, Xva, yva, [x for x in actuales if x != c]) for c in actuales}
            quitar = max(res, key=lambda c: res[c][0])   # la que al quitarla deja el mejor desempeño
            actuales.remove(quitar)
            historial.append((len(actuales), "quita", quitar, *res[quitar], list(actuales)))
            print(f"  {len(actuales):2d}. - {quitar:40s} PR-AUC={res[quitar][0]:.3f}  MCC={res[quitar][1]:.3f}")

    h = pd.DataFrame(historial, columns=["n_caracteristicas", "accion", "caracteristica",
                                         "pr_auc_val2024", "mcc_val2024", "subconjunto"])
    mejor = h.loc[h["pr_auc_val2024"].idxmax()]
    cercanas = h[h["pr_auc_val2024"] >= mejor["pr_auc_val2024"] - a.tolerancia]
    propuesta = cercanas.loc[cercanas["n_caracteristicas"].idxmin()]
    todas = evaluar(a.modelo, Xtr, ytr, Xva, yva, list(cols))[0]
    azar = yva.mean()

    base = f"05_wrapper_{a.modelo}_{a.direccion}"
    h.assign(subconjunto=h["subconjunto"].map(", ".join)).to_csv(SALIDA / f"{base}.csv", index=False, encoding="utf-8-sig")
    with open(SALIDA / f"{base}_seleccion.txt", "w", encoding="utf-8") as f:
        f.write(f"Wrapper {a.direccion} con {a.modelo} (evaluado en validación 2024, PR-AUC)\n")
        f.write(f"Mejor: {mejor['n_caracteristicas']} características, PR-AUC={mejor['pr_auc_val2024']:.3f}\n")
        f.write(f"Propuesta (la más pequeña a <= {a.tolerancia} del mejor): {propuesta['n_caracteristicas']} "
                f"características, PR-AUC={propuesta['pr_auc_val2024']:.3f}\n")
        f.write(f"Referencias: todas las candidatas PR-AUC={todas:.3f}; azar (proporción de alertas)={azar:.3f}\n\n")
        f.write("\n".join(propuesta["subconjunto"]) + "\n")

    fig, ax = plt.subplots(figsize=(11, 6))
    ax.plot(h["n_caracteristicas"], h["pr_auc_val2024"], "o-", color="#333", label="PR-AUC validación 2024")
    ax.plot(h["n_caracteristicas"], h["mcc_val2024"], "s--", color="#999", ms=4, label="MCC (umbral 0.5)")
    ax.axhline(todas, color="#1f77b4", ls=":", label=f"todas las candidatas ({todas:.3f})")
    ax.axhline(azar, color="#d62728", ls=":", label=f"azar ({azar:.3f})")
    ax.axvline(propuesta["n_caracteristicas"], color="green", lw=1.5, alpha=0.6,
               label=f"propuesta: {propuesta['n_caracteristicas']} características")
    if a.direccion == "adelante":
        for _, r in h.iterrows():
            ax.annotate(r["caracteristica"], (r["n_caracteristicas"], r["pr_auc_val2024"]),
                        textcoords="offset points", xytext=(3, 6), rotation=55, fontsize=7,
                        color=COLORES[grupo(r["caracteristica"])])
        bajo, alto = ax.get_ylim()
        ax.set_ylim(bajo, alto + 0.25 * (alto - bajo))   # espacio para los nombres
    ax.xaxis.set_major_locator(plt.MaxNLocator(integer=True))
    ax.set_xlabel("número de características")
    ax.set_ylabel("desempeño en validación 2024")
    ax.set_title(f"Wrapper {a.direccion} con {a.modelo} ({time.time() - t0:.0f} s)")
    ax.legend(fontsize=8, loc="lower right")
    ax.grid(alpha=0.3)
    fig.tight_layout()
    fig.savefig(SALIDA / f"{base}.png", dpi=130)
    plt.close(fig)

    print(f"\nMejor: {mejor['n_caracteristicas']} características, PR-AUC={mejor['pr_auc_val2024']:.3f}")
    print(f"Propuesta: {propuesta['n_caracteristicas']} características, PR-AUC={propuesta['pr_auc_val2024']:.3f} "
          f"(todas={todas:.3f}, azar={azar:.3f})")
    print("  " + "\n  ".join(propuesta["subconjunto"]))


if __name__ == "__main__":
    main()
