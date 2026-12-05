# %% [markdown]
# # Modelo departamental de dengue con historia 2007-2026
#
# Este notebook usa `dengue_gold_ml_historico_2007_2026.csv`: el mismo gold corregido (37 entidades territoriales,
# semanas epidemiológicas), extendido hacia atrás con los microdatos de SIVIGILA desde 2007 y con tres variables nuevas
# (hospitalizados, dengue grave y número de municipios con casos). Cada variable del gold se recalculó desde los casos y
# coincide al 100 % con el gold en 2022-2026.
#
# Pregunta principal: ¿pronostica mejor un modelo que aprende de 15 años y varias epidemias (2010, 2013, 2016, 2019, 2024)
# que uno que solo ve 2022-2023?
#
# Diseño de la evaluación (igual al del modelo anterior, para poder comparar):
# - Entrenamiento: desde el año de inicio elegido hasta 2023.
# - Validación: 2024. Aquí se elige todo: año de inicio, conjunto de variables, hiperparámetros, tipo de objetivo,
#   cuántos modelos se promedian, umbral de alerta y ancho de los intervalos.
# - Prueba: 2025. Los modelos se reentrenan hasta 2024 y se congelan. Ningún valor real de 2025 entra al entrenamiento.
# - 2026 (boletines provisionales): comprobación adicional, con el modelo reentrenado hasta 2025.
#
# Cada periodo se define por la semana pronosticada. Modelos: persistencia, media de 4 semanas, Ridge, binomial negativa,
# ExtraTrees, LightGBM, KNN y el promedio de los mejores. Alerta: regla de persistencia, logística, LightGBM y KNN.
#
# En Colab: suba `dengue_gold_ml_historico_2007_2026.csv` al panel de archivos (o a Drive) y ajuste `RUTA_DATOS`.
# Las librerías ya vienen instaladas en Colab. Todo el notebook tarda entre 20 y 40 minutos.

# %%
# Importaciones y parámetros
import os
import time
import warnings
from pathlib import Path

import lightgbm as lgb
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import statsmodels.api as sm
from scipy import stats
from sklearn.base import BaseEstimator, RegressorMixin
from sklearn.ensemble import ExtraTreesRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.neighbors import KNeighborsClassifier, KNeighborsRegressor
from sklearn.metrics import (accuracy_score, average_precision_score, brier_score_loss, f1_score,
                             precision_score, recall_score, roc_auc_score)
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

warnings.filterwarnings('ignore')

try:
    CARPETA = Path(__file__).resolve().parent
except NameError:  # dentro de un notebook
    CARPETA = Path.cwd()
NOMBRE_DATOS = 'dengue_gold_ml_historico_2007_2026.csv'
CANDIDATAS = [CARPETA / NOMBRE_DATOS, CARPETA.parent / 'historico' / NOMBRE_DATOS, Path('/content') / NOMBRE_DATOS,
              Path('/content/drive/MyDrive') / NOMBRE_DATOS]
RUTA_DATOS = Path(os.environ.get('DENGUE_DATOS', next((p for p in CANDIDATAS if p.exists()), CANDIDATAS[0])))
SALIDA = Path(os.environ.get('DENGUE_SALIDA', CARPETA / 'resultados'))
SALIDA.mkdir(parents=True, exist_ok=True)

ANIO_FIN_ENTRENAMIENTO = 2023
ANIO_VALIDACION = 2024
ANIO_PRUEBA = 2025
ANIO_EXTRA = 2026                    # boletines provisionales
HORIZONTES = list(range(1, 9))       # semanas adelante (1 a 8)
SEMILLA = 42
N_JOBS = -1
NIVELES = [80, 95]                   # niveles de los intervalos de predicción
TAMANOS_ENSAMBLE = [2, 3, 4, 5]      # cuántos modelos promediar: se elige con 2024
EVALUAR_REENTRENO_MENSUAL = False    # True: evalúa también reentrenar cada 4 semanas (con 15 años de historia tarda más de 30 minutos)
ANIOS_INICIO_CANDIDATOS = [2007, 2010, 2012, 2015, 2017, 2019, 2022]   # con cuánta historia entrenar: se elige con 2024
CONJUNTOS_EN_TIEMPO_REAL = ['A_casos', 'C_clima_paper']   # conjuntos disponibles en 2026; los otros se reportan pero no se eligen
PASO_REENTRENO = 4
GRUPOS_NIVEL = [-1, 5, 20, 80, np.inf]   # grupos de casos actuales para el ancho del intervalo (conformal por grupos)
CONTROL_REFERENCIA = 5.45            # phi*Kx de referencia del paper
TABLA_PAPER = {'T': [19.0, 23.9, 29.8], 'nu': [0.068, 0.08, 0.14], 'dq': [0.029, 0.068, 0.07]}
ENTIDADES_GRAFICO = {'76': 'Valle del Cauca', '76001': 'Cali', '68': 'Santander', '50': 'Meta', '13': 'Bolívar', '73': 'Tolima'}

# 'objetivo': 'nivel' predice log(casos futuros); 'cambio' predice log(casos futuros) - log(casos actuales).
REJILLAS = {
    'Ridge': [{'objetivo': o, 'alpha': 100.0} for o in ('nivel', 'cambio')],
    'BinomialNegativa': [{'objetivo': 'nivel'}],
    'ExtraTrees': [{'objetivo': 'cambio', 'min_samples_leaf': m, 'max_features': 0.6} for m in (10, 30)],
    'LightGBM': [{'objetivo': 'cambio', 'num_leaves': l, 'n_estimators': n, 'min_child_samples': 60}
                 for l in (15, 31) for n in (200, 500)],
    'KNN': [{'objetivo': 'cambio', 'variables': 'reducidas', 'n_neighbors': k, 'weights': 'uniform'} for k in (40, 100)],
}
REJILLAS_ALERTA = {
    'Logistica': [{'C': c} for c in (0.01, 0.1, 1.0)],
    'LightGBM_clf': [{'num_leaves': l, 'min_child_samples': 60} for l in (7, 15)],
    'KNN_clf': [{'variables': 'reducidas', 'n_neighbors': k} for k in (40, 100)],
}
OBJETIVOS_ALERTA = {'alerta_1sem': ('y_alerta_t1', 1), 'alerta_4sem': ('y_alerta_4sem', 4)}

T0 = time.time()
def reloj(msg):
    print(f'[{(time.time() - T0) / 60:5.1f} min] {msg}', flush=True)

# %% [markdown]
# ## 1. Datos y verificación de que no hay fuga de información

# %%
g = pd.read_parquet(RUTA_DATOS) if RUTA_DATOS.suffix == '.parquet' else pd.read_csv(RUTA_DATOS, dtype={'entidad_id': str}, low_memory=False)
print('Datos:', RUTA_DATOS, g.shape)
g['entidad_id'] = g['entidad_id'].astype(str)
g = g.sort_values(['entidad_id', 'semana_id']).reset_index(drop=True)
semanas = np.sort(g['semana_id'].unique())
g['iw'] = np.searchsorted(semanas, g['semana_id'])           # índice de semana común a todas las entidades
assert g.groupby('entidad_id')['iw'].apply(lambda s: (s.diff().dropna() == 1).all()).all(), 'hay semanas faltantes'
IW = g['iw'].values
FIN_ANIO = {int(a): int(g.loc[g.anio_epi == a, 'iw'].max()) for a in g.anio_epi.unique()}

