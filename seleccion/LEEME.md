# Selección de características

Métodos del curso de Reconocimiento de Patrones (*Extracción, Pre-procesamiento y Selección de Características*), aplicados a la alerta a 8 semanas (`y_alerta_8sem`, ver `comun.py`).

Todo se calcula **solo con train**, como pide el curso (p. 96 y 112). El wrapper evalúa en validación 2024. El test 2025 no se usa en ningún paso.

## Cómo correrlo

Desde la carpeta `Dengue`, en este orden (06 y 07 usan los resultados de 01, 02 y 03):

```bash
python seleccion/01_correlacion_pearson.py
python seleccion/02_fisher_score.py
python seleccion/03_gain_ratio.py                 # --bins 5 --discretizacion ancho|cuantiles
python seleccion/04_mapa_correlacion.py           # --umbral 0.9
python seleccion/05_wrapper.py --modelo logistica # naive_bayes | random_forest | xgboost | mlp ; --direccion adelante|atras
python seleccion/06_suma_scores_normalizados.py   # --k 15
python seleccion/07_votacion_topk.py              # --k 10
```

Requiere `pandas`, `numpy`, `scipy`, `matplotlib`, `scikit-learn` y, para XGBoost, `xgboost`.

## Qué hace cada script

| Script | Método del curso | Archivo del curso | Salidas en `resultados/seleccion/` |
|---|---|---|---|
| 01 | Filtro: correlación de Pearson con la clase | `correlacionPearson.m` | `01_pearson.csv`, `01_pearson_barras.png` |
| 02 | Filtro: Fisher score | `FisherScore.m` | `02_fisher.csv`, `02_fisher_barras.png`, `02_fisher_cajas_top8.png` |
| 03 | Filtro: Gain Ratio (5 intervalos) | `GainRatio.m` | `03_gain_ratio.csv`, `03_gain_ratio_barras.png` |
| 04 | Mapa de correlación entre características | `g_mapas_correlacion.m` | `04_mapa_correlacion*.png`, `04_pares_redundantes.csv`, `04_grupos_redundantes.csv` |
| 05 | Wrapper secuencial hacia adelante o hacia atrás | `f_selection_wrappers.m` | `05_wrapper_{modelo}_{direccion}.csv/.png/_seleccion.txt` |
| 06 | Combinación: suma de scores normalizados (min-max) | `e_seleccion_filtro.m` | `06_suma_normalizada.csv`, `06_suma_normalizada_barras.png` |
| 07 | Combinación: votación top-k | `e_seleccion_filtro.m` | `07_votacion_top{k}.csv/.png`, `07_votos_segun_k.png` |

## Decisiones

- **Preprocesamiento** (`Preprocesador` en `comun.py`): faltantes con la mediana de train y z-score con media y desviación de train. Los atípicos no se eliminan: los picos epidémicos son información real (curso, p. 43).
- **Características candidatas**: 47. Se excluyen identificadores, columnas del futuro (`y_*`), umbrales de otros horizontes, `anio_epi` y `semana_epi`, columnas `fuente_*`, datos del boletín de 2026 y el clima IDEAM (29 % a 76 % de faltantes).
- **Wrapper**: el curso usa validación cruzada aleatoria. Con series de tiempo eso mezclaría semanas futuras con pasadas, así que se entrena con train y se evalúa en validación 2024 (PR-AUC). Se propone el subconjunto más pequeño a menos de 0,01 del mejor, porque el curso advierte que los wrappers sobreajustan (p. 103).
- **Combinaciones**: el script del curso ordena la suma normalizada de menor a mayor. Aquí se ordena de mayor a menor, porque en estos filtros un score alto es mejor.
- **Pearson y Fisher dan el mismo orden**: con dos clases, Fisher ≈ r² / (1 − r²) (verificado: mismo orden, diferencia de 0,1 % por la varianza con n−1). En la votación funcionan casi como un solo votante.
