# Notebook 07: capas biológicas, alerta a 4 y 8 semanas y tablero por departamento

Esta es la versión final y verificada. Reemplaza a los archivos preliminares de las carpetas `capa_biologica/` y `tablero/`.

## Cómo correrlo

En Colab suba `dengue_gold_ml_historico_2007_2026.csv` (carpeta `historico/`) y abra `07_capas_biologicas_y_tablero.ipynb`. Para que el tablero traiga el pronóstico de casos, corra antes el notebook 06 en la misma sesión o suba `pronostico_actual_por_departamento.csv`. En este computador basta con dejar la carpeta junto a `historico/` y `modelo_historico/`. Tarda entre 5 y 15 minutos.

LightGBM corre con un solo hilo y en modo determinista, así que dos ejecuciones dan exactamente los mismos números (comprobado).

## Qué contiene

1. Capa biológica del paper de la profesora (Arias et al., 2015). Índice de hembras por criadero, número reproductivo con control, control necesario y semáforo.
2. Segunda capa: Mordecai et al. (2017, PLoS NTD) y Caldwell et al. (2021, Nature Communications). Usa temperatura, lluvia de 14 días y humedad, con las fórmulas de su código público.
3. Verificación de las ecuaciones: tabla 5.1, equilibrio exacto, paso de integración, que no se use información del futuro, coherencia del semáforo y valores publicados de Mordecai.
4. Prueba de si las capas mejoran el pronóstico y la alerta. Se elige con 2024 y se evalúa en 2025.
5. Alerta de brote a 4 y 8 semanas, con umbrales fijados en 2024, más una comprobación con 2026.
6. Alerta de tamizaje para brotes nuevos. Usa el perfil de temporada de los 5 años anteriores, la velocidad de crecimiento, los vecinos y el país. El umbral se fija para detectar el 95 % de los brotes nuevos de 2024.
7. Tablero actual por departamento, con la columna de tamizaje.

## Resultados principales (`resultados_capas/`)

- El índice del paper se relaciona con la incidencia de 4 semanas después (correlación mediana 0,41). La temperatura sola llega a 0,19 y el R0 de Mordecai a 0,24. Los índices de lluvia de Caldwell no muestran relación a nivel departamental (cerca de 0).
- Agregar las capas al modelo casi no cambia el pronóstico. Con 2024 se elige el modelo sin capas para 1 a 4 semanas.
- En la alerta a 4 semanas, 2024 eligió el conjunto con Mordecai/Caldwell por una diferencia de milésimas. En la de 8 semanas eligió el modelo sin capas.
- Alerta en 2025:
  - A 4 semanas, la amarilla detecta el 86 % de los brotes. La roja acierta el 74 % de sus avisos, con 3,8 % de falsas alarmas.
  - A 8 semanas, la amarilla detecta el 78 % de los brotes. La roja acierta el 85 % de sus avisos, con 2,2 % de falsas alarmas.
- En 2026 la roja acertó el 90 % (4 semanas) y el 91 % (8 semanas) de sus avisos. Pero una regla que solo mira si ya hay casos altos acierta parecido, así que lo que demuestra el valor del modelo es anticipar brotes nuevos.
- Tamizaje de brotes nuevos (`evaluacion_tamizaje_brotes_nuevos.csv`):
  - A 4 semanas detecta el 90 % de los brotes nuevos de 2025 y el 78 % de los de 2026. Las falsas alarmas son 12 % en 2025 y 19 % en 2026.
  - A 8 semanas detecta el 94 % en 2025 y el 83 % en 2026. Las falsas alarmas son 17 % en 2025 y 27 % en 2026.
  - Entre el 31 % y el 46 % de los avisos terminan en brote. Cada aviso es para confirmar con una revisión de criaderos, no para declarar epidemia.
- El número exacto de casos por departamento no mejoró con las variables nuevas. 2024 eligió el modelo sin ellas.

## Límites

- Se usa el clima promedio del departamento. En departamentos de montaña subestima las zonas cálidas donde ocurre el dengue.
- La lluvia promedio departamental no representa los criaderos domésticos.
- El ϕKx = 5,45 es el control de referencia del paper para Cali, no una medición del control actual.
- La presión hospitalaria es de ingresos por semana por cada 100 camas habilitadas, no de ocupación.
