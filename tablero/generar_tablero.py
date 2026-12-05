"""Genera el tablero de alertas de dengue a partir de las salidas de modelo_departamental.py.

No reentrena nada: lee lo que ya dejó el modelo de Lady en resultados/modelo_departamental/
y la serie histórica de dengue.db, y escribe un único archivo HTML que se abre sin internet.

Uso (desde la carpeta Dengue):
    python modelo_departamental.py          # primero, si cambian los datos
    python tablero/generar_tablero.py       # escribe tablero/tablero_alertas.html
"""
import json
import sqlite3
from pathlib import Path

import numpy as np
import pandas as pd
from scipy import stats

CARPETA = Path(__file__).resolve().parent
RAIZ = CARPETA.parent
RESULTADOS = RAIZ / 'resultados' / 'modelo_departamental'
BASE = RAIZ / 'dengue.db'
SALIDA = CARPETA / 'tablero_alertas.html'

SEMANAS_HISTORIA = 52                 # semanas observadas que se dibujan antes del pronóstico
CONTROL_REFERENCIA = 5.45             # phi*Kx de referencia del paper (el mismo valor del modelo)
NAIVE = ['Persistencia', 'Media_4_semanas']
ANIO_VALIDACION, ANIO_PRUEBA = 2024, 2025

MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']


def fecha_corta(f):
    return f'{f.day} {MESES[f.month - 1]} {f.year}'


def numero(x, dec=0):
    """NaN -> None para que el JSON quede válido."""
    if x is None or (isinstance(x, float) and np.isnan(x)):
        return None
    return round(float(x), dec) if dec else int(round(float(x)))


# ---------------------------------------------------------------- pronóstico actual
pron = pd.read_csv(RESULTADOS / 'pronostico_actual_por_departamento.csv', dtype={'entidad_id': str}, encoding='utf-8')
semana_actual = int(pron['semana_id'].iloc[0])
assert (pron['semana_id'] == semana_actual).all(), 'El pronóstico mezcla semanas distintas'

# ---------------------------------------------------------------- historia observada
con = sqlite3.connect(BASE)
hist = pd.read_sql(
    'SELECT entidad_id, semana_id, fecha_inicio, casos_t, umbral_p90_t1, umbral_p90_4sem '
    'FROM vista_gold WHERE semana_id <= ? ORDER BY entidad_id, semana_id', con, params=(semana_actual,))
con.close()
hist['fecha_inicio'] = pd.to_datetime(hist['fecha_inicio'])
hist = hist.groupby('entidad_id', group_keys=False).tail(SEMANAS_HISTORIA)
fecha_actual = hist.loc[hist.semana_id == semana_actual, 'fecha_inicio'].iloc[0]

# ---------------------------------------------------------------- canal endémico (método Bortman, como el INS)
# Para cada entidad y semana epidemiológica: media geométrica de los casos de esa misma semana en los
# años anteriores y su intervalo de confianza del 95 % (t de Student). Zonas del INS: por debajo del
# límite inferior, dentro de lo esperado (hasta la media), alarma (hasta el límite superior) y por
# encima del límite superior (brote). La base empieza en 2022: el canal de 2026 usa 2022-2025 (4 años,
# incluidos los epidémicos 2023-2024, que el INS excluiría; con menos años no hay canal).
con = sqlite3.connect(BASE)
todo = pd.read_sql('SELECT entidad_id, anio_epi, semana_epi, casos_t FROM dengue_semanal', con)
con.close()
ANIOS_MIN_CANAL = 3


def canal(entidad, anio, semana):
    """Límites del canal para una semana; None si hay menos de ANIOS_MIN_CANAL años previos."""
    sem = min(semana, 52)  # la semana 53 se compara con la 52
    x = todo[(todo.entidad_id == entidad) & (todo.anio_epi < anio) & (todo.semana_epi == sem)]['casos_t'].dropna()
    if len(x) < ANIOS_MIN_CANAL:
        return None
    lx = np.log(x.to_numpy(float) + 1)
    m, n = lx.mean(), len(lx)
    d = stats.t.ppf(0.975, n - 1) * lx.std(ddof=1) / np.sqrt(n)
    return {'li': round(max(np.exp(m - d) - 1, 0), 1), 'me': round(max(np.exp(m) - 1, 0), 1),
            'ls': round(max(np.exp(m + d) - 1, 0), 1)}


