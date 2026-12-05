# Pikup

Pikup avisa con 4 y 8 semanas de anticipación en qué departamentos de Colombia puede empezar un brote de dengue. Lo hicimos para el Hackathon Loka × WIE ICESI 2026, en el reto "Innovando contra el dengue", pensando en las secretarías de salud: la idea es que el lunes alguien abra la página, vea qué departamentos se están calentando y sepa a dónde mandar a revisar criaderos antes de que los casos se disparen.

**Página:** https://hackaton-loka.vercel.app/
**Presentación del pitch:** [pikUV_presentacion.html](pikUV_presentacion.html) (se abre en cualquier navegador)

El nombre viene de "picar" y de Univalle.

## El problema

Hoy la alarma de dengue se prende cuando los casos ya están en el hospital. El canal endémico del INS dice si una semana está por encima de lo normal, pero lo dice cuando ya pasó. Para fumigar, lavar tanques o llevar copépodos a los criaderos se necesita tiempo, y ese tiempo es justo lo que falta cuando el brote ya empezó.

Pikup intenta ganar ese tiempo: mira los casos de las semanas anteriores, el clima, El Niño y lo que pasa en los departamentos vecinos, y dice dónde es probable que venga un brote antes de que llegue.

## Para quién es

- **Secretarías departamentales y distritales de salud**, que deciden a dónde van las brigadas de control del mosquito.
- **Hospitales y redes de urgencias**, que necesitan saber cuántos ingresos por dengue esperar en las próximas semanas.
- **La gente**, que puede ver cómo está su departamento y qué hacer en casa.

## Qué hace

Trabajamos con las 37 entidades territoriales que reporta el INS: los 32 departamentos, Bogotá y los cinco distritos (Barranquilla, Cartagena, Santa Marta, Cali y Buenaventura), que van aparte porque reportan por separado y su dengue no se comporta como el resto de su departamento.

No trabajamos por municipio porque la mayoría pasa semanas enteras con cero o un caso, y con tantos ceros el modelo aprende ruido. El departamento, además, es donde se decide: ahí están las brigadas de control del mosquito y la red de hospitales.

Para cada entidad, semana a semana, Pikup da:

- **Pronóstico de casos** para las próximas 1 a 8 semanas, con bandas del 80 % y del 95 %. Las bandas son conformales, es decir, se calibraron con los errores reales del modelo en años que no usó para entrenar.
- **Canal endémico** con el método Bortman del INS y la OPS (siete años previos, sin contar el año del pico epidémico), con los colores del anexo 4 del informe del INS de 2023: éxito, seguridad, alerta y brote.
- **Probabilidad de brote en 4 y en 8 semanas**, como semáforo verde, amarillo y rojo. Los umbrales se eligieron con 2024.
- **Aviso de criaderos**: un tamizaje que busca brotes que todavía no han empezado (explicado más abajo).
- **Presión hospitalaria**: camas habilitadas por 100.000 habitantes según el REPS, ingresos por dengue esperados por semana y cuántos ocupan por cada 100 camas.
- **Clima y criadero**: temperatura, humedad y lluvia de los últimos 14 días, y cuánto control biológico haría falta esa semana según el modelo de Arias et al. (2015).

Cuando el INS reclasifica casos y el boletín trae un número negativo, la página no inventa un valor: deja la semana sin dato y lo dice.

## La página

Tiene cuatro secciones. En la demo se cambia entre ellas con las teclas 1 a 4.

1. **Mapa de Colombia.** Mapa en relieve 3D con el estado de cada departamento. Tiene cinco capas: la situación actual en el canal endémico, cómo estará el canal en 8 semanas, el aviso de criaderos, el riesgo biológico por clima y la presión hospitalaria. Al hacer clic en un departamento se abre su ficha con todo lo de arriba.
2. **Rebobinar 2025.** Reproduce 2025 semana a semana, el año que el modelo nunca vio, y marca cuándo habría avisado Pikup y cuándo empezó de verdad cada brote. Barra espaciadora para reproducir o pausar, flechas para moverse una semana.
3. **Simulador del criadero.** Se mueven la temperatura, la lluvia y la humedad, y se ve si el criadero crece o queda controlado, con las ecuaciones del paper. Desde la ficha de un departamento se puede abrir con su clima de esa semana.
4. **Recomendaciones.** Qué hacer según el nivel de alerta, para la secretaría y para la gente, con sus fuentes.

El mapa funciona sin internet: el relieve está guardado dentro de la aplicación (`public/relieve/`), así que la presentación no depende de la conexión del lugar.

## Cómo funciona por dentro

