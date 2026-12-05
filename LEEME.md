# dengue_gold_ml corregido

Este archivo es el mismo `dengue_gold_ml.csv`: 9.435 filas, 37 entidades territoriales y semanas epidemiológicas de 2022 a 2026. Se corrigió un problema y se le agregaron columnas, sin imputar ni rellenar ningún dato. Las 72 columnas originales tienen los mismos valores que antes. El script lo comprueba antes de guardar, y la única diferencia es que `entidad_id` ahora es texto.

Queda en 93 columnas. El archivo `diccionario_columnas_nuevas.csv` describe cada columna nueva, con su fuente y su porcentaje de vacíos.

## Cómo leerlo

Hay que leer `entidad_id` como texto. Si no, pandas vuelve a quitar los ceros:

```python
import pandas as pd
df = pd.read_csv('dengue_gold_ml_corregido.csv', dtype={'entidad_id': str})
# o, mejor, el parquet, que guarda los tipos:
df = pd.read_parquet('dengue_gold_ml_corregido.parquet')
```

## Qué se corrigió

`entidad_id` venía como número, de modo que Antioquia quedaba como 5 y Barranquilla como 8001. Ahora es el código DIVIPOLA con sus ceros (05, 08001) y coincide con las demás tablas.

## Qué se agregó

**Q(T) del paper de Arias et al. (2015).** Es el número reproductivo básico del mosquito en función de la temperatura, calculado con la temperatura NASA. El cálculo se hace día a día y después se promedia por semana, porque Q(T) no es lineal. Viene con los mismos rezagos que la temperatura del gold: semana 1, 4 y 8, y los promedios de las semanas 1 a 4 y 5 a 8. Los pocos vacíos son las primeras semanas de la serie, igual que en la temperatura.

El paper solo mide los parámetros entre 19 y 29,8 °C. Por fuera de ese rango, Q(T) usa el valor del borde. Eso pasa sobre todo en Boyacá, Cundinamarca y Nariño (zonas frías) y en algunas semanas del Caribe. La columna `nasa_temp_lag1_fuera_rango_paper` marca esas semanas, para poder excluirlas o tratarlas aparte. En total son el 13,7 % de las filas.

**IRCA del año anterior y camas por 100.000 habitantes.** El IRCA de 2022 queda vacío, porque no se tiene el de 2021, y no se rellenó. Las camas salen del REPS de 2022.

**Valor publicado en los boletines de 2026.** El gold deja `casos_t` vacío en las 116 semanas de 2026 en las que el boletín da un número negativo. Eso pasa cuando el INS reclasifica casos de semanas anteriores. Se mantuvo así, y se agregaron `casos_publicado_boletin`, con el valor tal como sale del boletín, y `casos_boletin_negativo`, que marca esas semanas.

**Disponibilidad del IDEAM.** El clima del IDEAM no se rellenó. Las columnas `ideam_*_lag1_disponible` dicen si había dato la semana anterior. `cobertura_ideam_por_entidad.csv` muestra qué porcentaje de semanas tiene dato en cada entidad. Vaupés no tiene temperatura del IDEAM, y Buenaventura, Guaviare, Caldas y Arauca tienen menos del 35 %. Por eso los modelos usan el clima NASA, que está completo.

**Fuente por fila.** Hay una columna de fuente para casos, NASA, IDEAM, Q(T), IRCA, camas, población y ONI.

## Criterios que hay que conocer

`casos_media_4` y `casos_desv_4` incluyen la semana actual, es decir, de t a t-3. En la base unificada, las variables equivalentes van de t-1 a t-4. Las dos opciones son válidas, porque la semana t ya se conoce cuando se pronostica t+1. Solo hay que tenerlo en cuenta al comparar las dos bases.

`umbral_p90_t1` y `umbral_p90_4sem` son el percentil 90 de las últimas 52 semanas, contando la semana t. Se verificó que no usan información futura.

2026 está marcado como provisional y no entra ni en el entrenamiento ni en la evaluación (`apto_* = 0`).

## Corrección en la base unificada

Al preparar las camas se encontró un error en la base unificada. El REPS lista a Cali, Barranquilla, Cartagena, Santa Marta, Buenaventura y Bogotá como si fueran departamentos, y Cúcuta, Tumaco, Mompox y otros 21 municipios aparecen con nombres distintos a los del DANE. Esos 30 municipios no se emparejaban y quedaban con 0 camas, de modo que los cinco distritos tenían 0 camas por 100.000.

Se emparejaron a mano, uno por uno (la lista está en `scripts/camas_reps.py`). Ahora las 97.036 camas del REPS quedan asignadas. La corrección se aplicó también en `ml/` y en el libro por pestañas.

## Archivos

- `dengue_gold_ml_corregido.csv` y `.parquet`: la base corregida.
- `diccionario_columnas_nuevas.csv`: descripción, fuente y vacíos de cada columna nueva.
- `cobertura_ideam_por_entidad.csv`: porcentaje de semanas con dato IDEAM por entidad.
- `scripts/gold_corregido.py` y `scripts/camas_reps.py`: el proceso completo, con sus comprobaciones.

## Base SQL (`dengue.db`)

`dengue.db` es una base SQLite con los mismos datos del CSV corregido. No hay que instalar nada: Python trae `sqlite3`, y también se abre con DB Browser for SQLite o DBeaver.

- `entidades`: una fila por entidad territorial (nombre, tipo, distrito, latitud, longitud, elevación).
- `dengue_semanal`: una fila por entidad y semana (llave `entidad_id` + `semana_id`).
- `vista_gold`: une las dos y devuelve el CSV corregido tal cual, con sus 93 columnas.

```python
import sqlite3, pandas as pd
con = sqlite3.connect('dengue.db')
train = pd.read_sql("SELECT * FROM vista_gold WHERE particion = 'train'", con)
```

**Si cambia el CSV, hay que regenerar la base** con `python scripts/crear_base_sql.py` y subir el CSV y `dengue.db` en el mismo commit, para que no queden distintos. El script comprueba que la base sea idéntica al CSV antes de terminar.