def zona(y, c):
    if y is None or c is None:
        return None
    return 'debajo' if y < c['li'] else 'esperado' if y <= c['me'] else 'alarma' if y <= c['ls'] else 'brote'


# ---------------------------------------------------------------- modelos elegidos y su desempeño
# Se repite la regla de modelo_departamental.py: se elige con 2024 y se informa 2025 (año de prueba, no visto).
reg = pd.read_csv(RESULTADOS / 'metricas_regresion.csv')
mae_val = reg[(reg.anio == ANIO_VALIDACION) & ~reg.modelo.isin(NAIVE)].groupby('modelo')['MAE'].mean()
modelo_casos = mae_val.idxmin()
reg25 = reg[(reg.anio == ANIO_PRUEBA) & (reg.modelo == modelo_casos)].sort_values('h')
pers25 = reg[(reg.anio == ANIO_PRUEBA) & (reg.modelo == 'Persistencia')].set_index('h')['MAE']

ale = pd.read_csv(RESULTADOS / 'metricas_alertas.csv')
modelo_alerta, umbral_alerta, desempeno_alerta = {}, {}, []
for tarea in ['alerta_1sem', 'alerta_4sem']:
    v = ale[(ale.tarea == tarea) & (ale.anio == ANIO_VALIDACION) & (ale.modelo != 'Regla_persistencia')]
    m = v.sort_values('brier').modelo.iloc[0]
    modelo_alerta[tarea] = m
    umbral_alerta[tarea] = float(ale[(ale.tarea == tarea) & (ale.modelo == m)].umbral_decision.iloc[0])
    for mod in [m, 'Regla_persistencia']:
        r = ale[(ale.tarea == tarea) & (ale.anio == ANIO_PRUEBA) & (ale.modelo == mod)].iloc[0]
        desempeno_alerta.append({
            'tarea': tarea, 'modelo': mod, 'elegido': mod == m,
            'sensibilidad': numero(r.sensibilidad, 3), 'precision': numero(r.precision, 3),
            'F1': numero(r.F1, 3), 'AUC_PR': numero(r.AUC_PR, 3),
            'inicios': numero(r.inicios_reales), 'sens_inicios': numero(r.sensibilidad_inicios, 3)})

# Comprobación: el umbral leído reproduce exactamente las alertas que activó el modelo.
for tarea in umbral_alerta:
    rehecho = pron[f'prob_{tarea}'] >= umbral_alerta[tarea]
    assert (rehecho == pron[f'{tarea}_activada']).all(), f'El umbral de {tarea} no coincide con el del modelo'

desempeno_casos = [{
    'h': int(r.h), 'MAE': numero(r.MAE, 1), 'MAE_pers': numero(pers25[r.h], 1),
    'mejora': numero(100 * r.mejora_vs_persistencia, 1),
    'cob80': numero(100 * r.cobertura_80, 1), 'cob95': numero(100 * r.cobertura_95, 1),
    'tendencia': numero(100 * r.acierto_tendencia, 1)} for r in reg25.itertuples()]

