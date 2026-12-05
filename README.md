# Pikup · Frontend del Observatorio Epidemiológico

Aplicación React 19 + TypeScript + Vite + MapLibre GL 3D + ECharts + Canvas 2D que visualiza las salidas reales del pipeline `scripts/construir_observatorio.py`.

## Comandos rápidos

```bash
npm install
npm run verify   # Valida JSONs reales (37 entidades, 53 semanas 2025) y ecuaciones Arias
npm run dev      # Servidor local en http://localhost:3000
npm run lint     # ESLint sin errores ni advertencias
npm run build    # verify + tsc --noEmit + vite build (genera dist/)
npm run preview  # Previsualiza el bundle de producción
```

## Despliegue

El bundle estático (`dist/`) incluye únicamente los mosaicos 3D de relieve y los JSON compactos (<750 KB sin comprimir). No contiene CSVs ni bases SQLite en `public/`. Listo para desplegar directamente con `vercel.json`, `netlify.toml` o `npm run deploy` (`gh-pages`).
