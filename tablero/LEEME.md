# Tablero de alertas

`tablero_alertas.html` es el tablero para las secretarías de salud. Es un solo archivo: se abre con doble clic en cualquier navegador, sin internet y sin instalar nada. También sirve para mostrarlo en el pitch.

Muestra, para cada uno de los 37 departamentos y distritos:

- los casos de la última semana publicada y el pronóstico de las 4 siguientes, con intervalos del 80 % y del 95 %;
- la probabilidad de superar el umbral de alerta (percentil 90 de las últimas 52 semanas) la próxima semana y en las próximas 4;
- el semáforo de control vectorial del índice Q(T) de Arias et al. (2015);
- qué tan bien le fue al modelo en 2025, el año de prueba, frente a la regla simple de repetir la última semana.

## Cómo actualizarlo

Desde la carpeta `Dengue`:

```
python modelo_departamental.py        # solo si cambiaron los datos (tarda varios minutos)
python tablero/generar_tablero.py     # escribe tablero/tablero_alertas.html en segundos
```

El generador no entrena nada. Lee lo que dejó el modelo de Lady en `resultados/modelo_departamental/` y la historia de `dengue.db`. Elige los modelos con la misma regla del script: el de menor error en 2024 para los casos y el de menor Brier en 2024 para las alertas. También comprueba que el umbral de decisión reproduzca exactamente las alertas activadas que salieron del modelo.

## Archivos

- `generar_tablero.py`: arma los datos y escribe el HTML.
- `plantilla_tablero.html`: el diseño y las gráficas. Los datos se insertan en el lugar de `/*__DATOS__*/null`.
- `tablero_alertas.html`: el resultado. Se puede regenerar en cualquier momento.

El generador también escribe `app_tablero/src/data/tablero.json`, que es la versión web con mapa por departamento (plantilla Horizon). Ver `app_tablero/README.md`.

Las entidades sin casos publicados en la última semana no tienen pronóstico de casos, y el tablero lo dice en vez de inventar un número (bitácora, P-20).
