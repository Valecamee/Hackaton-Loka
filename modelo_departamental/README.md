# Modelo departamental de dengue: pronóstico, alerta temprana y capas biológicas

Reto de dengue del Hackathon Loka × WIE ICESI. El modelo trabaja con las 37 entidades territoriales de Colombia (departamentos y distritos), semana a semana. Dice cuántos casos vienen en las próximas 1 a 8 semanas y avisa con 4 y 8 semanas de anticipación dónde puede empezar un brote. También usa el modelo matemático de criaderos del paper de Arias et al. (2015) para decir si el control biológico de referencia alcanza.

## Por qué lo hicimos así

### Por departamento

Al principio pensamos en trabajar por municipio. El problema es que la mayoría de municipios pasa muchas semanas con cero o un caso, y con tantos ceros el modelo termina aprendiendo ruido. Por departamento, los casos semanales son más estables. Además, es el nivel donde se decide lo que nos interesa: las secretarías departamentales de salud manejan las brigadas de control del mosquito y la red de hospitales.

Los cinco distritos (Barranquilla, Cartagena, Santa Marta, Cali y Buenaventura) van aparte del departamento al que pertenecen. Reportan por separado y su dengue no se comporta igual que el resto del departamento. Por eso son 37 entidades y no 32.

### Por qué esos datos y esos años

Los casos salen de los microdatos de SIVIGILA (evento 210), que el INS publica desde 2007. Nuestra primera versión solo usaba 2022 y 2023, y en esos dos años no hubo una epidemia grande, así que el modelo no sabía cómo se ve una. Al llevar la base hasta 2007 entraron las epidemias de 2010, 2013, 2016, 2019 y 2024. Probamos entrenar desde varios años distintos y, mirando solo la validación de 2024, el mejor punto de partida fue 2017.

Las demás fuentes:
- La población del DANE, para pasar de casos a incidencia.
- El clima de NASA POWER, porque cubre todo el país con la misma fuente; las estaciones del IDEAM tienen muchos huecos.
- El índice ONI, que resume El Niño y La Niña.
- Las camas habilitadas del REPS, para estimar la presión sobre los hospitales.

Los años los separamos así: entrenamos hasta 2023, usamos 2024 para tomar todas las decisiones y dejamos 2025 sin tocar para medir. 2026 viene de boletines provisionales y lo usamos como segunda comprobación.

### Por qué el modelo de la profesora

El modelo de Arias et al. (2015) describe un criadero: cuántos mosquitos hembra produce según la temperatura y cuánto control biológico con copépodos hace falta para acabarlo. Lo incluimos porque el número de casos solo dice que viene un brote, y el modelo del criadero ayuda a decidir qué hacer. Lo aplicamos a cada departamento con su temperatura semanal.

Antes de usarlo revisamos que nuestra simulación reprodujera la tabla del paper y la solución exacta de las ecuaciones. De los índices biológicos que probamos, fue el que más se relaciona con los casos de cuatro semanas después: 0,41, contra 0,19 de la temperatura sola. Pero al agregarlo al pronóstico no mejoró la exactitud, porque los casos de las semanas anteriores ya traen esa información. Por eso lo usamos para el semáforo de control y no para el pronóstico.

La tabla del paper va de 19 a 29,8 °C. Para cubrir los departamentos más fríos y más calientes agregamos las curvas de laboratorio de Mordecai et al. (2017). Para probar el efecto de la lluvia agregamos la capacidad de criaderos de Caldwell et al. (2021). La lluvia promedio de un departamento no mostró relación con los casos, y lo dejamos documentado.

### Por qué un tamizaje

Al revisar la primera versión de la alerta vimos que acertaba mucho porque casi siempre avisaba en departamentos que ya estaban en brote. Una regla tan simple como "avisar si ya está alto" lograba lo mismo. Lo útil es avisar antes de que el brote empiece.

El tamizaje mira cómo fue la temporada en los cinco años anteriores, qué tan rápido están subiendo los casos y si los vecinos y el país van en aumento. En 2025 detectó 9 de cada 10 brotes nuevos con cuatro semanas de anticipación, a cambio de más falsas alarmas. Por eso cada aviso sirve para ir a revisar criaderos, no para declarar una epidemia.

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