def verificar_sin_fuga(d):
    """Recalcula desde casos_t los rezagos, objetivos y umbrales y exige que coincidan con el archivo."""
    s = d.groupby('entidad_id')['casos_t']
    igual = lambda a, b: bool((np.isclose(a, b) | (pd.isna(a) & pd.isna(b))).all())
    for k in [1, 2, 3, 4, 8, 52]:
        assert igual(s.shift(k), d[f'casos_lag{k}']), f'casos_lag{k}'
    assert igual(s.transform(lambda x: x.rolling(4).mean()), d['casos_media_4']), 'casos_media_4'
    for k in [1, 4]:
        assert igual(s.shift(-k), d[f'y_casos_t{k}']), f'y_casos_t{k}'
    u1 = s.transform(lambda x: x.rolling(52, min_periods=52).quantile(0.9))
    assert igual(u1, d['umbral_p90_t1']), 'umbral_p90_t1 usa información que no es del pasado'
    suma4 = s.transform(lambda x: x.rolling(4).sum())
    u4 = suma4.groupby(d['entidad_id']).transform(lambda x: x.rolling(49, min_periods=49).quantile(0.9))
    assert igual(u4, d['umbral_p90_4sem']), 'umbral_p90_4sem usa información que no es del pasado'
    m = d['y_alerta_t1'].notna()
    assert ((d.loc[m, 'y_casos_t1'] > d.loc[m, 'umbral_p90_t1']).astype(float) == d.loc[m, 'y_alerta_t1']).all()
    print('Verificación superada: rezagos, medias, objetivos y umbrales usan solo el pasado.')

verificar_sin_fuga(g)

# %% [markdown]
# ## 2. Variables
# Los conteos pasan a logaritmo (log1p) porque los casos van de 0 a casi 2.000 por semana.
# `rel_*` es cada rezago menos la semana actual: dice si la entidad viene subiendo o bajando sin importar su tamaño.
# `phi_necesario_lag1` es el control biológico que el paper exige para que la población de mosquitos se extinga:
# (nu + delta_q) * (Q(T) - 1), con los parámetros de la tabla 5.1 interpolados a la temperatura de la semana anterior.

# %%
CONTEOS = ['casos_t', 'casos_lag1', 'casos_lag2', 'casos_lag3', 'casos_lag4', 'casos_lag8', 'casos_lag52',
           'casos_media_4', 'casos_media_8', 'casos_desv_4', 'incidencia_t_100k', 'incidencia_media_4',
           'incidencia_3_entidades_cercanas_lag1']
RELATIVOS = ['casos_lag1', 'casos_lag2', 'casos_lag4', 'casos_lag8', 'casos_lag52', 'casos_media_4', 'casos_media_8']
ESTATICAS = ['log_poblacion', 'es_distrito', 'latitud', 'longitud', 'elevacion_cabecera_m', 'camas_por_100k',
             'irca_anio_anterior', 'sen_semana', 'cos_semana']
ONI = ['oni_trimestre_hace_2m', 'oni_trimestre_hace_5m']
NASA = [c for c in g.columns if c.startswith('nasa_') and '_qt_' not in c and 'fuera_rango' not in c]
QT = [c for c in g.columns if c.startswith('nasa_qt_')] + ['phi_necesario_lag1']
NUEVAS = ['l_hospitalizados_lag1', 'prop_hospitalizados_lag1', 'l_casos_dengue_grave_lag1', 'municipios_con_casos_lag1',
          'municipios_con_casos_media_4']   # solo existen con microdatos (2007-2025); en 2026 quedan vacías

def control_necesario(temp, qt):
    t = np.clip(temp, TABLA_PAPER['T'][0], TABLA_PAPER['T'][-1])
    return (np.interp(t, TABLA_PAPER['T'], TABLA_PAPER['nu']) + np.interp(t, TABLA_PAPER['T'], TABLA_PAPER['dq'])) * (qt - 1)

def construir_variables(d):
    X = pd.DataFrame(index=d.index)
    for c in CONTEOS:
        X['l_' + c] = np.log1p(d[c])
    for c in RELATIVOS:
        X['rel_' + c] = X['l_' + c] - X['l_casos_t']
    X['cambio_slog'] = np.sign(d['cambio_casos_t']) * np.log1p(d['cambio_casos_t'].abs())
    for c in ESTATICAS + ONI + NASA + QT[:-1]:
        X[c] = d[c]
    X['phi_necesario_lag1'] = control_necesario(d['nasa_temp_lag1'], d['nasa_qt_lag1'])
    X['l_hospitalizados_lag1'] = np.log1p(d['hospitalizados_lag1'])
    X['l_casos_dengue_grave_lag1'] = np.log1p(d['casos_dengue_grave_lag1'])
    for c in ['prop_hospitalizados_lag1', 'municipios_con_casos_lag1', 'municipios_con_casos_media_4']:
        X[c] = d[c]
    # para la alerta: qué tan cerca está la entidad de su propio umbral
    X['ratio_umbral_t'] = d['casos_t'] / d['umbral_p90_t1']
    X['ratio_umbral_m4'] = d['casos_media_4'] / d['umbral_p90_t1']
    X['ratio_umbral_4sem'] = 4 * d['casos_media_4'] / d['umbral_p90_4sem']
    X['l_umbral_t1'] = np.log1p(d['umbral_p90_t1'])
    X['l_umbral_4sem'] = np.log1p(d['umbral_p90_4sem'])
    return X.replace([np.inf, -np.inf], np.nan)   # umbral 0 en entidades casi sin casos

X = construir_variables(g)
BASE_A = ['l_' + c for c in CONTEOS] + ['rel_' + c for c in RELATIVOS] + ['cambio_slog'] + ESTATICAS + ONI
CONJUNTOS = {'A_casos': BASE_A, 'C_clima_paper': BASE_A + NASA + QT, 'D_casos_microdatos': BASE_A + NUEVAS}
CONJUNTO_PRINCIPAL = 'C_clima_paper'     # provisional: la sección 4a lo elige con 2024
ANIO_INICIO = 2022                        # provisional: la sección 4a lo elige con 2024
VARS = CONJUNTOS[CONJUNTO_PRINCIPAL]
VARS_ALERTA = VARS + ['ratio_umbral_t', 'ratio_umbral_m4', 'ratio_umbral_4sem', 'l_umbral_t1', 'l_umbral_4sem']
VARS_KNN = ['l_casos_t', 'rel_casos_lag1', 'rel_casos_lag2', 'rel_casos_lag4', 'rel_casos_media_4', 'l_incidencia_t_100k',
            'l_incidencia_3_entidades_cercanas_lag1', 'sen_semana', 'cos_semana', 'nasa_temp_media_1a4',
            'nasa_lluvia_media_1a4', 'nasa_hum_media_1a4', 'oni_trimestre_hace_2m']
VARS_KNN_ALERTA = VARS_KNN + ['ratio_umbral_t', 'ratio_umbral_m4', 'ratio_umbral_4sem']
VARS_BN = ['l_casos_t', 'l_casos_lag1', 'l_casos_lag2', 'l_casos_lag4', 'l_casos_media_4',
           'l_incidencia_3_entidades_cercanas_lag1', 'sen_semana', 'cos_semana', 'log_poblacion',
           'nasa_temp_media_5a8', 'nasa_hum_media_5a8', 'nasa_lluvia_media_5a8', 'nasa_qt_media_5a8', 'oni_trimestre_hace_2m']

