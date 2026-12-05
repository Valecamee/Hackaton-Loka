# App del tablero (plantilla Horizon)

Versión web del tablero de alertas, hecha sobre la plantilla gratuita [Horizon](https://github.com/themewagon/horizon) de ThemeWagon (React + Material UI + ECharts, licencia MIT). Muestra los mismos datos que `tablero/tablero_alertas.html`, con un mapa de Colombia por departamento.

## Qué muestra

- Indicadores de la semana: departamentos en alerta a 1 y 4 semanas, casos y control vectorial.
- Mapa por departamento que se puede colorear por alerta a 4 semanas, alerta a 1 semana, incidencia esperada o semáforo Q(T). Los distritos y San Andrés aparecen como puntos.
- El detalle del departamento elegido (clic en el mapa, la tabla, el ranking o el buscador), con su serie de 52 semanas y el pronóstico a 4 semanas con intervalos del 80 % y el 95 %.
- Los 12 departamentos con mayor probabilidad de alerta y la tabla de las 37 entidades.
- El desempeño del modelo en 2025 frente a la persistencia.

## Cómo correrla

Requiere Node.js 20.19 o más reciente (funciona con 21.7, con un aviso).

```
cd app_tablero
npm install        # solo la primera vez
npm run dev        # http://localhost:3000
```

Para una versión estática: `npm run build` deja todo en `dist/`, que se sirve con `npx vite preview` o desde cualquier hosting estático.

## Cómo actualizar los datos

Desde la carpeta `Dengue`:

```
python modelo_departamental.py        # solo si cambiaron los datos
python tablero/generar_tablero.py     # escribe tablero_alertas.html y app_tablero/src/data/tablero.json
```

Con `npm run dev` abierto, la app se recarga sola. Para la versión estática hay que volver a correr `npm run build`.

## Archivos propios

- `src/data/tablero.json`: datos del modelo; lo escribe `generar_tablero.py`.
- `src/data/tablero.ts`: tipos, colores, clases del mapa y formatos.
- `src/data/colombia_departamentos.json`: límites departamentales. La fuente es el GeoJSON público de john-guerra (gist `43c7656821069d00dcbc`, códigos DANE en `DPTO`), reducido con `scripts/preparar_mapa.py` (coordenadas a 3 decimales y nombres con tildes). Bogotá no está en el modelo y aparece como "sin datos".
- `src/components/sections/dengue/`: indicadores, mapa, detalle, serie, ranking, tabla y desempeño.
- `src/pages/Dashboard.tsx`: arma la página.
- `src/layouts/main-layout/`: menú lateral, barra superior y pie adaptados.

Las secciones de ejemplo de la plantilla (`src/components/sections/dashboard/`, páginas de inicio de sesión) siguen en la carpeta pero no se usan.