```
SIVIGILA (eventos 210 y 220, 2007-2026) ─┐
DANE (población, DIVIPOLA)               │
NASA POWER (clima diario)                ├─► base histórica ─► notebooks 06 y 07 ─► JSON ─► página
NOAA (índice ONI)                        │   38.406 filas      pronóstico, alertas,
REPS (camas) · IRCA (agua)               ┘   37 entidades      tamizaje y capa biológica
```

### Los datos

Los casos salen de los microdatos de SIVIGILA, eventos 210 (dengue) y 220 (dengue grave), sin contar los casos descartados. 2026 viene de los boletines semanales del INS, que son provisionales.

Al principio solo teníamos 2022 y 2023, y en esos años no hubo una epidemia grande, así que el modelo no sabía cómo se ve una. Al llevar la base hasta 2007 entraron las epidemias de 2010, 2013, 2016, 2019 y 2024. Probamos entrenar desde varios años y, mirando solo 2024, el mejor punto de partida fue 2017.

Para el clima usamos NASA POWER porque cubre todo el país con la misma fuente. Revisamos el IDEAM, pero tiene demasiados huecos: Vaupés no tiene temperatura y Buenaventura y Guaviare tienen dato en menos de una de cada cuatro semanas. No lo rellenamos; lo dejamos documentado y fuera del modelo.

### Cómo separamos los años

- **Entrenamiento:** 2017 a 2023.
- **Validación:** 2024. Aquí se tomó toda decisión: qué modelo, qué umbrales, qué ancho de bandas.
- **Prueba:** 2025. El modelo se reentrena con todo hasta 2024 y se congela. Ningún dato de 2025 entra al entrenamiento ni a ninguna decisión.
- **Segunda prueba:** 2026, con los boletines provisionales.

Todas las variables usan solo semanas pasadas, y el código lo comprueba al cargar los datos.

### El modelo de casos

Comparamos ocho alternativas y elegimos la de menor error en 2024:

| Modelo | Error medio en 2025 (casos por semana) |
|---|---|
| **LightGBM (elegido)** | **15,7** |
| LightGBM + ExtraTrees | 15,8 |
| ExtraTrees | 16,8 |
| KNN con variables reducidas | 17,4 |
| Ridge | 18,0 |
| Binomial negativa | 18,7 |
| Persistencia (repetir la última semana) | 18,8 |
| Media de las últimas 4 semanas | 21,4 |

La persistencia está en la tabla a propósito: si el modelo no le gana a "la semana que viene es igual a esta", no sirve. LightGBM le gana en los ocho horizontes, y la ventaja crece con la distancia: 8 % a una semana y 25 % a ocho.

### El tamizaje de brotes nuevos

La primera versión de la alerta acertaba mucho, pero casi siempre en departamentos que ya estaban en brote. Una regla tan simple como "avisar si ya está alto" lograba lo mismo, y eso no le sirve a una secretaría: lo útil es avisar antes de que empiece.

El tamizaje mira cómo fue la temporada en los cinco años anteriores, qué tan rápido están subiendo los casos y si los vecinos y el país van en aumento. Funciona como una prueba de cribado médica: prefiere avisar de más a dejar pasar un brote. Por eso cada aviso es una razón para ir a revisar criaderos, no para declarar una emergencia.

### El modelo de la profesora

El modelo de Arias et al. (2015), de la Universidad del Valle, describe un criadero de *Aedes aegypti*: cuántas hembras produce según la temperatura y cuánto control biológico con copépodos hace falta para acabarlo. Lo incluimos porque el pronóstico dice que viene un brote, y el criadero ayuda a decidir qué hacer.

De los índices biológicos que probamos, fue el que más se relaciona con los casos de cuatro semanas después:

| Índice | Correlación con los casos 4 semanas después |
|---|---|
| Hembras adultas, Arias et al. (2015) | 0,41 |
| R₀ relativo, Mordecai et al. (2017) | 0,24 |
| Temperatura sola | 0,19 |
| Lluvia, Caldwell et al. (2021) | 0,04 |

Pero al agregarlo al pronóstico no bajó el error, porque los casos de las semanas anteriores ya traen esa información. Por eso lo usamos para orientar el control y para el simulador, no para pronosticar.

La tabla del paper solo va de 19 a 29,8 °C, y el 13,7 % de las semanas queda por fuera (sobre todo Boyacá, Cundinamarca, Nariño y algunas semanas del Caribe). Esas semanas quedan marcadas, y para cubrirlas agregamos las curvas de laboratorio de Mordecai et al. (2017), que van de 17,1 a 34,6 °C. La lluvia promedio de un departamento no mostró relación con los casos; lo probamos con Caldwell et al. (2021) y lo dejamos documentado.