# ---------------------------------------------------------------- datos por entidad
entidades = []
for r in pron.itertuples():
    h = hist[hist.entidad_id == r.entidad_id]
    serie = [{'f': d.fecha_inicio.strftime('%Y-%m-%d'), 's': int(d.semana_id), 'y': numero(d.casos_t),
              'u': numero(d.umbral_p90_t1, 1),
              'c': canal(r.entidad_id, int(d.semana_id) // 100, int(d.semana_id) % 100)} for d in h.itertuples()]
    pronostico = []
    for k in [1, 2, 3, 4]:
        f = fecha_actual + pd.Timedelta(weeks=k)
        # Semana epidemiológica de la semana pronosticada (se cuenta desde la actual).
        s_k = semana_actual + k
        if s_k % 100 > 52 and not (todo.semana_epi == 53).any():
            s_k = (s_k // 100 + 1) * 100 + s_k % 100 - 52
        pronostico.append({'f': f.strftime('%Y-%m-%d'), 'h': k, 'y': numero(getattr(r, f'pronostico_t{k}')),
                           'lo80': numero(getattr(r, f'lo80_t{k}')), 'hi80': numero(getattr(r, f'hi80_t{k}')),
                           'lo95': numero(getattr(r, f'lo95_t{k}')), 'hi95': numero(getattr(r, f'hi95_t{k}')),
                           'c': canal(r.entidad_id, s_k // 100, s_k % 100)})
    # Situación según el canal: la semana actual observada, cuántas semanas seguidas lleva por encima
    # del límite superior, y el pronóstico de 4 semanas frente a la suma del canal en esas semanas.
    sit = zona(numero(r.casos_t), serie[-1]['c'])
    racha = 0
    for p in reversed(serie):
        if zona(p['y'], p['c']) != 'brote':
            break
        racha += 1
    c4 = [p['c'] for p in pronostico]
    sit4 = None
    if all(c4) and all(p['y'] is not None for p in pronostico):
        sit4 = zona(sum(p['y'] for p in pronostico),
                    {k: sum(c[k] for c in c4) for k in ('li', 'me', 'ls')})
    ult4 = h.loc[h.semana_id == semana_actual, 'umbral_p90_4sem']
    entidades.append({
        'id': r.entidad_id, 'nombre': r.entidad_territorial, 'tipo': r.tipo,
        'casos': numero(r.casos_t), 'umbral1': numero(r.umbral_p90_t1, 1),
        'umbral4': numero(ult4.iloc[0], 1) if len(ult4) else None,
        'suma4': None if any(p['y'] is None for p in pronostico) else int(sum(p['y'] for p in pronostico)),
        'incid4': numero(r.incidencia_t4_por_100k, 1), 'camas': numero(r.camas_por_100k, 1),
        'p1': float(r.prob_alerta_1sem), 'a1': bool(r.alerta_1sem_activada),
        'p4': float(r.prob_alerta_4sem), 'a4': bool(r.alerta_4sem_activada),
        'temp': numero(r.nasa_temp_lag1, 1), 'phiKx': numero(r.control_necesario_phiKx, 2),
        'semaforo': r.semaforo_biologico, 'sit': sit, 'racha': racha, 'sit4': sit4,
        'serie': serie, 'pron': pronostico})

datos = {
    'semana': semana_actual, 'anio': semana_actual // 100, 'num_semana': semana_actual % 100,
    'fecha': fecha_corta(fecha_actual), 'fecha_fin': fecha_corta(fecha_actual + pd.Timedelta(days=6)),
    'modelo_casos': modelo_casos, 'modelo_alerta': modelo_alerta, 'umbral_alerta': umbral_alerta,
    'control_ref': CONTROL_REFERENCIA, 'canal_anios': '2022–2025', 'desempeno_casos': desempeno_casos, 'desempeno_alerta': desempeno_alerta,
    'entidades': entidades}

plantilla = (CARPETA / 'plantilla_tablero.html').read_text(encoding='utf-8')
html = plantilla.replace('/*__DATOS__*/null', json.dumps(datos, ensure_ascii=False))
SALIDA.write_text(html, encoding='utf-8')

print(f'Tablero escrito en {SALIDA}')

# Los mismos datos para la app web (plantilla Horizon en app_tablero/), si está en la carpeta.
DATOS_APP = RAIZ / 'app_tablero' / 'src' / 'data' / 'tablero.json'
if DATOS_APP.parent.exists():
    DATOS_APP.write_text(json.dumps(datos, ensure_ascii=False), encoding='utf-8')
    print(f'Datos de la app escritos en {DATOS_APP}')
print(f'Semana {semana_actual} | modelo de casos: {modelo_casos} | alertas: {modelo_alerta} | umbrales: {umbral_alerta}')
print(f'En alerta a 4 semanas: {sum(e["a4"] for e in entidades)} de {len(entidades)}; '
      f'a 1 semana: {sum(e["a1"] for e in entidades)}')
