/**
 * Chequeos automatizados de integridad para el frontend del Observatorio Pikup.
 * Se ejecuta con: npm run verify
 * Verifica:
 *  1. Integridad de observatorio.json, rebobinar_2025.json y evidencia.json (sin NaN/Infinity).
 *  2. Exactitud de las ecuaciones de Arias et al. (2015), Mordecai et al. (2017) y Caldwell et al. (2021).
 *  3. Coherencia de bandas conformales (lo95 <= lo80 <= y <= hi80 <= hi95) para las 37 entidades.
 *  4. Que public/ no contenga bases pesadas (.csv, .db) para despliegue liviano en Vercel/Netlify.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(APP_ROOT, "src", "data");
const PUBLIC_DIR = path.join(APP_ROOT, "public");

function leerJson(nombre) {
  const ruta = path.join(DATA_DIR, nombre);
  assert.ok(fs.existsSync(ruta), `Falta ${ruta}`);
  const raw = fs.readFileSync(ruta, "utf8");
  assert.ok(!raw.includes("NaN") && !raw.includes("Infinity"), `${nombre} contiene NaN o Infinity`);
  return JSON.parse(raw);
}

// 1. Verificar datos generados por el pipeline Python
const obs = leerJson("observatorio.json");
const reb = leerJson("rebobinar_2025.json");
const evi = leerJson("evidencia.json");

assert.equal(obs.entidades.length, 37, "Deben existir exactamente 37 entidades territoriales");
assert.deepEqual(obs.horizontes, [1, 2, 3, 4, 5, 6, 7, 8], "Horizonte debe ser de 1 a 8 semanas");

for (const e of obs.entidades) {
  assert.equal(e.pron.length, 8, `${e.nombre} debe tener 8 semanas de pronóstico`);
  assert.ok(e.clima_bio.temp !== null, `${e.nombre} sin temperatura`);
  assert.ok(e.hospital.camas_por_100k > 0, `${e.nombre} sin camas REPS`);
  if (e.casos !== null) {
    for (const p of e.pron) {
      assert.ok(
        p.lo95 <= p.lo80 && p.lo80 <= p.y && p.y <= p.hi80 && p.hi80 <= p.hi95,
        `Bandas conformales inconsistentes en ${e.nombre} h=${p.h}`,
      );
    }
  }
}

assert.equal(reb.frames.length, 53, "2025 debe tener 53 semanas epidemiológicas");
assert.ok(reb.momentos_clave.length >= 3, "Debe haber al menos 3 momentos clave de 2025");
assert.equal(reb.resumen_anual.ventaja_sistema_reactivo, 0, "Sistema reactivo tiene 0 semanas de anticipación");
assert.ok(reb.resumen_anual.ventaja_media_semanas > 0, "Ventaja media debe ser positiva");

assert.equal(evi.comparativa_modelos.length, 8, "Se deben comparar las 8 alternativas del notebook 06");
assert.ok(evi.verificacion_ecuaciones.every((c) => c.ok), "Todas las verificaciones del paper deben pasar");

// 2. Verificación matemática independiente de Arias et al. (2015) Tabla 5.1
const TABLA = { T: [19.0, 23.9, 29.8], eps: [2.15, 5.49, 8.82], nu: [0.068, 0.08, 0.14], dq: [0.029, 0.068, 0.07], da: [0.036, 0.035, 0.03] };
const qCali = (TABLA.eps[1] * 0.9 * 0.5 * TABLA.nu[1]) / (TABLA.da[1] * (TABLA.nu[1] + TABLA.dq[1]));
const phiCali = (TABLA.nu[1] + TABLA.dq[1]) * (qCali - 1);
assert.ok(Math.abs(phiCali - 5.45) < 0.1, `Control crítico Cali fuera de tolerancia: ${phiCali}`);

// 3. Verificar ausencia de CSV/DB pesados en public/
function buscarPesados(dir) {
  let encontrados = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) encontrados = encontrados.concat(buscarPesados(full));
    else if (/\.(csv|db|parquet|sqlite)$/i.test(entry.name)) encontrados.push(full);
  }
  return encontrados;
}
assert.equal(buscarPesados(PUBLIC_DIR).length, 0, "No debe haber CSV ni DB dentro de app_tablero/public/");

console.log(`✓ [verify] observatorio.json: 37 entidades, horizonte 1–8 sem., intervalos conformales íntegros`);
console.log(`✓ [verify] rebobinar_2025.json: 53 semanas, +${reb.resumen_anual.ventaja_media_semanas} sem. de ventaja media, ${reb.momentos_clave.length} momentos clave`);
console.log(`✓ [verify] evidencia.json: 8 modelos comparados, auditoría de calidad y Arias Cali φ·Kx = ${phiCali.toFixed(2)}`);
console.log(`✓ [verify] public/ libre de bases pesadas (listo para Vercel/Netlify)`);
