# Modelo departamental con historia 2007–2026

`06_modelo_historico.ipynb` es el notebook (Colab o Jupyter), y `modelo_historico.py` tiene el mismo código como script. Usa la base `dengue_gold_ml_historico_2007_2026.csv`, que está en `../historico/`.

## Cómo correrlo en Colab

1. Abra `06_modelo_historico.ipynb` en Colab.
2. Suba `dengue_gold_ml_historico_2007_2026.csv` al panel de archivos (queda en `/content/`). También sirve el `.parquet`, si cambia `NOMBRE_DATOS`.
3. Ejecute todo. Las librerías ya vienen en Colab. Tarda entre 15 y 30 minutos, y los resultados quedan en `resultados/`.

Fuera de Colab: `pip install -r requirements.txt` y `python modelo_historico.py`.

## Diseño

Es el mismo del modelo anterior, para poder comparar:

- **Entrenamiento:** hasta 2023.
- **Validación:** 2024.
- **Prueba:** 2025, con el modelo congelado al cierre de 2024.
- **Comprobación:** 2026, con boletines provisionales.

Lo nuevo es que con 2024 también se elige desde qué año entrenar (2007, 2010, 2012, 2015, 2017, 2019 o 2022) y con qué variables:

- **A:** casos, población, ONI y estáticas.
- **C:** A más clima NASA y Q(T).
- **D:** A más hospitalizados, dengue grave y municipios con casos.

El conjunto D se reporta, pero no se elige: depende de microdatos que el INS publica solo al cerrar el año, así que no está disponible para pronosticar en tiempo real.

## Qué se eligió con 2024

- **Entrenar desde 2017 con el conjunto A** (casos, población, ONI y estáticas). Desde 2007 y desde 2010 se aprende peor, porque el dengue de esos años se comportaba distinto. Desde 2022 se aprende muy poco, porque solo hay una epidemia.
- **Usar LightGBM solo.** En 2024 le ganó a todos los promedios de modelos.
- **No usar el clima NASA ni la Q(T).** Con 10 años de historia no mejoran la validación. La Q(T) se mantiene en el pronóstico actual como semáforo biológico, que es su uso real.

## Resultados en 2025 (el modelo nunca vio 2025)

| Semanas adelante | 1 | 2 | 4 | 6 | 8 |
|---|---|---|---|---|---|
| Error relativo, modelo con historia | 14,7 % | 18,0 % | 25,0 % | 30,4 % | 33,7 % |
| Error relativo, modelo anterior (solo 2022–2023) | 15,4 % | 19,1 % | 26,4 % | 32,8 % | 37,4 % |
| Error relativo, persistencia | 16,1 % | 20,2 % | 28,8 % | 37,1 % | 45,0 % |
| Mejora frente a la persistencia | 8,2 % | 10,6 % | 13,0 % | 18,1 % | 25,1 % |
| Reales dentro del intervalo del 80 % | 81 % | 82 % | 81 % | 81 % | 80 % |
| Reales dentro del intervalo del 95 % | 96 % | 97 % | 95 % | 95 % | 95 % |
| Acierto de tendencia (sube o baja) | 67 % | 65 % | 65 % | 64 % | 69 % |
| Departamentos donde le gana a la persistencia | 34 | 31 | 31 | 34 | 33 |

- La mejora promedio frente a la persistencia, de 1 a 8 semanas, pasa de 9,6 % con el modelo anterior a 15,1 %.
- La prueba de Diebold-Mariano confirma la ventaja a 1, 2, 6, 7 y 8 semanas. A 3, 4 y 5 semanas la ventaja existe, pero no alcanza a ser estadísticamente segura (p entre 0,11 y 0,13).
- Agregado a nivel nacional, a 1 semana el modelo acierta el 96,0 % del total mensual y el 97,9 % del total anual.

**Alerta de brote a 1 semana (LightGBM):**
- Detecta el 79 % de las semanas en alerta y acierta el 76 % de sus avisos.
- Anticipa el 26 % de los inicios de brote (con el modelo anterior era el 18 %, y con la regla simple, 0 %).

**2026.** La mejora es menor (2–8 %) y los intervalos quedan angostos (cubren 57–65 % en vez de 80 %). Los boletines provisionales del INS se corrigen semana a semana, así que 2026 no es comparable con un año cerrado de microdatos.

## Sobreajuste y fuga de información

- **Variables del pasado.** El código recalcula los rezagos, los objetivos y los umbrales, y se detiene si alguno usa información futura.
- **Objetivo permutado.** Al desordenar el objetivo de entrenamiento, el error sube de 9–21 a unos 52 casos, peor que la persistencia. No hay fuga.
- **Más datos, mejor resultado.** Con más años el modelo mejora: a 8 semanas, el error en 2025 baja de 26,5 (entrenando hasta 2020) a 20,7 (hasta 2024). Es lo contrario de memorizar.
- **Estabilidad.** El orden de los modelos casi no cambia entre 2024 y 2025 (Spearman 0,93; antes era 0,52). Las variables importantes coinciden entre el 54 % y el 100 % de un año a otro.
- **Brecha.** El error en entrenamiento es menor que en la prueba (9,6 frente a 15,7), como siempre en árboles. Lo que importa es que el error de prueba es el más bajo de todos los modelos y que la mejora se mantiene en 2024 y 2025.

## Archivos en resultados/

Son los mismos del modelo anterior, más `comparacion_historia_y_variables.csv`, que tiene la tabla de años de inicio y conjuntos de variables.
