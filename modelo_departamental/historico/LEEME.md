# Base histórica de dengue 2007–2026 (formato gold)

`dengue_gold_ml_historico_2007_2026.csv` (y `.parquet`, el mismo contenido en un archivo más liviano) es el gold corregido extendido hacia atrás hasta 2007, con las mismas 37 entidades territoriales, las mismas columnas y las mismas definiciones. Son 38.406 filas (37 entidades × 1.038 semanas) y 103 columnas: las 93 del gold corregido más 10 nuevas.

No reemplaza ningún archivo anterior. El gold corregido sigue en `../gold_corregido/`.

## De dónde salen los datos

- **Casos 2007–2025.** Microdatos de SIVIGILA del portal del INS (evento 210, dengue), un registro por caso. Cada descarga se registró en el formulario del portal con los datos del equipo. Los archivos se leyeron y agregaron en memoria, por semana epidemiológica y entidad de ocurrencia, con las mismas reglas de la base unificada:
  - se quitan los registros descartados (ajuste 6 o D);
  - los distritos (Barranquilla, Cartagena, Santa Marta, Cali y Buenaventura) van aparte de su departamento.

  Quedan por fuera los casos de Bogotá, los ocurridos en el exterior y los registros sin departamento (4.722 en 19 años), igual que en el gold.
- **Casos 2026.** Los del gold, que vienen de los boletines del INS.
- **Población.** DANE, retroproyecciones municipales 2005–2017 y proyecciones 2018–2042 con base en el censo de 2018. Es la misma serie del gold, y en 2022–2026 se conserva el valor exacto del gold.
- **ONI.** NOAA, desde 1950.
- **Clima NASA e IDEAM, Q(T) e IRCA.** Se toman del gold y solo existen desde 2022 (el IRCA, desde 2023). Antes quedan vacíos; no se imputó nada.

## Variables nuevas

Salen de los mismos microdatos:

- `hospitalizados` y `prop_hospitalizados`: casos con paciente hospitalizado y su proporción.
- `casos_dengue_grave`: casos del evento 220. Antes de 2010 se clasificaba distinto (dengue hemorrágico), así que los valores de 2007–2009 no son comparables con los de después.
- `municipios_con_casos`: cuántos municipios de la entidad tuvieron casos esa semana. Mide qué tan dispersa está la transmisión.
- Sus rezagos de 1 semana y la media de 4 semanas de `municipios_con_casos`.

En 2026 quedan vacías, porque el INS publica los microdatos solo cuando cierra el año. Por eso sirven para estudiar el pasado, pero no para pronosticar en tiempo real con datos públicos.

## Cómo se verificó

1. **Calendario.** Coincide semana a semana con las fechas del gold.
2. **Casos.** Los del microdato coinciden al 100 % con el gold en las 7.733 filas comparables de 2022–2025.
3. **Variables recalculadas.** Todas las del gold se recalcularon desde los casos: rezagos, medias, desviación, incidencias, estacionalidad, vecinos, ONI, objetivos y umbrales de alerta. Coinciden al 100 % con el gold en cada fila donde el gold tiene valor. El detalle está en `verificacion_contra_gold.csv`.
4. **Datos que ahora aparecen.** Donde el gold estaba vacío solo porque le faltaba historia (por ejemplo el rezago de 52 semanas en 2022, o los umbrales de alerta de 2022), ahora hay valor. Por eso cambian algunas marcas `apto_*` de 2022: ahora esas filas sí se pueden usar.

## Partición

- `historico`: 2007–2021
- `train`: 2022–2023
- `validacion_2024`
- `test_2025`
- `provisional_2026`

Las marcas `apto_*` siguen las reglas del gold: hay casos, hay rezago de 8 semanas, el objetivo se conoce y cae en el mismo año, y no es 2026.

## Cómo leerlo

```python
import pandas as pd
df = pd.read_csv('dengue_gold_ml_historico_2007_2026.csv', dtype={'entidad_id': str})
# o
df = pd.read_parquet('dengue_gold_ml_historico_2007_2026.parquet')
```

## Archivos

- `dengue_gold_ml_historico_2007_2026.csv` / `.parquet`: la base.
- `diccionario_historico.csv`: descripción de cada columna, porcentaje de vacíos y año desde el que tiene datos.
- `verificacion_contra_gold.csv`: comparación columna por columna con el gold.
- `resumen_por_anio.csv`: casos, hospitalizados y dengue grave por año.
- `vecinos_por_entidad.json`: las 3 entidades más cercanas usadas en `incidencia_3_entidades_cercanas_lag1`.
- `insumos/`: los agregados de SIVIGILA por año y evento, y la población por entidad y año.
- `scripts/construir_historico.py`: construye la base y hace todas las verificaciones.
- `scripts/leer_microdatos_sivigila.js`: lectura de los microdatos en el navegador.

## Lo que no se pudo agregar

- **Serotipo circulante.** El INS no lo publica como dato semanal por departamento, solo en informes en PDF.
- **Índices entomológicos.** Solo hay infografías en PDF de 2022 y 2023.
- **Pronóstico del clima del IDEAM.** No tiene archivo histórico.
- **Clima NASA 2007–2021.** Se puede agregar con unas 1.100 consultas a la API de NASA POWER (una por cabecera municipal). Queda como siguiente paso.
