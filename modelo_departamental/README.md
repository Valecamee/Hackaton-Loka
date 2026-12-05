# Modelo departamental de dengue: pronóstico, alerta temprana y capas biológicas

Reto de dengue del Hackathon Loka × WIE ICESI. El modelo trabaja con las 37 entidades territoriales de Colombia (departamentos y distritos), semana a semana. Dice cuántos casos vienen en las próximas 1 a 8 semanas y avisa con 4 y 8 semanas de anticipación dónde puede empezar un brote. También usa el modelo matemático de criaderos del paper de Arias et al. (2015) para decir si el control biológico de referencia alcanza.

## Estructura

| Carpeta | Contenido |
|---|---|
| `historico/` | Base `dengue_gold_ml_historico_2007_2026.csv` (38 406 filas, 103 columnas), su diccionario y cómo se construyó. |
| `modelo_historico/` | Notebook 06: pronóstico de casos a 1-8 semanas con intervalos, comparación de modelos y diagnóstico de sobreajuste. |
| `capas_y_tablero/` | Notebook 07: capa biológica del paper, Mordecai (2017) y Caldwell (2021), alertas a 4 y 8 semanas, tamizaje de brotes nuevos y tablero por departamento. |

Las carpetas `resultados/` y `resultados_capas/` no están en el repositorio: se crean al correr los notebooks.

## Cómo correrlo

En Google Colab:
1. Suba `historico/dengue_gold_ml_historico_2007_2026.csv`, `modelo_historico/06_modelo_historico.ipynb` y `capas_y_tablero/07_capas_biologicas_y_tablero.ipynb`.
2. Ejecute todo el 06 (entre 20 y 40 minutos) y después todo el 07 (entre 5 y 15 minutos), en la misma sesión.

En un computador: `pip install -r requirements.txt` y ejecute los notebooks desde sus carpetas. Las rutas se encuentran solas. Si quiere cambiarlas, use las variables de entorno `DENGUE_DATOS` (archivo de datos) y `DENGUE_SALIDA` (carpeta de resultados).

## Diseño de la evaluación

- Entrenamiento hasta 2023, validación con 2024 y prueba con 2025. 2025 no se usa para entrenar ni para elegir nada.
- 2026 (boletines provisionales) es una comprobación adicional.
- Todas las variables usan solo semanas pasadas, y el código lo verifica al cargar los datos.
- LightGBM corre en modo determinista en el notebook 07: dos ejecuciones dan los mismos números.

## Resultados en 2025 (año no visto)

| Qué | Resultado |
|---|---|
| Total nacional de casos, 1 a 4 semanas | 94, 92, 90 y 88 % de acierto |
| Casos reales dentro del intervalo del 95 % | 95 a 97 % de las semanas |
| Casos por departamento a 1 semana | 85 % de acierto |
| Tamizaje de brotes nuevos, 4 semanas antes | detecta el 90 %, con 12 % de falsas alarmas (78 % y 19 % en 2026) |
| Tamizaje de brotes nuevos, 8 semanas antes | detecta el 94 %, con 17 % de falsas alarmas (83 % y 27 % en 2026) |

Límites:
- Pronosticar el número exacto de casos por departamento a más de 2 semanas tiene errores mayores al 18 %.
- El clima es el promedio de cada departamento.
- Las capas biológicas explican y orientan el control, pero no mejoraron la exactitud del pronóstico.

## Fuentes

- SIVIGILA (INS), evento 210.
- Proyecciones de población del DANE.
- NASA POWER.
- Arias et al. (2015), IJPAM 105(4).
- Mordecai et al. (2017), PLoS Neglected Tropical Diseases.
- Caldwell et al. (2021), Nature Communications. Código público: jms5151/SEI-SEIR_Arboviruses.