## Resultados en 2025

2025 es el año que el modelo no vio en ningún paso. Son las mismas cifras que muestra la página (`src/data/evidencia.json`).

**Pronóstico de casos**

| Semanas adelante | Acierto en el total nacional | Casos reales dentro de la banda del 95 % | Mejora frente a repetir la última semana |
|---|---|---|---|
| 1 | 93,7 % | 96,4 % | 7,6 % |
| 4 | 88,4 % | 95,9 % | 14,1 % |
| 8 | 81,7 % | 95,6 % | 25,3 % |

**Tamizaje de brotes nuevos**

| Anticipación | Año | Brotes nuevos | Detectados | Falsas alarmas |
|---|---|---|---|---|
| 4 semanas | 2025 | 100 | 93,0 % | 13,5 % |
| 8 semanas | 2025 | 159 | 93,1 % | 17,3 % |
| 4 semanas | 2026 | 134 | 79,1 % | 21,8 % |
| 8 semanas | 2026 | 166 | 83,7 % | 26,6 % |

**Comprobaciones de que el modelo no hace trampa**

- Si se barajan los casos al azar y se vuelve a entrenar, el error a una semana sube de 9,1 a 51,6 casos. El modelo está aprendiendo algo real de los datos, no un artefacto.
- Los departamentos con más error en 2024 son los mismos que en 2025 (correlación de Spearman 0,93), así que el desempeño es estable de un año a otro.
- LightGBM corre en modo determinista: dos ejecuciones dan los mismos números.

## Problemas que encontramos y cómo los resolvimos

- **SIVIGILA 2025 no estaba en datos abiertos.** Usamos los microdatos del portal del INS, y comprobamos con 2024 que dan exactamente lo mismo que la API.
- **Códigos DIVIPOLA sin el cero inicial.** Antioquia llegaba como 5 y Barranquilla como 8001, y los cruces entre tablas fallaban en silencio. Ahora los códigos son texto con sus ceros (05, 08001).
- **Distritos sin camas.** El REPS lista a Cali, Barranquilla, Cartagena, Santa Marta y Buenaventura como si fueran departamentos, y otros municipios aparecen con nombres distintos a los del DANE. 30 municipios no se emparejaban y los cinco distritos quedaban con 0 camas. Los emparejamos uno por uno y ahora las 97.036 camas quedan asignadas.
- **Casos negativos en los boletines de 2026.** Cuando el INS reclasifica casos de semanas anteriores, el boletín puede traer números negativos (Cartagena llegó a −153 en una semana). No los inventamos ni los rellenamos: la semana queda sin dato, guardamos el valor publicado y la página lo explica.
- **Temperaturas fuera del rango del paper.** El 13,7 % de las semanas queda fuera de la tabla de Arias et al. Las marcamos y las cubrimos con las curvas de Mordecai (ver arriba).
- **Huecos del IDEAM.** Las estaciones no cubren todo el país semana a semana. En vez de rellenar, usamos NASA POWER y dejamos documentada la cobertura del IDEAM por entidad.

## Lo que no hace bien

- El número exacto de casos por departamento a más de dos semanas tiene errores por encima del 18 %. Por eso la página muestra bandas y no solo un número.
- El clima es el promedio de todo el departamento. Un barrio con tanques destapados puede estar muy distinto al promedio.
- El tamizaje acepta entre 12 y 17 % de falsas alarmas por diseño. Sirve para priorizar inspecciones, no para declarar una emergencia de forma automática.
- 2026 sale de boletines provisionales, que el INS sigue corrigiendo semanas después.

## Cómo ejecutarlo

### La página

Necesita Node 20.19 o más reciente (o Node 22).

```bash
npm install
npm run dev        # abre en http://localhost:3000
```

Otros comandos:

```bash
npm run verify     # revisa los datos de la página (ver abajo)
npm run build      # verify + revisión de tipos + build en dist/
npm run preview    # sirve el build en http://localhost:5000
npm run lint
```

`npm run verify` comprueba, antes de cada build, que:

- estén las 37 entidades con 8 semanas de pronóstico cada una, y las 53 semanas de 2025;
- ningún JSON tenga `NaN` ni `Infinity`;
- las bandas estén en orden (la del 95 % contiene a la del 80 %, y esta al pronóstico);
- las ecuaciones del paper den lo que dice el paper. Por ejemplo, el control crítico en Cali (23,9 °C) da 5,50 contra 5,45 del artículo, y el equilibrio de la simulación coincide con la solución exacta;
- `public/` no tenga bases de datos pesadas, para que el despliegue sea liviano.