# objetivo en logaritmo para cada horizonte (se calcula desde casos_t, igual que y_casos_t1 y y_casos_t4)
Y = {h: np.log1p(g.groupby('entidad_id')['casos_t'].shift(-h)).values for h in HORIZONTES}
VALIDO = {h: (~np.isnan(Y[h])) & g['casos_t'].notna().values for h in HORIZONTES}
ANIO_OBJ = {h: semanas[np.minimum(IW + h, len(semanas) - 1)] // 100 for h in HORIZONTES}   # año de la semana pronosticada
print(f'{len(g)} filas, {g.entidad_id.nunique()} entidades, {len(semanas)} semanas; variables: '
      + ', '.join(f'{k}={len(v)}' for k, v in CONJUNTOS.items()))

def filas_entrenamiento(h, hasta_anio, desde_anio=None):
    """Filas desde `desde_anio` cuyo valor objetivo ya se conocía al cierre de `hasta_anio`."""
    desde = ANIO_INICIO if desde_anio is None else desde_anio
    return VALIDO[h] & (IW + h <= FIN_ANIO[hasta_anio]) & (g['anio_epi'].values >= desde)

def filas_evaluacion(h, anio):
    """Filas cuya semana pronosticada cae en `anio`."""
    return VALIDO[h] & (ANIO_OBJ[h] == anio)

# %% [markdown]
# ## 3. Modelos
# Todos devuelven log1p(casos). La imputación (mediana) y el escalado van dentro del pipeline,
# así que se ajustan solo con las filas de entrenamiento.

# %%
class BinomialNegativa(BaseEstimator, RegressorMixin):
    """GLM binomial negativo con enlace log. La dispersión se estima con la regresión auxiliar de Cameron y Trivedi."""
    def __init__(self, columnas=None):
        self.columnas = columnas

    def fit(self, X, y):
        Xs = X[self.columnas]
        self.prep_ = make_pipeline(SimpleImputer(strategy='median'), StandardScaler()).fit(Xs)
        Z = sm.add_constant(self.prep_.transform(Xs), has_constant='add')
        conteo = np.expm1(y)
        pois = sm.GLM(conteo, Z, family=sm.families.Poisson()).fit()
        mu = pois.mu
        self.alpha_ = float(np.clip(((conteo - mu) ** 2 - conteo).sum() / (mu ** 2).sum(), 1e-3, 10))
        try:
            self.res_ = sm.GLM(conteo, Z, family=sm.families.NegativeBinomial(alpha=self.alpha_)).fit(maxiter=200)
        except Exception:
            self.res_ = pois
        return self

    def predict(self, X):
        Z = sm.add_constant(self.prep_.transform(X[self.columnas]), has_constant='add')
        return np.log1p(np.clip(self.res_.predict(Z), 0, 1e5))

def crear_estimador(familia, params):
    p = {k: v for k, v in params.items() if k not in ('objetivo', 'variables')}
    if familia == 'Ridge':
        return make_pipeline(SimpleImputer(strategy='median', add_indicator=True), StandardScaler(), Ridge(**p))
    if familia == 'BinomialNegativa':
        return BinomialNegativa(columnas=VARS_BN)
    if familia == 'ExtraTrees':
        return make_pipeline(SimpleImputer(strategy='median', add_indicator=True),
                             ExtraTreesRegressor(n_estimators=200, n_jobs=N_JOBS, random_state=SEMILLA, **p))
    if familia == 'LightGBM':
        return lgb.LGBMRegressor(learning_rate=0.05, subsample=0.8, subsample_freq=1, colsample_bytree=0.8,
                                 reg_lambda=1.0, random_state=SEMILLA, n_jobs=N_JOBS, verbose=-1, **p)
    if familia == 'KNN':
        return make_pipeline(SimpleImputer(strategy='median'), StandardScaler(), KNeighborsRegressor(n_jobs=N_JOBS, **p))
    if familia == 'KNN_clf':
        return make_pipeline(SimpleImputer(strategy='median'), StandardScaler(), KNeighborsClassifier(n_jobs=N_JOBS, **p))
    if familia == 'Logistica':
        return make_pipeline(SimpleImputer(strategy='median', add_indicator=True), StandardScaler(),
                             LogisticRegression(max_iter=3000, **p))
    if familia == 'LightGBM_clf':
        return lgb.LGBMClassifier(n_estimators=300, learning_rate=0.05, subsample=0.8, subsample_freq=1, colsample_bytree=0.8,
                                  reg_lambda=1.0, random_state=SEMILLA, n_jobs=N_JOBS, verbose=-1, **p)
    raise ValueError(familia)

class Pronosticador:
    """Envuelve un estimador. Si el objetivo es 'cambio', aprende log(casos futuros) - log(casos actuales)
    y al predecir le suma el nivel actual. Así un modelo de árboles no necesita haber visto niveles tan altos."""
    def __init__(self, familia, params, columnas):
        self.familia, self.params = familia, params
        self.columnas = VARS_KNN if params.get('variables') == 'reducidas' else columnas
        self.cambio = params.get('objetivo') == 'cambio'

    def fit(self, filas, y):
        base = X.loc[filas, 'l_casos_t'].values if self.cambio else 0
        self.est = crear_estimador(self.familia, self.params).fit(X.loc[filas, self.columnas], y - base)
        return self

    def predict(self, filas):
        base = X.loc[filas, 'l_casos_t'].values if self.cambio else 0
        return self.est.predict(X.loc[filas, self.columnas]) + base

def etiqueta(familia, params):
    return familia if not params else familia + '(' + ','.join(f'{k}={v}' for k, v in params.items()) + ')'

def pronosticar(familia, params, h, hasta_anio, anio_eval, columnas=None, y_entrenamiento=None):
    """Entrena con los objetivos conocidos hasta `hasta_anio` y pronostica las semanas de `anio_eval`."""
    columnas = columnas or VARS
    tr, te = filas_entrenamiento(h, hasta_anio), filas_evaluacion(h, anio_eval)
    if familia == 'Persistencia':
        pred, pred_tr, modelo = X.loc[te, 'l_casos_t'].values, X.loc[tr, 'l_casos_t'].values, None
    elif familia == 'Media_4_semanas':
        pred, pred_tr, modelo = X.loc[te, 'l_casos_media_4'].values, X.loc[tr, 'l_casos_media_4'].values, None
    else:
        y = Y[h][tr] if y_entrenamiento is None else y_entrenamiento(Y[h][tr])
        modelo = Pronosticador(familia, params, columnas).fit(tr, y)
        pred, pred_tr = modelo.predict(te), modelo.predict(tr)
    mae_tr = np.nanmean(np.abs(np.expm1(Y[h][tr]) - np.expm1(pred_tr)))
    df = pd.DataFrame({'familia': familia, 'config': etiqueta(familia, params), 'h': h, 'anio': anio_eval,
                       'fila': np.where(te)[0], 'y_log': Y[h][te], 'pred_log': pred, 'mae_entrenamiento': mae_tr})
    return df, modelo

# %% [markdown]
# ## 4a. ¿Cuánto ayuda la historia? Elección del año de inicio y del conjunto de variables con 2024
# Se compara un mismo LightGBM entrenado desde distintos años (2007 a 2022), con tres conjuntos de variables:
# A (casos, población, ONI y estáticas, disponibles en todos los años), C (A más clima NASA y Q(T), que solo existen desde 2022)
# y D (A más hospitalizados, dengue grave y municipios con casos, que dependen de microdatos que el INS publica al cerrar el año).
# Se elige con la validación 2024 entre los conjuntos disponibles en tiempo real (A y C). 2025 se muestra solo como referencia.

# %%
reloj('Comparación de años de inicio y conjuntos de variables')
PARAMS_COMPARACION = {'objetivo': 'cambio', 'num_leaves': 15, 'n_estimators': 300, 'min_child_samples': 60}
comp = []
for inicio in ANIOS_INICIO_CANDIDATOS:
    for nombre_c, cols in CONJUNTOS.items():
        for anio_eval in [ANIO_VALIDACION - 1, ANIO_VALIDACION, ANIO_PRUEBA]:
            errores, errores_p = [], []
            for h in HORIZONTES:
                tr, te = filas_entrenamiento(h, anio_eval - 1, inicio), filas_evaluacion(h, anio_eval)
                if tr.sum() < 500:
                    continue
                pred = Pronosticador('LightGBM', PARAMS_COMPARACION, cols).fit(tr, Y[h][tr]).predict(te)
                errores.append(np.abs(np.expm1(Y[h][te]) - np.expm1(pred)).mean())
                errores_p.append(np.abs(np.expm1(Y[h][te]) - g['casos_t'].values[te]).mean())
            comp.append({'anio_inicio': inicio, 'conjunto': nombre_c, 'anio': anio_eval, 'MAE_medio_h1_h8': np.mean(errores),
                         'mejora_vs_persistencia_%': 100 * (1 - np.mean(errores) / np.mean(errores_p))})
    reloj(f'  inicio {inicio}')
COMP = pd.DataFrame(comp)
COMP.to_csv(SALIDA / 'comparacion_historia_y_variables.csv', index=False)
print('Mejora media de 1 a 8 semanas frente a la persistencia (%). Se elige con 2024; 2023 y 2025 son referencia:')
print(COMP.pivot_table(index=['anio_inicio', 'conjunto'], columns='anio', values='mejora_vs_persistencia_%').round(1).to_string())
elegible = COMP[(COMP.anio == ANIO_VALIDACION) & COMP.conjunto.isin(CONJUNTOS_EN_TIEMPO_REAL)].sort_values('MAE_medio_h1_h8').iloc[0]
ANIO_INICIO, CONJUNTO_PRINCIPAL = int(elegible.anio_inicio), elegible.conjunto
VARS = CONJUNTOS[CONJUNTO_PRINCIPAL]
VARS_ALERTA = VARS + ['ratio_umbral_t', 'ratio_umbral_m4', 'ratio_umbral_4sem', 'l_umbral_t1', 'l_umbral_4sem']
if not any(c.startswith('nasa_') for c in VARS):   # sin clima, KNN y binomial negativa tampoco lo usan
    VARS_KNN = [c for c in VARS_KNN if not c.startswith('nasa_')]
    VARS_KNN_ALERTA = VARS_KNN + ['ratio_umbral_t', 'ratio_umbral_m4', 'ratio_umbral_4sem']
    VARS_BN = [c for c in VARS_BN if not c.startswith('nasa_')]
print(f'Elegido con 2024: entrenar desde {ANIO_INICIO} con el conjunto {CONJUNTO_PRINCIPAL} ({len(VARS)} variables).')

# %% [markdown]
# ## 4. Validación 2024: entrenar hasta 2023 y elegir configuración y tipo de objetivo

# %%
reloj('Validación 2024')
TODAS = {'Persistencia': [{}], 'Media_4_semanas': [{}], **REJILLAS}
val = []
for fam, rejilla in TODAS.items():
    for params in rejilla:
        for h in HORIZONTES:
            val.append(pronosticar(fam, params, h, ANIO_FIN_ENTRENAMIENTO, ANIO_VALIDACION)[0])
    reloj(f'  {fam}: {len(rejilla)} configuraciones')
VAL = pd.concat(val, ignore_index=True)
VAL['err'] = (np.expm1(VAL.y_log) - np.expm1(VAL.pred_log)).abs()
mae_val = VAL.groupby(['familia', 'config'])['err'].mean().rename('MAE_validacion_2024').reset_index()
elegidos = mae_val.loc[mae_val.groupby('familia')['MAE_validacion_2024'].idxmin()].sort_values('MAE_validacion_2024')
mae_val.sort_values('MAE_validacion_2024').to_csv(SALIDA / 'seleccion_hiperparametros.csv', index=False)
print(elegidos.round(2).to_string(index=False))
CONFIG = {fam: next(p for p in TODAS[fam] if etiqueta(fam, p) == cfg) for fam, cfg in zip(elegidos.familia, elegidos.config)}
NAIVE = ['Persistencia', 'Media_4_semanas']
VAL = VAL[VAL.config.isin(elegidos.config)].assign(modelo=lambda d: d.familia).drop(columns='err')
ORDEN_FAMILIAS = [f for f in elegidos.familia if f not in NAIVE]
mae_tamano = {}
for k in TAMANOS_ENSAMBLE:
    e = VAL[VAL.modelo.isin(ORDEN_FAMILIAS[:k])].groupby(['h', 'fila']).agg(y_log=('y_log', 'first'), pred_log=('pred_log', 'mean'))
    mae_tamano[k] = (np.expm1(e.y_log) - np.expm1(e.pred_log)).abs().mean()
MIEMBROS = ORDEN_FAMILIAS[:min(mae_tamano, key=mae_tamano.get)]
print('MAE 2024 según cuántos modelos se promedian:', {k: round(v, 2) for k, v in mae_tamano.items()})

def con_ensamble(p):
    e = (p[p.modelo.isin(MIEMBROS)].groupby(['h', 'anio', 'fila'], as_index=False)
         .agg(y_log=('y_log', 'first'), pred_log=('pred_log', 'mean'), mae_entrenamiento=('mae_entrenamiento', 'mean')))
    return pd.concat([p, e.assign(modelo='Ensamble', familia='Ensamble', config='Ensamble(' + '+'.join(MIEMBROS) + ')')], ignore_index=True)

VAL = con_ensamble(VAL)
MAE_VAL = VAL.assign(err=(np.expm1(VAL.y_log) - np.expm1(VAL.pred_log)).abs()).groupby('modelo')['err'].mean()
MEJOR = MAE_VAL.drop(NAIVE).idxmin()
print(f'Ensamble con {MIEMBROS}. Modelo elegido con 2024: {MEJOR} '
      f'(MAE {MAE_VAL[MEJOR]:.1f} frente a {MAE_VAL["Persistencia"]:.1f} de la persistencia)')

# %% [markdown]
# ## 5. Prueba 2025 (modelo entrenado hasta 2024) y comprobación 2026 (entrenado hasta 2025)
# Intervalos conformales: el ancho sale de los errores del año anterior, que el modelo de ese año no había visto,
# calculado por separado para cada grupo de casos actuales (0-5, 6-20, 21-80, más de 80).
# Para 2025 se usan los errores de 2024 y para 2026 los de 2025.

# %%
reloj('Prueba 2025 y comprobación 2026')
res = [VAL]
for anio_eval in [ANIO_PRUEBA, ANIO_EXTRA]:
    partes = [pronosticar(fam, CONFIG[fam], h, anio_eval - 1, anio_eval)[0].assign(modelo=fam)
              for fam in CONFIG for h in HORIZONTES]
    res.append(con_ensamble(pd.concat(partes, ignore_index=True)))
P = pd.concat(res, ignore_index=True)

def grupo_nivel(filas):
    return np.digitize(g['casos_t'].values[filas], GRUPOS_NIVEL[1:-1], right=True)

def cuantil_conformal(r, nivel):
    return np.quantile(r, min(1.0, np.ceil((len(r) + 1) * nivel / 100) / len(r)))

def agregar_intervalos(p):
    """El error en logaritmo es mayor cuando hay pocos casos, así que el ancho se calcula por grupo de casos actuales,
    con los errores del año anterior en ese mismo grupo."""
    p = p.copy()
    p['res_abs'] = (p.y_log - p.pred_log).abs()
    p['grupo'] = grupo_nivel(p['fila'].values)
    for nivel in NIVELES:
        p[f'q{nivel}'] = np.nan
    for (mod, h, gr), sub in p.groupby(['modelo', 'h', 'grupo']):
        for anio in [ANIO_PRUEBA, ANIO_EXTRA]:
            r = sub.loc[sub.anio == anio - 1, 'res_abs'].values
            for nivel in NIVELES:
                p.loc[sub.index[sub.anio == anio], f'q{nivel}'] = cuantil_conformal(r, nivel)
    return p.drop(columns='res_abs')

def completar(p):
    p = p.copy()
    for col, fuente in [('entidad_id', 'entidad_id'), ('entidad', 'entidad_territorial'), ('semana_origen', 'semana_id'), ('casos_t', 'casos_t')]:
        p[col] = g[fuente].values[p['fila']]
    p['semana_objetivo'] = semanas[IW[p['fila']] + p['h']]
    p['y'], p['pred'] = np.expm1(p['y_log']), np.expm1(p['pred_log'])
    for nivel in NIVELES:
        if f'q{nivel}' in p:
            p[f'lo{nivel}'] = np.expm1(np.maximum(p['pred_log'] - p[f'q{nivel}'], 0))
            p[f'hi{nivel}'] = np.expm1(p['pred_log'] + p[f'q{nivel}'])
    return p

P = completar(agregar_intervalos(P))

# %% [markdown]
# ### Modo operativo: reentrenar cada 4 semanas
# En la realidad el modelo no se queda congelado un año: cada mes se reentrena con las semanas que ya pasaron.
# Aquí se simula eso para 2025 y 2026. En cada corte solo se usan objetivos ya ocurridos (semana + h <= corte),
# así que no hay información futura. Se reporta aparte del examen congelado.

# %%
OP = None
if EVALUAR_REENTRENO_MENSUAL:
    reloj('Modo operativo: reentrenamiento cada 4 semanas')
    op = []
    for anio in [ANIO_PRUEBA, ANIO_EXTRA]:
        for c in range(FIN_ANIO[anio - 1] + 1 - max(HORIZONTES), FIN_ANIO[anio] + 1, PASO_REENTRENO):
            for h in HORIZONTES:
                tr = VALIDO[h] & (IW + h <= c) & (g['anio_epi'].values >= ANIO_INICIO)
                te = VALIDO[h] & (IW >= c) & (IW < c + PASO_REENTRENO) & (ANIO_OBJ[h] == anio)
                if te.sum() == 0:
                    continue
                pred = np.mean([Pronosticador(f, CONFIG[f], VARS).fit(tr, Y[h][tr]).predict(te) for f in MIEMBROS], axis=0)
                op.append(pd.DataFrame({'familia': 'Ensamble', 'config': 'reentreno_mensual', 'h': h, 'anio': anio,
                                        'fila': np.where(te)[0], 'y_log': Y[h][te], 'pred_log': pred, 'mae_entrenamiento': np.nan}))
        reloj(f'  {anio}')
    OP = completar(pd.concat(op, ignore_index=True).assign(modelo='Ensamble_reentreno_mensual'))

# %% [markdown]
# ## 6. Métricas de regresión
# - MAE: error absoluto medio, en casos por semana y entidad.
# - Error relativo: suma de los errores dividida por la suma de los casos reales (qué porcentaje de los casos se falla).
# - Mejora frente a la persistencia: 1 - MAE_modelo / MAE_persistencia. Si es negativa, el modelo no sirve.
# - Cobertura: porcentaje de valores reales dentro del intervalo. Debe quedar cerca del nivel nominal (80 % y 95 %).
# - Puntaje de intervalo (Winkler): ancho más una penalización cuando el valor real queda afuera. Menor es mejor.
# - Acierto de tendencia: porcentaje de veces que el modelo acierta si los casos suben o bajan frente a la semana actual.
# - Error en el total nacional: suma de las 37 entidades, pronosticado frente a real.

# %%
def puntaje_intervalo(y, lo, hi, nivel):
    a = 1 - nivel / 100
    return (hi - lo) + (2 / a) * (lo - y) * (y < lo) + (2 / a) * (y - hi) * (y > hi)

def metricas(d):
    e = d['y'] - d['pred']
    sube_real, sube_pred = np.sign(d['y'] - d['casos_t']), np.sign(d['pred'] - d['casos_t'])
    tot = d.groupby('semana_objetivo')[['y', 'pred']].sum()
    out = {'n': len(d), 'MAE': np.abs(e).mean(), 'RMSE': np.sqrt((e ** 2).mean()), 'sesgo': e.mean(),
           'error_relativo_%': 100 * np.abs(e).sum() / d['y'].sum(),
           'acierto_tendencia': (sube_real == sube_pred)[sube_real != 0].mean(),
           'error_total_nacional_%': 100 * (tot.pred - tot.y).abs().sum() / tot.y.sum()}
    for nivel in NIVELES:
        ok = d[f'q{nivel}'].notna() if f'q{nivel}' in d else pd.Series(False, index=d.index)
        out[f'cobertura_{nivel}'] = ((d.y >= d[f'lo{nivel}']) & (d.y <= d[f'hi{nivel}']))[ok].mean() if ok.any() else np.nan
        out[f'ancho_{nivel}'] = (d[f'hi{nivel}'] - d[f'lo{nivel}'])[ok].mean() if ok.any() else np.nan
        out[f'puntaje_intervalo_{nivel}'] = puntaje_intervalo(d.y, d[f'lo{nivel}'], d[f'hi{nivel}'], nivel)[ok].mean() if ok.any() else np.nan
    return pd.Series(out)

def tabla_metricas(p):
    t = p.groupby(['anio', 'h', 'modelo']).apply(metricas).reset_index()
    ref = t[t.modelo == 'Persistencia'].set_index(['anio', 'h'])['MAE'].rename('ref')
    t = t.join(ref, on=['anio', 'h'])
    t['mejora_vs_persistencia'] = 1 - t['MAE'] / t['ref']
    return t.drop(columns='ref')

MET = tabla_metricas(P)
MET.to_csv(SALIDA / 'metricas_regresion.csv', index=False)
for anio in [ANIO_VALIDACION, ANIO_PRUEBA, ANIO_EXTRA]:
    t = MET[MET.anio == anio].pivot(index='modelo', columns='h', values='MAE').round(1)
    t['mejora_media_%'] = (100 * MET[MET.anio == anio].groupby('modelo')['mejora_vs_persistencia'].mean()).round(1)
    print(f'\nMAE por horizonte, {anio} (casos por semana):')
    print(t.sort_values('mejora_media_%', ascending=False).to_string())

if OP is not None:
    MET_OP = tabla_metricas(pd.concat([OP, P[(P.modelo.isin(['Persistencia', 'Ensamble'])) & P.anio.isin([ANIO_PRUEBA, ANIO_EXTRA])]], ignore_index=True))
    MET_OP.to_csv(SALIDA / 'metricas_modo_operativo.csv', index=False)
    print('\nModo operativo frente al examen congelado (mejora frente a la persistencia, %):')
    print((100 * MET_OP.pivot_table(index='modelo', columns=['anio', 'h'], values='mejora_vs_persistencia')).round(1).to_string())

# Acumulado de las 4 semanas siguientes (útil para planear): se suman los pronósticos de 1 a 4 semanas desde el mismo origen
def error_acumulado(p, modelo, anio):
    d = p[(p.modelo == modelo) & (p.anio == anio) & (p.h <= 4)].pivot_table(index='fila', columns='h', values=['y', 'pred']).dropna()
    real, pron = d['y'].sum(axis=1), d['pred'].sum(axis=1)
    return 100 * (real - pron).abs().sum() / real.sum()
ACUM = pd.DataFrame([{'modelo': m, 'anio': a, 'error_relativo_acumulado_4sem_%': error_acumulado(P, m, a)}
                     for m in ['Persistencia', 'Ensamble'] for a in [ANIO_VALIDACION, ANIO_PRUEBA, ANIO_EXTRA]])
ACUM.to_csv(SALIDA / 'error_acumulado_4_semanas.csv', index=False)
print(ACUM.round(1).to_string(index=False))

# %%
# Ablación: ¿cuánto aportan el clima NASA y la Q(T) del paper? (LightGBM con la configuración elegida)
reloj('Ablación de variables')
abl = [pronosticar('LightGBM', CONFIG['LightGBM'], h, anio_eval - 1, anio_eval, columnas=cols)[0].assign(modelo='LightGBM_' + nombre_c)
       for nombre_c, cols in CONJUNTOS.items() for anio_eval in [ANIO_VALIDACION, ANIO_PRUEBA] for h in HORIZONTES]
base_pers = P[(P.modelo == 'Persistencia') & P.anio.isin([ANIO_VALIDACION, ANIO_PRUEBA])][list(abl[0].columns)]
ABL = completar(pd.concat(abl + [base_pers], ignore_index=True))
ablacion = tabla_metricas(ABL)
ablacion.to_csv(SALIDA / 'ablacion_variables.csv', index=False)
print('Mejora media h1-h4 frente a la persistencia (%):')
print((100 * ablacion.groupby(['modelo', 'anio'])['mejora_vs_persistencia'].mean()).unstack().round(1).to_string())

# %% [markdown]
# ## 7. Diagnóstico de sobreajuste y fuga de información

# %%
# 7.1 Error en entrenamiento, validación y prueba. Los árboles siempre ajustan mejor el entrenamiento;
# la señal de sobreajuste es que la ventaja frente a la persistencia caiga mucho de 2024 a 2025 o se vuelva negativa.
d = P[P.anio.isin([ANIO_VALIDACION, ANIO_PRUEBA])]
brecha = d.groupby(['modelo', 'anio']).apply(lambda x: pd.Series({
    'MAE_entrenamiento': x.mae_entrenamiento.mean(), 'MAE_fuera_de_muestra': (x.y - x.pred).abs().mean()})).unstack('anio')
brecha.columns = [f'{a}_{b}' for a, b in brecha.columns]
mejora = (100 * MET[MET.anio.isin([ANIO_VALIDACION, ANIO_PRUEBA])].groupby(['modelo', 'anio'])['mejora_vs_persistencia'].mean()).unstack()
brecha = brecha.join(mejora.rename(columns=lambda a: f'mejora_%_{a}'))
brecha.to_csv(SALIDA / 'diagnostico_sobreajuste.csv')
print(brecha.round(1).to_string())
orden = MET[MET.anio.isin([ANIO_VALIDACION, ANIO_PRUEBA])].groupby(['modelo', 'anio'])['MAE'].mean().unstack()
print('Correlación de Spearman entre el orden de los modelos en 2024 y en 2025:',
      round(stats.spearmanr(orden[ANIO_VALIDACION], orden[ANIO_PRUEBA]).statistic, 2))

# 7.2 Objetivo permutado: al desordenar el objetivo de entrenamiento el modelo debe quedar peor que la persistencia.
# Si siguiera acertando, estaría sacando la respuesta de alguna variable que contiene el futuro.
rng = np.random.default_rng(SEMILLA)
perm = []
for fam in [f for f in MIEMBROS if f != 'BinomialNegativa']:
    for h in [1, 4, 8]:
        for tipo in ['real', 'permutado']:
            fn = None if tipo == 'real' else rng.permutation
            df, _ = pronosticar(fam, CONFIG[fam], h, ANIO_PRUEBA - 1, ANIO_PRUEBA, y_entrenamiento=fn)
            perm.append({'modelo': fam, 'h': h, 'objetivo': tipo, 'MAE': (np.expm1(df.y_log) - np.expm1(df.pred_log)).abs().mean()})
perm = pd.DataFrame(perm).pivot_table(index=['modelo', 'h'], columns='objetivo', values='MAE').reset_index()
perm['MAE_persistencia'] = [MET[(MET.anio == ANIO_PRUEBA) & (MET.h == h) & (MET.modelo == 'Persistencia')].MAE.iloc[0] for h in perm.h]
perm.to_csv(SALIDA / 'prueba_permutacion.csv', index=False)
print(perm.round(1).to_string(index=False))

# 7.3 Diebold-Mariano con la corrección de Harvey, Leybourne y Newbold: ¿la ventaja sobre la persistencia es real o casual?
def diebold_mariano(d_t, h):
    d_t = np.asarray(d_t); n = len(d_t); dm = d_t.mean()
    gam = [np.mean((d_t[k:] - dm) * (d_t[:n - k] - dm)) for k in range(h)]
    var = (gam[0] + 2 * sum(gam[1:])) / n
    est = dm / np.sqrt(var) * np.sqrt((n + 1 - 2 * h + h * (h - 1) / n) / n)
    return est, 2 * stats.t.sf(abs(est), df=n - 1)

dm_rows = []
for anio in [ANIO_VALIDACION, ANIO_PRUEBA, ANIO_EXTRA]:
    for mod in [m for m in P.modelo.unique() if m != 'Persistencia']:
        for h in HORIZONTES:
            a = P[(P.anio == anio) & (P.h == h)]
            x = a[a.modelo == mod].set_index('fila')
            b = a[a.modelo == 'Persistencia'].set_index('fila').loc[x.index]
            dif = ((x.y - x.pred).abs() - (b.y - b.pred).abs()).groupby(x.semana_objetivo).mean()
            est, pv = diebold_mariano(dif.values, h)
            dm_rows.append({'anio': anio, 'modelo': mod, 'h': h, 'dif_MAE_vs_persistencia': dif.mean(), 'estadistico_DM': est, 'p_valor': pv})
DM = pd.DataFrame(dm_rows)
DM.to_csv(SALIDA / 'prueba_diebold_mariano.csv', index=False)

# 7.4 Curva de aprendizaje: MAE en 2025 entrenando desde el año de inicio elegido hasta 2016, 2020, 2023 y 2024.
# Si el error baja al agregar datos, el modelo generaliza y todavía le sirven más datos.
curva = []
for fam in MIEMBROS:
    for hasta in [2016, 2020, 2023, 2024]:
        for h in [1, 4, 8]:
            if hasta < ANIO_INICIO:
                continue
            df, _ = pronosticar(fam, CONFIG[fam], h, hasta, ANIO_PRUEBA)
            curva.append({'modelo': fam, 'entrenado_hasta': hasta, 'h': h, 'MAE_2025': (np.expm1(df.y_log) - np.expm1(df.pred_log)).abs().mean()})
curva = pd.DataFrame(curva).pivot_table(index=['modelo', 'h'], columns='entrenado_hasta', values='MAE_2025')
curva.to_csv(SALIDA / 'curva_aprendizaje.csv')
print(curva.round(1).to_string())

# 7.5 Estabilidad de las variables importantes de LightGBM: top 10 del modelo entrenado hasta 2023 frente al entrenado hasta 2024
imp = {}
for anio_eval in [ANIO_VALIDACION, ANIO_PRUEBA]:
    for h in HORIZONTES:
        tr = filas_entrenamiento(h, anio_eval - 1)
        imp[(anio_eval, h)] = pd.Series(Pronosticador('LightGBM', CONFIG['LightGBM'], VARS).fit(tr, Y[h][tr]).est.feature_importances_, index=VARS)
IMP = pd.DataFrame(imp)
top = lambda s: set(s.nlargest(10).index)
jacc = [len(top(IMP[(ANIO_VALIDACION, h)]) & top(IMP[(ANIO_PRUEBA, h)])) / len(top(IMP[(ANIO_VALIDACION, h)]) | top(IMP[(ANIO_PRUEBA, h)]))
        for h in HORIZONTES]
imp_media = (IMP / IMP.sum()).mean(axis=1).sort_values(ascending=False)
imp_media.rename('importancia_relativa_media').to_csv(SALIDA / 'importancia_variables_lightgbm.csv')
print('Coincidencia del top 10 entre el modelo hasta 2023 y el modelo hasta 2024, por horizonte (Jaccard):', np.round(jacc, 2))
print(imp_media.head(10).round(3).to_string())

# 7.6 Por departamento: ¿en cuántos le gana el modelo elegido a la persistencia en 2025?
pe = P[(P.anio == ANIO_PRUEBA) & P.modelo.isin([MEJOR, 'Persistencia'])].assign(e=lambda d: (d.y - d.pred).abs())
pe = pe.groupby(['entidad_id', 'entidad', 'h', 'modelo'])['e'].mean().unstack('modelo')
pe['gana_modelo'] = pe[MEJOR] < pe['Persistencia']
pe.reset_index().to_csv(SALIDA / 'resultado_por_departamento_2025.csv', index=False)
print(f'Departamentos donde {MEJOR} le gana a la persistencia en 2025, por horizonte:',
      pe.groupby('h')['gana_modelo'].sum().to_dict(), f'de {g.entidad_id.nunique()}')

# %% [markdown]
# ## 8. Alerta de brote
# Objetivo: que los casos superen el percentil 90 de las últimas 52 semanas de la propia entidad,
# a 1 semana o en el acumulado de las 4 semanas siguientes. Mismo esquema: entrenar hasta 2023, elegir con 2024
# (configuración por Brier y umbral de decisión por F1) y probar en 2025 con el modelo entrenado hasta 2024.
# Como las alertas duran varias semanas, la regla "alertar si ya estamos sobre el umbral" es difícil de superar.
# Por eso se reporta aparte el desempeño en los inicios de brote: semanas en que la entidad seguía por debajo de su umbral.

# %%
reloj('Alertas')
TODAS_A = {'Regla_persistencia': [{}], **REJILLAS_ALERTA}

def pronosticar_alerta(familia, params, tarea, hasta_anio, anio_eval):
    obj, k = OBJETIVOS_ALERTA[tarea]
    y_all = g[obj].values
    valido = ~np.isnan(y_all) & g['umbral_p90_t1'].notna().values
    anio_obj = semanas[np.minimum(IW + k, len(semanas) - 1)] // 100
    tr = valido & (IW + k <= FIN_ANIO[hasta_anio]) & (g['anio_epi'].values >= ANIO_INICIO)
    te = valido & (anio_obj == anio_eval)
    if familia == 'Regla_persistencia':
        prob = (g.loc[te, 'casos_t'] > g.loc[te, 'umbral_p90_t1']).astype(float).values
    else:
        cols = VARS_KNN_ALERTA if params.get('variables') == 'reducidas' else VARS_ALERTA
        prob = crear_estimador(familia, params).fit(X.loc[tr, cols], y_all[tr]).predict_proba(X.loc[te, cols])[:, 1]
    return pd.DataFrame({'tarea': tarea, 'familia': familia, 'config': etiqueta(familia, params), 'anio': anio_eval,
                         'fila': np.where(te)[0], 'y': y_all[te], 'prob': prob})

AV = pd.concat([pronosticar_alerta(f, p, t, ANIO_FIN_ENTRENAMIENTO, ANIO_VALIDACION)
                for t in OBJETIVOS_ALERTA for f, rej in TODAS_A.items() for p in rej], ignore_index=True)
sel_a = AV.groupby(['tarea', 'familia', 'config']).apply(lambda d: brier_score_loss(d.y, d.prob)).rename('brier_2024').reset_index()
sel_a = sel_a.loc[sel_a.groupby(['tarea', 'familia'])['brier_2024'].idxmin()]
AV = AV.merge(sel_a[['tarea', 'config']], on=['tarea', 'config'])
CONFIG_A = {(r.tarea, r.familia): next(p for p in TODAS_A[r.familia] if etiqueta(r.familia, p) == r.config) for r in sel_a.itertuples()}
A = pd.concat([AV] + [pronosticar_alerta(f, CONFIG_A[(t, f)], t, anio - 1, anio)
                      for anio in [ANIO_PRUEBA, ANIO_EXTRA] for (t, f) in CONFIG_A], ignore_index=True)
A['modelo'] = A['familia']
A['inicio_posible'] = (g['casos_t'] <= g['umbral_p90_t1']).values[A['fila']]

UMBRAL_DECISION = {}
for (t, mod), dd in A[A.anio == ANIO_VALIDACION].groupby(['tarea', 'modelo']):
    cand = np.linspace(0.05, 0.95, 91)
    UMBRAL_DECISION[(t, mod)] = 0.5 if mod == 'Regla_persistencia' else float(cand[np.argmax([f1_score(dd.y, dd.prob >= u) for u in cand])])
A['alerta'] = [p >= UMBRAL_DECISION[(t, m)] for p, t, m in zip(A.prob, A.tarea, A.modelo)]

def met_alerta(d):
    y, p, a = d.y.values, d.prob.values, d.alerta.values
    ini = d[d.inicio_posible]
    hay = 0 < y.mean() < 1
    return pd.Series({'n': len(d), 'tasa_real': y.mean(), 'exactitud': accuracy_score(y, a),
                      'precision': precision_score(y, a, zero_division=0), 'sensibilidad': recall_score(y, a, zero_division=0),
                      'F1': f1_score(y, a, zero_division=0), 'brier': brier_score_loss(y, p),
                      'AUC_PR': average_precision_score(y, p) if hay else np.nan, 'AUC_ROC': roc_auc_score(y, p) if hay else np.nan,
                      'inicios_reales': int(ini.y.sum()), 'sensibilidad_inicios': recall_score(ini.y, ini.alerta, zero_division=0),
                      'precision_inicios': precision_score(ini.y, ini.alerta, zero_division=0), 'F1_inicios': f1_score(ini.y, ini.alerta, zero_division=0)})

MET_A = A.groupby(['tarea', 'anio', 'modelo']).apply(met_alerta).reset_index()
MET_A['umbral_decision'] = [UMBRAL_DECISION[(t, m)] for t, m in zip(MET_A.tarea, MET_A.modelo)]
MET_A.to_csv(SALIDA / 'metricas_alertas.csv', index=False)
print(MET_A[MET_A.anio.isin([ANIO_VALIDACION, ANIO_PRUEBA])].round(3).to_string(index=False))
MEJOR_ALERTA = {t: MET_A[(MET_A.tarea == t) & (MET_A.anio == ANIO_VALIDACION) & (MET_A.modelo != 'Regla_persistencia')]
                .sort_values('brier').modelo.iloc[0] for t in OBJETIVOS_ALERTA}
cal = (A[(A.anio == ANIO_PRUEBA) & (A.modelo != 'Regla_persistencia')]
       .assign(tramo=lambda d: pd.cut(d.prob, [0, .1, .2, .3, .5, .7, 1.0], include_lowest=True))
       .groupby(['tarea', 'modelo', 'tramo'], observed=True).agg(n=('y', 'size'), prob_media=('prob', 'mean'), frecuencia_real=('y', 'mean')).reset_index())
cal.to_csv(SALIDA / 'calibracion_alertas_2025.csv', index=False)
print('Clasificador elegido con 2024:', MEJOR_ALERTA)

# %% [markdown]
# ## 9. Resumen: qué tanto acierta en 2025 sin haber visto 2025

# %%
r = MET[(MET.anio == ANIO_PRUEBA) & (MET.modelo == MEJOR)].set_index('h')
RESUMEN = pd.DataFrame({
    'MAE_casos_por_semana': r['MAE'], 'error_relativo_%': r['error_relativo_%'], 'mejora_vs_persistencia_%': 100 * r['mejora_vs_persistencia'],
    'reales_dentro_intervalo_80_%': 100 * r['cobertura_80'], 'reales_dentro_intervalo_95_%': 100 * r['cobertura_95'],
    'acierto_tendencia_%': 100 * r['acierto_tendencia'], 'error_total_nacional_%': r['error_total_nacional_%'],
    'p_valor_DM': DM[(DM.modelo == MEJOR) & (DM.anio == ANIO_PRUEBA)].set_index('h')['p_valor']}).round(2)
if OP is not None:
    ro = MET_OP[(MET_OP.anio == ANIO_PRUEBA) & (MET_OP.modelo == 'Ensamble_reentreno_mensual')].set_index('h')
    RESUMEN['modo_operativo_error_relativo_%'] = ro['error_relativo_%']
    RESUMEN['modo_operativo_mejora_vs_persistencia_%'] = 100 * ro['mejora_vs_persistencia']
    RESUMEN = RESUMEN.round(2)
RESUMEN.to_csv(SALIDA / 'resumen_acierto_regresion_2025.csv')
print(f'Regresión, {MEJOR}, 2025:'); print(RESUMEN.to_string())
RESUMEN_A = MET_A[MET_A.anio == ANIO_PRUEBA].set_index(['tarea', 'modelo'])[
    ['exactitud', 'sensibilidad', 'precision', 'F1', 'AUC_PR', 'brier', 'inicios_reales', 'sensibilidad_inicios', 'precision_inicios']].round(3)
RESUMEN_A.to_csv(SALIDA / 'resumen_acierto_alertas_2025.csv')
print('Alertas, 2025:'); print(RESUMEN_A.to_string())

# %% [markdown]
# ## 10. Modelo final y pronóstico actual por departamento
# Se reentrena con todo lo disponible (desde el año de inicio elegido hasta la última semana publicada de 2026) y se pronostica desde la última semana
# con casos. El ancho de los intervalos sale de los errores fuera de muestra de 2025 y 2026.

# %%
reloj('Modelo final')
ultima = int(g.loc[g.casos_t.notna(), 'iw'].max())
hoy = g.index[g.iw == ultima].values
salida = g.loc[hoy, ['entidad_id', 'entidad_territorial', 'tipo', 'semana_id', 'casos_t', 'umbral_p90_t1', 'camas_por_100k',
                     'nasa_temp_lag1', 'nasa_temp_lag1_fuera_rango_paper']].reset_index(drop=True)
poblacion = np.exp(g.loc[hoy, 'log_poblacion'].values)
fams = MIEMBROS if MEJOR == 'Ensamble' else [MEJOR]
for h in HORIZONTES:
    tr = VALIDO[h] & (g['anio_epi'].values >= ANIO_INICIO)
    pl_ = np.mean([Pronosticador(f, CONFIG[f], VARS).fit(tr, Y[h][tr]).predict(hoy) for f in fams], axis=0)
    rr = P[(P.modelo == MEJOR) & (P.h == h) & P.anio.isin([ANIO_PRUEBA, ANIO_EXTRA])]
    gr_hoy = grupo_nivel(hoy)
    salida[f'pronostico_t{h}'] = np.expm1(pl_).round(0)
    for nivel in NIVELES:
        q = np.array([cuantil_conformal((rr.y_log - rr.pred_log).abs().values[rr.grupo.values == k], nivel) for k in gr_hoy])
        salida[f'lo{nivel}_t{h}'] = np.expm1(np.maximum(pl_ - q, 0)).round(0)
        salida[f'hi{nivel}_t{h}'] = np.expm1(pl_ + q).round(0)
salida['incidencia_t4_por_100k'] = (salida['pronostico_t4'] / poblacion * 1e5).round(1)
salida['incidencia_t8_por_100k'] = (salida['pronostico_t8'] / poblacion * 1e5).round(1)
for tarea, (obj, k) in OBJETIVOS_ALERTA.items():
    y_all = g[obj].values
    tr = ~np.isnan(y_all) & g['umbral_p90_t1'].notna().values & (g['anio_epi'].values >= ANIO_INICIO)
    fam = MEJOR_ALERTA[tarea]
    cols = VARS_KNN_ALERTA if CONFIG_A[(tarea, fam)].get('variables') == 'reducidas' else VARS_ALERTA
    m = crear_estimador(fam, CONFIG_A[(tarea, fam)]).fit(X.loc[tr, cols], y_all[tr])
    salida[f'prob_{tarea}'] = m.predict_proba(X.loc[hoy, cols])[:, 1].round(3)
    salida[f'{tarea}_activada'] = salida[f'prob_{tarea}'] >= UMBRAL_DECISION[(tarea, fam)]
salida['control_necesario_phiKx'] = X.loc[hoy, 'phi_necesario_lag1'].values.round(2)
salida['semaforo_biologico'] = np.where(salida['nasa_temp_lag1_fuera_rango_paper'] == 1, 'fuera del rango del paper',
                                        np.where(salida['control_necesario_phiKx'] > CONTROL_REFERENCIA,
                                                 'control de referencia insuficiente', 'control de referencia suficiente'))
salida.to_csv(SALIDA / 'pronostico_actual_por_departamento.csv', index=False)
print(f'Pronóstico desde la semana {semanas[ultima]}:')
print(salida[['entidad_territorial', 'casos_t', 'pronostico_t1', 'lo80_t1', 'hi80_t1', 'pronostico_t4', 'lo80_t4', 'hi80_t4', 'pronostico_t8', 'lo80_t8', 'hi80_t8',
              'prob_alerta_4sem', 'semaforo_biologico']].sort_values('pronostico_t4', ascending=False).head(12).to_string(index=False))

# %% [markdown]
# ## 11. Gráficos

# %%
COLORES = {'Persistencia': '#7f7f7f', 'Media_4_semanas': '#bcbd22', 'Ridge': '#1f77b4', 'BinomialNegativa': '#9467bd',
           'ExtraTrees': '#2ca02c', 'LightGBM': '#ff7f0e', 'KNN': '#17becf', 'Ensamble': '#d62728'}
fecha = lambda s: pd.to_datetime(g.drop_duplicates('semana_id').set_index('semana_id').loc[s, 'fecha_inicio'].values)

t25 = MET[MET.anio == ANIO_PRUEBA]
fig, ax = plt.subplots(1, 2, figsize=(14, 4.8))
for mod, dd in t25.groupby('modelo'):
    kw = dict(color=COLORES.get(mod), lw=2.8 if mod == MEJOR else 1.2, label=mod)
    ax[0].plot(dd.h, 100 * dd.mejora_vs_persistencia, 'o-', **kw)
    ax[1].plot(dd.h, 100 * dd.cobertura_80, 'o-', **kw)
ax[0].axhline(0, color='k', lw=0.8); ax[0].set(title='Mejora frente a la persistencia, 2025', xlabel='semanas adelante', ylabel='%')
ax[1].axhline(80, color='k', lw=0.8, ls='--'); ax[1].set(title='Valores reales dentro del intervalo del 80 %, 2025', xlabel='semanas adelante', ylabel='%')
for a in ax:
    a.set_xticks(HORIZONTES)
manijas, nombres = ax[0].get_legend_handles_labels()
fig.legend(manijas, nombres, loc='lower center', ncol=7, frameon=False, fontsize=9)
fig.subplots_adjust(bottom=0.22, wspace=0.25)
fig.savefig(SALIDA / 'comparacion_modelos_2025.png', dpi=150, bbox_inches='tight')

fig, ax = plt.subplots(figsize=(12, 4))
for h, estilo in [(1, '-'), (4, '--'), (8, ':')]:
    dd = P[(P.modelo == MEJOR) & (P.h == h) & (P.anio == ANIO_PRUEBA)].groupby('semana_objetivo')[['y', 'pred']].sum()
    if h == 1:
        ax.plot(fecha(dd.index), dd.y, 'k-', lw=2, label='casos reales')
    ax.plot(fecha(dd.index), dd.pred, estilo, color='#d62728', label=f'pronóstico a {h} semana(s)')
ax.set(title=f'Total de las 37 entidades en 2025: {MEJOR} entrenado solo hasta 2024', ylabel='casos por semana')
ax.legend(frameon=False); fig.tight_layout(); fig.savefig(SALIDA / 'total_nacional_2025.png', dpi=150)

for h_graf in [4, 8]:
    fig, axs = plt.subplots(3, 2, figsize=(14, 8), sharex=True)
    for ax, (eid, nom) in zip(axs.ravel(), ENTIDADES_GRAFICO.items()):
        dd = P[(P.modelo == MEJOR) & (P.h == h_graf) & (P.entidad_id == eid) & (P.anio == ANIO_PRUEBA)].sort_values('semana_objetivo')
        x = fecha(dd.semana_objetivo)
        ax.fill_between(x, dd.lo95, dd.hi95, color='#ff7f0e', alpha=0.15, label='intervalo 95 %')
        ax.fill_between(x, dd.lo80, dd.hi80, color='#ff7f0e', alpha=0.3, label='intervalo 80 %')
        ax.plot(x, dd.pred, color='#d62728', lw=1.2, label=f'pronóstico a {h_graf} semanas')
        ax.plot(x, dd.y, 'k.', ms=4, label='casos reales')
        ax.set_title(nom, loc='left', fontsize=10)
    axs.ravel()[0].legend(ncol=2, fontsize=7, frameon=False)
    fig.tight_layout(); fig.savefig(SALIDA / f'abanicos_2025_{h_graf}sem.png', dpi=150, bbox_inches='tight')

fig, ax = plt.subplots(figsize=(5, 5))
for (t, mod), dd in cal.groupby(['tarea', 'modelo']):
    ax.plot(dd.prob_media, dd.frecuencia_real, 'o-', label=f'{mod}, {t}')
ax.plot([0, 1], [0, 1], 'k--', lw=0.8)
ax.set(xlabel='probabilidad pronosticada', ylabel='frecuencia real', title='Calibración de las alertas, 2025')
ax.legend(fontsize=7, frameon=False); fig.tight_layout(); fig.savefig(SALIDA / 'calibracion_alertas_2025.png', dpi=150)

fig, ax = plt.subplots(figsize=(7, 5))
imp_media.head(15)[::-1].plot.barh(ax=ax, color='#ff7f0e')
ax.set(title='Variables más importantes (LightGBM)', xlabel='importancia relativa media')
fig.tight_layout(); fig.savefig(SALIDA / 'importancia_variables.png', dpi=150)

P.to_parquet(SALIDA / 'predicciones_regresion.parquet', index=False)
A.to_parquet(SALIDA / 'predicciones_alertas.parquet', index=False)
reloj('Listo')