La carpeta `dist/` es una página estática. Ya está configurada para Vercel (`vercel.json`) y Netlify (`netlify.toml`), y también se puede subir a GitHub Pages con `npm run deploy`.

Los datos que lee la página ya vienen generados en `src/data/` (`observatorio.json`, `rebobinar_2025.json` y `evidencia.json`), así que no hace falta correr el modelo para verla.

### El modelo

Los notebooks están en `modelo_departamental/`. En un computador:

```bash
cd modelo_departamental
pip install -r requirements.txt
```

y se ejecutan en orden, desde sus carpetas:

1. `modelo_historico/06_modelo_historico.ipynb`: pronóstico de casos, comparación de modelos y diagnóstico de sobreajuste (20 a 40 minutos).
2. `capas_y_tablero/07_capas_biologicas_y_tablero.ipynb`: capa biológica, alertas a 4 y 8 semanas y tamizaje (5 a 15 minutos).

También corren en Google Colab: se suben la base `historico/dengue_gold_ml_historico_2007_2026.csv` y los dos notebooks, y se ejecutan en la misma sesión. Las rutas se encuentran solas; si se quieren cambiar, están las variables de entorno `DENGUE_DATOS` y `DENGUE_SALIDA`. Los resultados quedan en `resultados/` y `resultados_capas/`, que no se suben al repositorio.

El detalle de cada decisión está en [modelo_departamental/README.md](modelo_departamental/README.md).

### La base de datos

`dengue.db` es una base SQLite con la base corregida de 2022 a 2026. Python ya trae `sqlite3`, así que no hay que instalar nada:

```python
import sqlite3, pandas as pd
con = sqlite3.connect("dengue.db")
df = pd.read_sql("SELECT * FROM vista_gold", con)
```

Tiene dos tablas, `entidades` (una fila por departamento o distrito) y `dengue_semanal` (una fila por entidad y semana), y la vista `vista_gold`, que las une y devuelve el CSV tal cual. Si cambia `dengue_gold_ml_corregido.csv`, se regenera con `python scripts/crear_base_sql.py`, que al final comprueba que la base y el CSV sean idénticos. Qué se corrigió y qué columnas se agregaron está en [LEEME.md](LEEME.md).

## Qué hay en cada carpeta

| Ruta | Qué es |
|---|---|
| `src/`, `public/` | La página: React, TypeScript, Vite, MUI, MapLibre GL y ECharts. |
| `src/data/` | Los datos que lee la página, más los mapas de departamentos y el contorno de Colombia. |
| `src/lib/bioModel.ts` | Las ecuaciones de Arias, Mordecai y Caldwell que usa el simulador. |
| `modelo_departamental/` | La base histórica 2007-2026, su diccionario y los notebooks 06 y 07: el modelo que usa la página. |
| `dengue.db`, `dengue_gold_ml_corregido.csv`, `LEEME.md` | La base corregida 2022-2026 y su documentación. |
| `scripts/` | Creación de la base SQL, preparación del mapa y del relieve, y la verificación de los datos de la página. |
| `seleccion/`, `comun.py` | Selección de características con los métodos del curso de Reconocimiento de Patrones de Univalle: Pearson, Fisher, Gain Ratio, wrappers y votación. Ver [seleccion/LEEME.md](seleccion/LEEME.md). |
| `resultados/seleccion/` | Tablas y gráficas de esa selección. |
| `pikUV_presentacion.html` | La presentación del pitch, en un solo archivo. |
| `modelo_departamental.py`, `tablero/`, `app_tablero/` | Versiones anteriores: el primer modelo sobre 2022-2026, un tablero en un solo HTML que se abre sin instalar nada y la primera versión de la página. Las dejamos porque muestran cómo llegamos a la versión final. |

## Equipo

Lady Vanessa Matabanchoy, Jean, Adriana, Valentina Pantoja y María Valentina Carvajal.

## Fuentes

- Instituto Nacional de Salud: microdatos de SIVIGILA (eventos 210 y 220), boletines epidemiológicos semanales y la metodología del canal endémico (anexo 4 del informe de 2023).
- DANE: proyecciones de población y códigos DIVIPOLA.
- NASA POWER: temperatura, humedad y lluvia diarias.
- IDEAM: estaciones meteorológicas, usadas para validar y no en el modelo.
- NOAA: índice ONI de El Niño.
- Ministerio de Salud: camas habilitadas del REPS e índice de riesgo de la calidad del agua (IRCA).
- Arias, C. et al. (2015). International Journal of Pure and Applied Mathematics, 105(4).
- Mordecai, E. et al. (2017). PLoS Neglected Tropical Diseases.
- Caldwell, J. et al. (2021). Nature Communications.
