# %% [markdown]
# # Capas biológicas, alerta a 4 y 8 semanas y tablero por departamento
#
# Este notebook completa la propuesta de dos capas a nivel nacional, por departamento y semana epidemiológica.
#
# La capa biológica tiene dos partes. La primera es el modelo de la profesora (Arias et al., 2015): con la temperatura dice
# cuántos mosquitos hembra produce un criadero típico y cuánto control biológico (copépodos) hace falta para que se extinga.
# La segunda usa curvas de laboratorio del mosquito (Mordecai et al., 2017) y la capacidad de criaderos según temperatura,
# lluvia y humedad (Caldwell et al., 2021, con su código público). Las dos se calculan con el clima NASA de 2022 a 2026.
#
# La capa epidemiológica es la del notebook 06: pronóstico de casos a 1-8 semanas y, aquí, la probabilidad de brote en las
# próximas 4 y 8 semanas con alerta verde, amarilla o roja, y una alerta de tamizaje para brotes que todavía no empiezan.
#
# Preguntas que responde:
# 1. ¿Las ecuaciones están bien implementadas? Se comparan con la solución exacta y con los valores publicados.
# 2. ¿Las capas biológicas mejoran el pronóstico o la alerta? Se decide con 2024 y se reporta 2025 sin haberlo visto.
# 3. ¿Se puede anticipar el inicio de un brote? Alerta de tamizaje con 4 y 8 semanas.
# 4. ¿Qué dice hoy cada departamento? Tabla final con casos, pronóstico, alerta, semáforo biológico y presión hospitalaria.
#
# En Colab: suba `dengue_gold_ml_historico_2007_2026.csv`. Para las columnas de pronóstico de casos del tablero, corra antes
# el notebook 06 en la misma sesión (deja `resultados/pronostico_actual_por_departamento.csv`) o suba ese archivo.
# Tarda entre 5 y 15 minutos.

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
SALIDA = Path(os.environ.get('DENGUE_SALIDA', CARPETA / 'resultados_capas'))
SALIDA.mkdir(parents=True, exist_ok=True)

ANIO_FIN_ENTRENAMIENTO = 2023
ANIO_VALIDACION = 2024
ANIO_PRUEBA = 2025
ANIO_EXTRA = 2026                    # boletines provisionales
HORIZONTES = list(range(1, 9))       # semanas adelante (1 a 8)
SEMILLA = 42
N_JOBS = 1                           # un solo hilo y LightGBM determinista: mismos números en cualquier computador
NIVELES = [80, 95]                   # niveles de los intervalos de predicción
TAMANOS_ENSAMBLE = [2, 3, 4, 5]      # cuántos modelos promediar: se elige con 2024
EVALUAR_REENTRENO_MENSUAL = False    # True: evalúa también reentrenar cada 4 semanas (con 15 años de historia tarda más de 30 minutos)
ANIOS_INICIO_CANDIDATOS = [2007, 2010, 2012, 2015, 2017, 2019, 2022]   # con cuánta historia entrenar: se elige con 2024
CONJUNTOS_EN_TIEMPO_REAL = ['A_casos', 'C_clima_paper']   # conjuntos disponibles en 2026; los otros se reportan pero no se eligen
PASO_REENTRENO = 4
GRUPOS_NIVEL = [-1, 5, 20, 80, np.inf]   # grupos de casos actuales para el ancho del intervalo (conformal por grupos)
CONTROL_REFERENCIA = 5.45            # phi*Kx de referencia del paper
TABLA_PAPER = {'T': [19.0, 23.9, 29.8], 'nu': [0.068, 0.08, 0.14], 'dq': [0.029, 0.068, 0.07]}
# Capa biológica 1: Arias et al. (2015), tabla 5.1
TABLA_5_1 = {'T': [19.0, 23.9, 29.8], 'eps': [2.15, 5.49, 8.82], 'nu': [0.068, 0.08, 0.14],
             'dq': [0.029, 0.068, 0.07], 'da': [0.036, 0.035, 0.03]}
K_ECLOSION, F_HEMBRAS = 0.9, 0.5     # fracción de huevos que eclosionan y fracción de hembras
DT_DIAS = 0.1                        # paso de integración (días)
Q_MINIMO = 1e-3                      # siembra mínima de la fase acuática: huevos que llegan o resisten la sequía

# Capa biológica 2: Mordecai et al. (2017) y Caldwell et al. (2021). (tipo, c, T0, Tm)
RASGOS = {'EFD': ('briere', 8.56e-03, 14.58, 34.61), 'pEA': ('cuadratica', -5.99e-03, 13.56, 38.29),
          'MDR': ('briere', 7.86e-05, 11.36, 39.17), 'a': ('briere', 2.02e-04, 13.35, 40.08),
          'pMI': ('briere', 4.91e-04, 12.22, 37.46), 'PDR': ('briere', 6.56e-05, 10.68, 45.90),
          'b': ('briere', 8.49e-04, 17.05, 35.83), 'lf': ('cuadratica', -1.48e-01, 9.16, 37.73)}
LLUVIA_RMIN, LLUVIA_RMAX = 1.0, 123.0    # mm acumulados en 14 días (Caldwell)
K_T_OPTIMA, K_H0, K_EA, BOLTZMANN = 29.0, 6.0, 0.05, 8.617e-05
MOSQUITOS_POR_PERSONA_MAX = 2.0          # N de Caldwell (dos mosquitos por persona)

# Prueba de aporte y alertas
ANIO_INICIO_CAPAS = 2022             # las capas biológicas existen desde 2022 (clima NASA)
ANIO_INICIO_ALERTA = 2017            # elegido con 2024 en el notebook 06
SEMANAS_ALERTA = [4, 8]
SENS_AMARILLO, PREC_ROJO = 0.95, 0.80   # reglas de los umbrales, fijadas con 2024
SENS_TAMIZAJE = 0.95                 # el tamizaje debe detectar el 95 % de los brotes nuevos de 2024
ANIOS_PERFIL_ESTACIONAL = 5          # años anteriores para el perfil de temporada
PARAMS_PRUEBA = {'objetivo': 'cambio', 'num_leaves': 15, 'n_estimators': 300, 'min_child_samples': 60}
PARAMS_ALERTA = {'num_leaves': 15, 'min_child_samples': 60}
NOMBRE_PRONOSTICO = 'pronostico_actual_por_departamento.csv'
CANDIDATAS_PRONOSTICO = [CARPETA / 'resultados' / NOMBRE_PRONOSTICO, CARPETA.parent / 'modelo_historico' / 'resultados' / NOMBRE_PRONOSTICO,
                         CARPETA / NOMBRE_PRONOSTICO, Path('/content') / NOMBRE_PRONOSTICO]
ENTIDADES_FIGURA = ['Santiago de Cali', 'Santander', 'Tolima', 'Atlántico']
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
                                 reg_lambda=1.0, random_state=SEMILLA, n_jobs=N_JOBS, verbose=-1, deterministic=True, force_col_wise=True, **p)
    if familia == 'KNN':
        return make_pipeline(SimpleImputer(strategy='median'), StandardScaler(), KNeighborsRegressor(n_jobs=N_JOBS, **p))
    if familia == 'KNN_clf':
        return make_pipeline(SimpleImputer(strategy='median'), StandardScaler(), KNeighborsClassifier(n_jobs=N_JOBS, **p))
    if familia == 'Logistica':
        return make_pipeline(SimpleImputer(strategy='median', add_indicator=True), StandardScaler(),
                             LogisticRegression(max_iter=3000, **p))
    if familia == 'LightGBM_clf':
        return lgb.LGBMClassifier(n_estimators=300, learning_rate=0.05, subsample=0.8, subsample_freq=1, colsample_bytree=0.8,
                                  reg_lambda=1.0, random_state=SEMILLA, n_jobs=N_JOBS, verbose=-1, deterministic=True, force_col_wise=True, **p)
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
# ## 4. Capa biológica 1: el modelo de la profesora (Arias et al., 2015)
#
# El modelo sigue dos grupos dentro de un criadero: la fase acuática q (larvas y pupas, como fracción de la capacidad del
# criadero) y las hembras adultas mₐ.
#
#     dq/dt  = ε k (1 − q) mₐ − (ν + δq + ϕKx) q
#     dmₐ/dt = f ν q − δa mₐ
#
# ε es la puesta de huevos, ν la maduración a adulto, δq y δa las muertes, y ϕKx el control biológico (copépodos). Los
# cuatro primeros dependen de la temperatura (tabla 5.1 del paper, a 19, 23,9 y 29,8 °C) y aquí se interpolan a la
# temperatura de cada semana. El número reproductivo del criadero es Q = ε k f ν / (δa (ν + δq)). Con control, el criadero
# se extingue si ϕKx > (ν + δq)(Q − 1); ese lado derecho es el control necesario. ϕKx = 5,45 es el valor de referencia del
# paper para Cali.
#
# Se simula día a día (paso de 0,1 días) con la temperatura NASA de cada semana y se guarda el promedio semanal de mₐ: el
# índice de hembras por criadero. La fase acuática nunca baja de 0,001 (huevos que llegan o resisten la sequía); sin ese
# mínimo, una entidad que arranca extinguida quedaría en cero aunque después haga calor.

# %%
def par_paper(temp, nombre):
    """Parámetro de la tabla 5.1 interpolado linealmente; fuera de 19-29,8 °C se usa el extremo."""
    T = TABLA_5_1['T']
    return np.interp(np.clip(temp, T[0], T[-1]), T, TABLA_5_1[nombre])

def q_paper(temp, control=0.0):
    eps, nu, dq, da = (par_paper(temp, n) for n in ('eps', 'nu', 'dq', 'da'))
    return eps * K_ECLOSION * F_HEMBRAS * nu / (da * (nu + dq + control))

def control_necesario_paper(temp):
    return (par_paper(temp, 'nu') + par_paper(temp, 'dq')) * (q_paper(temp) - 1)

def simular_paper(temp, control, dt=DT_DIAS):
    """Integra las ecuaciones con temperatura constante dentro de cada semana; devuelve mₐ medio por semana."""
    temp = np.asarray(temp, float)
    eps, nu, dq, da = (par_paper(temp, n) for n in ('eps', 'nu', 'dq', 'da'))
    Qc = q_paper(temp, control)
    q = max(Q_MINIMO, 1 - 1 / Qc[0]); m = F_HEMBRAS * nu[0] * q / da[0]   # arranca en el equilibrio de la primera semana
    pasos = int(round(7 / dt)); salida = np.full(len(temp), np.nan)
    for i in range(len(temp)):
        acumulado = 0.0
        for _ in range(pasos):
            dq_dt = eps[i] * K_ECLOSION * (1 - q) * m - (nu[i] + dq[i] + control) * q
            dm_dt = F_HEMBRAS * nu[i] * q - da[i] * m
            q, m = max(q + dt * dq_dt, Q_MINIMO), max(m + dt * dm_dt, 0.0)
            acumulado += m
        salida[i] = acumulado / pasos
    return salida

reloj('Capa biológica 1')
CLIMA = g[['entidad_id', 'entidad_territorial', 'semana_id', 'anio_epi', 'semana_epi', 'casos_t', 'incidencia_t_100k']].copy()
for v in ['temp', 'hum', 'lluvia']:
    CLIMA[f'{v}_semana'] = g.groupby('entidad_id')[f'nasa_{v}_lag1'].shift(-1).values   # clima de la propia semana t
CLIMA['lluvia_14d'] = CLIMA.lluvia_semana + CLIMA.groupby('entidad_id')['lluvia_semana'].shift(1)
filas = []
for e, d in CLIMA[CLIMA.temp_semana.notna()].groupby('entidad_id'):
    t = d.temp_semana.values
    filas.append(pd.DataFrame({'entidad_id': e, 'semana_id': d.semana_id.values,
                               'indice_hembras_sin_control': simular_paper(t, 0.0),
                               'indice_hembras_con_control_ref': simular_paper(t, CONTROL_REFERENCIA)}))
BIO = CLIMA.merge(pd.concat(filas), on=['entidad_id', 'semana_id'], how='left')
t = BIO.temp_semana
BIO['temp_fuera_rango_paper'] = ((t < TABLA_5_1['T'][0]) | (t > TABLA_5_1['T'][-1])).astype(float).where(t.notna())
BIO['Q_T'] = q_paper(t)
BIO['Q_con_control_ref'] = q_paper(t, CONTROL_REFERENCIA)
BIO['control_necesario_phiKx'] = control_necesario_paper(t)
BIO['semaforo_biologico'] = np.select([t.isna(), BIO.temp_fuera_rango_paper == 1, BIO.control_necesario_phiKx > CONTROL_REFERENCIA],
                                      ['sin temperatura', 'fuera del rango del paper', 'control de referencia insuficiente'],
                                      'control de referencia suficiente')
reloj(f'  {BIO.indice_hembras_con_control_ref.notna().sum()} semanas-entidad simuladas')

# %% [markdown]
# ## 5. Capa biológica 2: curvas de laboratorio (Mordecai, 2017) y capacidad de criaderos (Caldwell, 2021)
#
# Cada rasgo del mosquito sigue una curva de temperatura medida en laboratorio, de forma Brière, c T (T − T0) √(Tm − T),
# o cuadrática, c (T − T0)(T − Tm), y vale 0 fuera de [T0, Tm]. Los rasgos son: huevos por hembra al día (EFD),
# supervivencia de huevo a adulto (pEA), velocidad de desarrollo (MDR), picadura (a), infección del mosquito (pMI),
# desarrollo del virus (PDR), infección humana (b) y vida adulta (lf).
#
# - R0 relativo de Mordecai: √(a² b pMI e^(−μ/PDR) EFD pEA MDR / μ³), con μ = 1/lf, normalizado a 1 en su máximo. Cubre de
#   14 a 35 °C, así que incluye la montaña y la costa que la tabla del paper de la profesora deja por fuera.
# - Mosquitos por persona de Caldwell: la capacidad de criaderos K depende de la temperatura y de la lluvia acumulada en 14 días
#   R. Hay dos versiones publicadas: Brière (los criaderos crecen con la lluvia hasta 123 mm y el exceso los lava) e inversa
#   (más criaderos en sequía, por el agua almacenada en las casas). La mortalidad se ajusta con el déficit de presión de vapor.
#   La población sigue dM/dt = (EFD pEA MDR/μ) M (1 − M/K) − μ M, que crece unas 20 veces por día y llega al equilibrio en
#   menos de un día. Por eso se usa su equilibrio exacto, M* = K (1 − μ²/(EFD pEA MDR)).
#   Diferencia con el código original: allí K tiene un piso de 1000 mosquitos por ciudad; aquí todo va por persona y sin piso.

# %%
def curva(T, tipo, c, T0, Tm):
    T = np.asarray(T, float); dentro = (T > T0) & (T < Tm)
    if tipo == 'briere':
        return np.where(dentro, c * T * (T - T0) * np.sqrt(np.clip(Tm - T, 0, None)), 0.0)
    return np.where(dentro, c * (T - T0) * (T - Tm), 0.0)

rasgo = lambda nombre, T: curva(T, *RASGOS[nombre])

def mortalidad(T, svpd=None):
    lf = rasgo('lf', T); mu = np.where(lf > 0, 1 / np.where(lf > 0, lf, 1), 1.0)
    if svpd is None:
        return mu
    return mu + np.where(svpd <= 1, (1 - (0.01256 + 2.00893 * svpd)) * 0.005, (1 - (1.2248 + 0.2673 * svpd)) * 0.01)

def deficit_vapor(T, hr):
    return 0.6108 * np.exp(17.27 * T / (T + 237.3)) * (1 - hr / 100)

def r0_mordecai(T):
    mu, pdr = mortalidad(T), rasgo('PDR', T)
    num = (rasgo('a', T) ** 2 * rasgo('b', T) * rasgo('pMI', T) * np.exp(-mu / np.where(pdr > 0, pdr, np.inf))
           * rasgo('EFD', T) * rasgo('pEA', T) * rasgo('MDR', T))
    return np.sqrt(np.clip(num / mu ** 3, 0, None))

def capacidad_termica(T):
    m0 = mortalidad(K_T_OPTIMA, K_H0); nac0 = rasgo('EFD', K_T_OPTIMA) * rasgo('pEA', K_T_OPTIMA) * rasgo('MDR', K_T_OPTIMA) / m0
    return ((nac0 - m0) / nac0 * MOSQUITOS_POR_PERSONA_MAX
            * np.exp(-K_EA * (T - K_T_OPTIMA) ** 2 / (BOLTZMANN * (T + 273.0) * (K_T_OPTIMA + 273.0))))

def lluvia_briere(R):
    dentro = (R >= LLUVIA_RMIN) & (R <= LLUVIA_RMAX)
    return np.where(dentro, 7.86e-05 * R * (R - 1) * np.sqrt(np.clip(LLUVIA_RMAX - R, 0, None)) * 0.28, 0.01)

def lluvia_inversa(R):
    return 0.6 / np.maximum(R, 1.0)

def mosquitos_por_persona(T, R, hr, f_lluvia):
    mu = mortalidad(T, deficit_vapor(T, hr)); nac = rasgo('EFD', T) * rasgo('pEA', T) * rasgo('MDR', T)
    return np.clip(capacidad_termica(T) * f_lluvia(R) * (1 - mu ** 2 / np.where(nac > 0, nac, np.inf)), 0, None)

TT = np.arange(10, 40, 0.01); R0_MAXIMO = r0_mordecai(TT).max()
T_, R_, H_ = BIO.temp_semana.values, BIO.lluvia_14d.values, BIO.hum_semana.values
BIO['r0_relativo_mordecai'] = r0_mordecai(T_) / R0_MAXIMO
BIO['mosquitos_por_persona_lluvia_briere'] = mosquitos_por_persona(T_, R_, H_, lluvia_briere)
BIO['mosquitos_por_persona_lluvia_inversa'] = mosquitos_por_persona(T_, R_, H_, lluvia_inversa)
for c in ['r0_relativo_mordecai', 'mosquitos_por_persona_lluvia_briere', 'mosquitos_por_persona_lluvia_inversa']:
    BIO.loc[np.isnan(T_) | np.isnan(R_), c] = np.nan
COLS_BIO = ['indice_hembras_con_control_ref', 'Q_con_control_ref', 'r0_relativo_mordecai',
            'mosquitos_por_persona_lluvia_briere', 'mosquitos_por_persona_lluvia_inversa']
BIO.to_csv(SALIDA / 'capas_biologicas_por_entidad_semana.csv', index=False)
print(BIO[['temp_semana', 'lluvia_14d', 'hum_semana'] + COLS_BIO].describe().round(3).T[['count', 'mean', 'min', 'max']])

fig, ax = plt.subplots(1, 2, figsize=(11, 3.6))
tt = np.linspace(14, 36, 400)
ax[0].plot(tt, r0_mordecai(tt) / R0_MAXIMO, label='R0 relativo (Mordecai)')
ax[0].plot(tt, q_paper(tt, CONTROL_REFERENCIA) / q_paper(TABLA_5_1['T'][-1], CONTROL_REFERENCIA), label='Q con control (paper), relativo')
ax[0].axvspan(TABLA_5_1['T'][0], TABLA_5_1['T'][-1], color='0.9', zorder=0, label='rango de la tabla 5.1')
ax[0].set_xlabel('temperatura media (°C)'); ax[0].set_title('Respuesta a la temperatura', loc='left', fontsize=10); ax[0].legend(fontsize=8)
rr = np.linspace(0, 200, 400)
ax[1].plot(rr, lluvia_briere(rr) / lluvia_briere(rr).max(), label='Brière')
ax[1].plot(rr, lluvia_inversa(rr) / lluvia_inversa(rr).max(), label='inversa')
ax[1].set_xlabel('lluvia acumulada 14 días (mm)'); ax[1].set_title('Efecto de la lluvia en los criaderos (Caldwell)', loc='left', fontsize=10); ax[1].legend(fontsize=8)
fig.tight_layout(); fig.savefig(SALIDA / 'curvas_temperatura_lluvia.png', dpi=130); plt.show()

# %% [markdown]
# ## 6. Verificación de las ecuaciones
# Cada línea compara lo implementado con un valor conocido: la tabla del paper, la solución exacta del equilibrio, un paso
# de integración diez veces más fino y los valores publicados por Mordecai. Si alguna falla, el notebook se detiene.

# %%
def comprobar(condicion, mensaje):
    print(('OK    ' if condicion else 'FALLA ') + mensaje)
    assert condicion, mensaje

for i, temp in enumerate(TABLA_5_1['T']):
    comprobar(all(abs(par_paper(temp, n) - TABLA_5_1[n][i]) < 1e-12 for n in ('eps', 'nu', 'dq', 'da')),
              f'la interpolación reproduce la tabla 5.1 a {temp} °C')
comprobar(abs(control_necesario_paper(23.9) - CONTROL_REFERENCIA) < 0.1,
          f'a 23,9 °C (Cali) el control necesario es {control_necesario_paper(23.9):.2f}, cercano al ϕKx = 5,45 del paper')
for temp in [20.0, 23.9, 28.0]:
    for control in [0.0, CONTROL_REFERENCIA]:
        Qc = float(q_paper(temp, control)); sim = simular_paper(np.full(200, temp), control)[-1]
        if Qc > 1:
            exacto = F_HEMBRAS * par_paper(temp, 'nu') * (1 - 1 / Qc) / par_paper(temp, 'da')
            comprobar(abs(sim - exacto) / exacto < 0.01, f'T={temp}, control={control}: simulación {sim:.4f} = equilibrio exacto {exacto:.4f}')
        else:
            comprobar(sim < 0.01, f'T={temp}, control={control}: Q={Qc:.2f} < 1 y el criadero se extingue ({sim:.5f})')
dif = []
for e in ['68', '73', '08', '76001']:
    t = BIO.loc[(BIO.entidad_id == e) & BIO.temp_semana.notna()].sort_values('semana_id').temp_semana.values
    a1, a2 = simular_paper(t, CONTROL_REFERENCIA), simular_paper(t, CONTROL_REFERENCIA, dt=0.01)
    dif.append(np.max(np.abs(a1 - a2)) / a2.max())
comprobar(max(dif) < 0.05, f'paso de 0,1 contra 0,01 días: diferencia máxima {max(dif):.2%}')
t2 = t.copy(); t2[100:] += 5
comprobar(np.allclose(simular_paper(t, 0.0)[:100], simular_paper(t2, 0.0)[:100]), 'el índice de una semana solo usa temperaturas pasadas')
s = BIO[BIO.temp_fuera_rango_paper == 0]
comprobar(((s.control_necesario_phiKx > CONTROL_REFERENCIA) == (s.Q_con_control_ref > 1)).all(),
          'semáforo: control insuficiente equivale a Q con control mayor que 1')
r = r0_mordecai(TT); positivo = TT[r > 0]
comprobar(abs(TT[r.argmax()] - 29.1) < 0.5, f'R0 de Mordecai máximo a {TT[r.argmax()]:.1f} °C (publicado: 29,1 °C)')
comprobar(abs(positivo.max() - 34.6) < 0.6 and abs(positivo.min() - 17.8) < 1.0,
          f'R0 de Mordecai positivo entre {positivo.min():.1f} y {positivo.max():.1f} °C (publicado: 17,8 y 34,6, medianas posteriores)')
temp = 26.0; mu = mortalidad(temp, deficit_vapor(temp, 80.0)); nac = rasgo('EFD', temp) * rasgo('pEA', temp) * rasgo('MDR', temp)
K = capacidad_termica(temp) * lluvia_briere(60.0); M = K / 1e3
for _ in range(20000):                          # integración directa de la ecuación de Caldwell, paso de 0,001 días
    M += 0.001 * ((nac / mu) * M * max(1 - M / K, 0) - mu * M)
eq = float(mosquitos_por_persona(temp, 60.0, 80.0, lluvia_briere))
comprobar(abs(M - eq) / eq < 0.01, f'Caldwell: la ecuación integrada llega a {M:.4f}, igual al equilibrio usado {eq:.4f}')

# %% [markdown]
# ## 7. ¿Las capas biológicas mejoran el pronóstico o la alerta?
# Se agregan los índices como variables con rezago (semana anterior y promedios de las semanas 1-4, 5-8 y 9-12 anteriores),
# así que solo usan información disponible en el momento del pronóstico. Primero se mira la correlación de cada índice con la
# incidencia futura dentro de cada entidad. Luego se entrena el mismo LightGBM con y sin capas, desde 2022 (cuando existe el
# clima), y se compara la mejora frente a la persistencia. La elección se hace con 2024; 2025 se mira al final.

# %%
reloj('Prueba de aporte de las capas')
GB = g[['entidad_id', 'semana_id']].merge(BIO[['entidad_id', 'semana_id'] + COLS_BIO], how='left', on=['entidad_id', 'semana_id'])
def con_rezagos(col):
    s = GB.groupby(g['entidad_id'])[col]
    X[col + '_lag1'] = s.shift(1).values
    for nombre, desde in [('1a4', 1), ('5a8', 5), ('9a12', 9)]:
        X[f'{col}_media_{nombre}'] = s.transform(lambda x: x.shift(desde).rolling(4).mean()).values
    return [col + '_lag1'] + [f'{col}_media_{n}' for n in ('1a4', '5a8', '9a12')]
VARS_PAPER = con_rezagos('indice_hembras_con_control_ref') + con_rezagos('Q_con_control_ref')
VARS_CALDWELL = sum([con_rezagos(c) for c in COLS_BIO[2:]], [])

corr = []
d = pd.DataFrame({'entidad_id': g.entidad_id.values, 'inc': g.incidencia_t_100k.values})
for etiqueta_v, col in [('temperatura sola', None), ('paper profesora', 'indice_hembras_con_control_ref_lag1'),
                        ('R0 Mordecai', 'r0_relativo_mordecai_lag1'), ('Caldwell lluvia Brière', 'mosquitos_por_persona_lluvia_briere_lag1'),
                        ('Caldwell lluvia inversa', 'mosquitos_por_persona_lluvia_inversa_lag1')]:
    d['v'] = g.nasa_temp_lag1.values if col is None else X[col].values
    fila = {'indice': etiqueta_v}
    for k in [0, 4, 8]:
        z = d.assign(f=d.groupby('entidad_id')['inc'].shift(-k)).dropna()
        fila[f'{k}_semanas_despues'] = z.groupby('entidad_id').apply(lambda w: w[['v', 'f']].corr().iloc[0, 1]).median()
    corr.append(fila)
CORR = pd.DataFrame(corr).round(2); CORR.to_csv(SALIDA / 'correlacion_indices_incidencia_futura.csv', index=False)
print('Correlación mediana (dentro de cada entidad) entre cada índice y la incidencia futura:'); print(CORR.to_string(index=False))

CONJ = {'A casos': CONJUNTOS['A_casos'], 'A + clima NASA': CONJUNTOS['A_casos'] + NASA,
        'A + paper profesora': CONJUNTOS['A_casos'] + VARS_PAPER, 'A + Mordecai/Caldwell': CONJUNTOS['A_casos'] + VARS_CALDWELL,
        'A + clima + ambas capas': CONJUNTOS['A_casos'] + NASA + VARS_PAPER + VARS_CALDWELL}
res = []
for nombre, cols in CONJ.items():
    for anio in [ANIO_VALIDACION, ANIO_PRUEBA]:
        e, ep = [], []
        for h in HORIZONTES:
            tr, te = filas_entrenamiento(h, anio - 1, ANIO_INICIO_CAPAS), filas_evaluacion(h, anio)
            p = Pronosticador('LightGBM', PARAMS_PRUEBA, cols).fit(tr, Y[h][tr]).predict(te)
            e.append(np.abs(np.expm1(Y[h][te]) - np.expm1(p)).mean()); ep.append(np.abs(np.expm1(Y[h][te]) - g.casos_t.values[te]).mean())
        res.append({'variables': nombre, 'anio': anio, 'mejora_1a4_semanas_%': 100 * (1 - np.mean(e[:4]) / np.mean(ep[:4])),
                    'mejora_5a8_semanas_%': 100 * (1 - np.mean(e[4:]) / np.mean(ep[4:]))})
APORTE = pd.DataFrame(res); APORTE.to_csv(SALIDA / 'aporte_capas_pronostico.csv', index=False)
print('\nMejora frente a la persistencia (%), LightGBM entrenado desde 2022:')
print(APORTE.pivot_table(index='variables', columns='anio', values=['mejora_1a4_semanas_%', 'mejora_5a8_semanas_%']).round(1).to_string())
elegido = {c: APORTE[APORTE.anio == ANIO_VALIDACION].sort_values(c, ascending=False).variables.iloc[0]
           for c in ['mejora_1a4_semanas_%', 'mejora_5a8_semanas_%']}
print('Elegido con 2024:', elegido)

# %% [markdown]
# ## 8. Alerta de brote a 4 y 8 semanas
# Brote: al menos una semana, dentro de las próximas K, con casos por encima del percentil 90 del último año de esa entidad.
# Se entrena desde 2017 (lo que eligió el notebook 06) y se prueba si las capas ayudan; las entidades sin clima antes de 2022
# quedan con esas variables vacías, que LightGBM maneja. Los umbrales se fijan con 2024: amarillo para detectar el 95 % de los
# brotes y rojo para que al menos el 80 % de los avisos sean correctos. Con eso congelado se evalúa 2025.

# %%
reloj('Alertas a 4 y 8 semanas')
VARS_ALERTA_BASE = CONJUNTOS['A_casos'] + ['ratio_umbral_t', 'ratio_umbral_m4', 'ratio_umbral_4sem', 'l_umbral_t1', 'l_umbral_4sem']
CONJ_ALERTA = {'A casos': VARS_ALERTA_BASE, 'A + paper profesora': VARS_ALERTA_BASE + VARS_PAPER,
               'A + Mordecai/Caldwell': VARS_ALERTA_BASE + VARS_CALDWELL, 'A + ambas capas': VARS_ALERTA_BASE + VARS_PAPER + VARS_CALDWELL}
casos_ent, umbral = g.groupby('entidad_id')['casos_t'], g['umbral_p90_t1']
ultima = int(g.loc[g.casos_t.notna(), 'iw'].max()); hoy = g.index[g.iw == ultima].values
ETIQ, comp_alerta, eval_alerta, prob_hoy = {}, [], [], {}
for K in SEMANAS_ALERTA:
    futuro = pd.concat([casos_ent.shift(-k) for k in range(1, K + 1)], axis=1)
    completo = futuro.notna().all(axis=1) & umbral.notna()
    y = np.where(completo, futuro.gt(umbral, axis=0).any(axis=1).astype(float), np.nan)
    anio_obj = semanas[np.minimum(IW + K, len(semanas) - 1)] // 100
    valido = ~np.isnan(y) & g.casos_t.notna().values & (g.anio_epi.values >= ANIO_INICIO_ALERTA)
    def entrenar(cols, hasta_iw):
        tr = valido & (IW + K <= hasta_iw)      # la ventana del objetivo termina antes del periodo evaluado
        return crear_estimador('LightGBM_clf', PARAMS_ALERTA).fit(X.loc[tr, cols], y[tr])
    for nombre, cols in CONJ_ALERTA.items():
        for anio in [ANIO_VALIDACION, ANIO_PRUEBA]:
            te = valido & (anio_obj == anio); p = entrenar(cols, FIN_ANIO[anio - 1]).predict_proba(X.loc[te, cols])[:, 1]
            comp_alerta.append({'semanas': K, 'variables': nombre, 'anio': anio, 'AUC': roc_auc_score(y[te], p),
                                'precision_media': average_precision_score(y[te], p)})
    C = pd.DataFrame(comp_alerta); C = C[(C.semanas == K) & (C.anio == ANIO_VALIDACION)]
    mejor = C.sort_values('precision_media', ascending=False).variables.iloc[0]
    cols = CONJ_ALERTA[mejor]
    te24 = valido & (anio_obj == ANIO_VALIDACION); p24 = entrenar(cols, FIN_ANIO[ANIO_VALIDACION - 1]).predict_proba(X.loc[te24, cols])[:, 1]
    candidatos = np.round(np.arange(0.05, 0.96, 0.01), 2)
    amarillo = max(u for u in candidatos if recall_score(y[te24], p24 >= u) >= SENS_AMARILLO)
    rojo = min(u for u in candidatos if precision_score(y[te24], p24 >= u, zero_division=0) >= PREC_ROJO)
    te25 = valido & (anio_obj == ANIO_PRUEBA); p25 = entrenar(cols, FIN_ANIO[ANIO_PRUEBA - 1]).predict_proba(X.loc[te25, cols])[:, 1]
    y25 = y[te25]; debajo = (g.casos_t <= umbral).values[te25]
    for nivel, u in [('amarillo', amarillo), ('rojo', rojo)]:
        a = p25 >= u
        eval_alerta.append({'semanas': K, 'variables_elegidas_2024': mejor, 'nivel': nivel, 'umbral_probabilidad': u,
                            'brotes_detectados_%': 100 * recall_score(y25, a), 'inicios_de_brote_detectados_%': 100 * recall_score(y25[debajo], a[debajo]),
                            'avisos_correctos_%': 100 * precision_score(y25, a), 'falsas_alarmas_%': 100 * a[y25 == 0].mean()})
    ETIQ[K] = (y, anio_obj, valido, cols, amarillo, rojo, entrenar)
    modelo_final = entrenar(cols, ultima)
    prob_hoy[K] = (modelo_final.predict_proba(X.loc[hoy, cols])[:, 1], amarillo, rojo)
COMP_ALERTA = pd.DataFrame(comp_alerta); COMP_ALERTA.to_csv(SALIDA / 'aporte_capas_alerta.csv', index=False)
print(COMP_ALERTA.pivot_table(index=['semanas', 'variables'], columns='anio', values=['AUC', 'precision_media']).round(3).to_string())
EVAL_ALERTA = pd.DataFrame(eval_alerta).round(1); EVAL_ALERTA.to_csv(SALIDA / 'evaluacion_alertas_4_8_semanas_2025.csv', index=False)
print('\nDesempeño en 2025 con umbrales fijados en 2024:'); print(EVAL_ALERTA.to_string(index=False))

# %% [markdown]
# Comprobación con 2026 (boletines provisionales): el mismo modelo, reentrenado hasta 2025 y con los umbrales de 2024, en las
# semanas de 2026 cuyo resultado ya se conoce. Sirve para saber si las alertas de hoy merecen confianza.

# %%
chequeo = []
for K, (y, anio_obj, valido, cols, amarillo, rojo, entrenar) in ETIQ.items():
    te = valido & (anio_obj == ANIO_EXTRA); p = entrenar(cols, FIN_ANIO[ANIO_PRUEBA]).predict_proba(X.loc[te, cols])[:, 1]; yy = y[te]
    for nivel, u in [('amarillo', amarillo), ('rojo', rojo)]:
        a = p >= u
        chequeo.append({'semanas': K, 'nivel': nivel, 'semanas_evaluadas': int(te.sum()), 'tasa_de_brote_%': 100 * yy.mean(),
                        'brotes_detectados_%': 100 * recall_score(yy, a), 'avisos_correctos_%': 100 * precision_score(yy, a),
                        'falsas_alarmas_%': 100 * a[yy == 0].mean()})
CHEQUEO_2026 = pd.DataFrame(chequeo).round(1); CHEQUEO_2026.to_csv(SALIDA / 'comprobacion_alertas_2026.csv', index=False)
print(CHEQUEO_2026.to_string(index=False))

# %% [markdown]
# ## 8b. Alerta de tamizaje: brotes nuevos
# La alerta anterior acierta mucho porque buena parte de los brotes ya están en curso. Lo difícil, y lo útil, es avisar antes
# de que empiece un brote en una entidad que hoy está tranquila (casos por debajo de su umbral). Para eso se agregan variables
# que un epidemiólogo miraría, todas calculadas solo con el pasado:
# - perfil de temporada: incidencia de la misma semana, y de 2, 4, 6 y 8 semanas después, en los 5 años anteriores;
# - velocidad de crecimiento de los casos en 1, 2 y 4 semanas;
# - crecimiento de las 3 entidades vecinas y del total nacional, y fracción de entidades del país que ya están en brote.
#
# El umbral se fija con 2024 para detectar el 95 % de los brotes nuevos de ese año, como en un tamizaje médico: se acepta
# más falsas alarmas a cambio de que casi ningún brote pase sin aviso, y cada aviso se confirma con una revisión de criaderos.

# %%
reloj('Alerta de tamizaje')
def variables_tamizaje(d):
    """Variables nuevas; todas usan semanas anteriores o la semana actual de otras entidades."""
    Z = pd.DataFrame(index=d.index); ent_id = d['entidad_id']
    linc = np.log1p(d['incidencia_t_100k'])
    for k in [0, 2, 4, 6, 8]:
        anteriores = [linc.groupby(ent_id).shift(52 * j - k) for j in range(1, ANIOS_PERFIL_ESTACIONAL + 1)]
        Z[f'est_{k}'] = pd.concat(anteriores, axis=1).mean(axis=1)
        Z[f'est_{k}_vs_hoy'] = Z[f'est_{k}'] - linc
    Z['est_sube_4'], Z['est_sube_8'] = Z.est_4 - Z.est_0, Z.est_8 - Z.est_0
    lc, lm4 = np.log1p(d['casos_t']), np.log1p(d['casos_media_4'])
    Z['crec_1'], Z['crec_2'] = lc - lc.groupby(ent_id).shift(1), lc - lc.groupby(ent_id).shift(2)
    Z['crec_4'] = lm4 - lm4.groupby(ent_id).shift(4)
    vec = np.log1p(d['incidencia_3_entidades_cercanas_lag1'])
    Z['vec_crec_4'] = vec - vec.groupby(ent_id).shift(4)
    lnac = np.log1p(d.groupby('iw')['casos_t'].transform('sum'))
    Z['nac_l'], Z['nac_crec_4'] = lnac, lnac - lnac.groupby(ent_id).shift(4)
    sobre = (d['casos_t'] > d['umbral_p90_t1']).astype(float)
    Z['frac_entidades_sobre_umbral'] = sobre.groupby(d['iw']).transform('mean')
    Z['casos_sobre_umbral'] = sobre
    return Z

assert (g.groupby('entidad_id').iw.diff().dropna() == 1).all(), 'cada entidad debe tener semanas consecutivas'
VT = variables_tamizaje(g)
corte = FIN_ANIO[2020]; VT_corto = variables_tamizaje(g[g.iw <= corte])   # sin fuga: recalcular sin el futuro da lo mismo
comprobar(np.allclose(VT_corto.values, VT.loc[VT_corto.index].values, equal_nan=True),
          'las variables de tamizaje no cambian si se borran las semanas posteriores')
for c in VT:
    X[c] = VT[c].values
VARS_TAMIZAJE = list(VT.columns)
tranquila = (g.casos_t <= umbral).values
eval_tam, prob_tam = [], {}
for K in SEMANAS_ALERTA:
    y, anio_obj, valido, _, _, _, _ = ETIQ[K]
    def probar(cols, hasta_iw, filas):
        tr = valido & (IW + K <= hasta_iw)
        return crear_estimador('LightGBM_clf', PARAMS_ALERTA).fit(X.loc[tr, cols], y[tr]).predict_proba(X.loc[filas, cols])[:, 1]
    for nombre, cols in [('sin variables nuevas', VARS_ALERTA_BASE), ('con variables nuevas', VARS_ALERTA_BASE + VARS_TAMIZAJE)]:
        p = {a: probar(cols, FIN_ANIO[a - 1], valido & (anio_obj == a) & tranquila) for a in [ANIO_VALIDACION, ANIO_PRUEBA, ANIO_EXTRA]}
        yt = {a: y[valido & (anio_obj == a) & tranquila] for a in p}
        candidatos = np.round(np.arange(0.005, 0.96, 0.005), 3)
        u = max(c for c in candidatos if recall_score(yt[ANIO_VALIDACION], p[ANIO_VALIDACION] >= c) >= SENS_TAMIZAJE)
        for a in p:
            aviso = p[a] >= u
            eval_tam.append({'semanas': K, 'variables': nombre, 'anio': a, 'umbral_probabilidad': u, 'AUC': roc_auc_score(yt[a], p[a]),
                             'brotes_nuevos': int(yt[a].sum()), 'brotes_nuevos_detectados_%': 100 * recall_score(yt[a], aviso),
                             'avisos_correctos_%': 100 * precision_score(yt[a], aviso, zero_division=0),
                             'falsas_alarmas_%': 100 * aviso[yt[a] == 0].mean()})
        if nombre == 'con variables nuevas':
            prob_tam[K] = (probar(cols, ultima, hoy), u)
EVAL_TAM = pd.DataFrame(eval_tam).round(3); EVAL_TAM.to_csv(SALIDA / 'evaluacion_tamizaje_brotes_nuevos.csv', index=False)
print('Regla simple "poner alerta si ya está alto": detecta 0 % de los brotes nuevos por definición.')
print(EVAL_TAM.to_string(index=False))

# %% [markdown]
# ## 9. Tablero actual por departamento
# Una fila por entidad con la última semana con casos: pronóstico de casos (notebook 06), alerta a 4 y 8 semanas, las dos
# capas biológicas de la última semana con clima y la presión hospitalaria. La presión hospitalaria usa la proporción de
# casos hospitalizados en 2023-2025 aplicada al pronóstico; son ingresos por semana por cada 100 camas habilitadas (REPS), no
# ocupación.

# %%
TAB = g.loc[hoy, ['entidad_id', 'entidad_territorial', 'semana_id', 'casos_t', 'umbral_p90_t1']].reset_index(drop=True)
for K, (p, amarillo, rojo) in prob_hoy.items():
    TAB[f'prob_brote_{K}sem'] = p.round(3)
    TAB[f'alerta_{K}sem'] = np.where(p >= rojo, 'rojo', np.where(p >= amarillo, 'amarillo', 'verde'))
ya_en_brote = (TAB.casos_t > TAB.umbral_p90_t1).values
for K, (p, u) in prob_tam.items():
    TAB[f'prob_brote_nuevo_{K}sem'] = p.round(3)
    TAB[f'tamizaje_{K}sem'] = np.select([TAB.casos_t.isna(), ya_en_brote, p >= u],
                                        ['sin reporte esta semana', 'ya en brote', 'aviso: revisar criaderos'], 'sin aviso')
RUTA_PRONOSTICO = next((r for r in CANDIDATAS_PRONOSTICO if r.exists()), None)
if RUTA_PRONOSTICO is not None:
    P = pd.read_csv(RUTA_PRONOSTICO, dtype={'entidad_id': str})
    assert (P.semana_id == TAB.semana_id.iloc[0]).all(), 'el pronóstico del notebook 06 es de otra semana: vuelva a correrlo'
    TAB = TAB.merge(P[['entidad_id'] + [f'{a}_t{h}' for h in [1, 4, 8] for a in ['pronostico', 'lo80', 'hi80']]], on='entidad_id', how='left')
    hosp = g[g.anio_epi.between(2023, 2025)].groupby('entidad_id')[['hospitalizados', 'casos_t']].sum()
    TAB['prop_hospitalizados_2023_2025'] = TAB.entidad_id.map(hosp.hospitalizados / hosp.casos_t).round(3)
    camas = (g.camas_por_100k * np.exp(g.log_poblacion) / 1e5).groupby(g.entidad_id).median()
    for h in [4, 8]:
        TAB[f'ingresos_hospital_semana_t{h}'] = (TAB[f'pronostico_t{h}'] * TAB.prop_hospitalizados_2023_2025).round(0)
        TAB[f'ingresos_por_100_camas_t{h}'] = (100 * TAB[f'ingresos_hospital_semana_t{h}'] / TAB.entidad_id.map(camas)).round(1)
else:
    print('No se encontró el pronóstico del notebook 06: el tablero sale sin columnas de casos pronosticados.')
ULT = BIO[BIO.temp_semana.notna()].sort_values('semana_id').groupby('entidad_id').tail(1)
TAB = TAB.merge(ULT[['entidad_id', 'semana_id', 'temp_semana', 'lluvia_14d', 'Q_con_control_ref', 'indice_hembras_con_control_ref',
                     'control_necesario_phiKx', 'semaforo_biologico', 'r0_relativo_mordecai', 'mosquitos_por_persona_lluvia_briere']]
                .rename(columns={'semana_id': 'semana_clima'}), on='entidad_id', how='left')
orden = {'rojo': 0, 'amarillo': 1, 'verde': 2}
TAB = TAB.sort_values(['alerta_8sem', 'prob_brote_8sem'], key=lambda c: c.map(orden) if c.name == 'alerta_8sem' else -c).reset_index(drop=True)
TAB.to_csv(SALIDA / 'tablero_departamental_actual.csv', index=False)
cols_ver = ['entidad_territorial', 'casos_t', 'pronostico_t4', 'pronostico_t8', 'alerta_4sem', 'alerta_8sem', 'tamizaje_8sem',
            'semaforo_biologico', 'ingresos_por_100_camas_t4']
print(f'Semana de los casos: {TAB.semana_id.iloc[0]}; semana del clima: {int(TAB.semana_clima.max())}')
print(TAB[[c for c in cols_ver if c in TAB]].to_string(index=False))

# %%
fig, ax = plt.subplots(len(ENTIDADES_FIGURA), 1, figsize=(10, 2.3 * len(ENTIDADES_FIGURA)), sharex=True); gemelos = []
for a, nombre in zip(ax, ENTIDADES_FIGURA):
    d = BIO[(BIO.entidad_territorial == nombre) & BIO.temp_semana.notna() & (BIO.anio_epi <= ANIO_PRUEBA)].sort_values('semana_id').reset_index(drop=True)
    a.plot(d.index, d.incidencia_t_100k, color='#b2182b', lw=1.2, label='incidencia por 100 mil habitantes')
    a2 = a.twinx(); gemelos.append(a2)
    a2.plot(d.index, d.indice_hembras_con_control_ref, color='#2166ac', lw=1.2, label='hembras por criadero (paper, con control)')
    a2.plot(d.index, d.r0_relativo_mordecai * d.indice_hembras_con_control_ref.max(), color='#4d9221', lw=1, ls='--',
            label='R0 de Mordecai (reescalado)')
    a.set_title(nombre, loc='left', fontsize=10); a.set_ylabel('casos/100k', fontsize=8)
    anios = d.anio_epi.tolist(); a.set_xticks([i for i in range(len(anios)) if i == 0 or anios[i] != anios[i - 1]]); a.set_xticklabels(sorted(set(anios)))
h1, l1 = ax[0].get_legend_handles_labels(); h2, l2 = gemelos[0].get_legend_handles_labels()
fig.legend(h1 + h2, l1 + l2, loc='lower center', ncol=3, fontsize=8, frameon=False); fig.tight_layout(rect=(0, 0.05, 1, 1))
fig.savefig(SALIDA / 'indices_vs_incidencia.png', dpi=130); plt.show()

# %% [markdown]
# ## 10. Resumen
# Los números de esta sección se leen de las tablas anteriores; no se escriben a mano.

# %%
print('1. Las ecuaciones pasaron todas las verificaciones de la sección 6.')
print('2. Correlación con la incidencia 4 semanas después: ' +
      ', '.join(f"{r.indice} {r['4_semanas_despues']:.2f}" for _, r in CORR.iterrows()))
a = APORTE.set_index(['variables', 'anio'])
print(f"3. Pronóstico (mejora frente a persistencia, 1-4 semanas): elegido con 2024 '{elegido['mejora_1a4_semanas_%']}'. "
      f"En 2025, sin capas {a.loc[('A casos', ANIO_PRUEBA), 'mejora_1a4_semanas_%']:.1f} %, "
      f"con paper {a.loc[('A + paper profesora', ANIO_PRUEBA), 'mejora_1a4_semanas_%']:.1f} %, "
      f"con Mordecai/Caldwell {a.loc[('A + Mordecai/Caldwell', ANIO_PRUEBA), 'mejora_1a4_semanas_%']:.1f} %.")
for K in SEMANAS_ALERTA:
    e = EVAL_ALERTA[EVAL_ALERTA.semanas == K].set_index('nivel')
    print(f"4. Alerta a {K} semanas (variables elegidas con 2024: {e.variables_elegidas_2024.iloc[0]}): amarilla detecta "
          f"{e.loc['amarillo', 'brotes_detectados_%']:.0f} % de los brotes de 2025; la roja acierta {e.loc['rojo', 'avisos_correctos_%']:.0f} % "
          f"de sus avisos con {e.loc['rojo', 'falsas_alarmas_%']:.1f} % de falsas alarmas.")
for K in SEMANAS_ALERTA:
    c = CHEQUEO_2026[(CHEQUEO_2026.semanas == K) & (CHEQUEO_2026.nivel == 'rojo')].iloc[0]
    print(f"   En 2026 la alerta roja a {K} semanas acertó {c['avisos_correctos_%']:.0f} % de sus avisos (brotes en {c['tasa_de_brote_%']:.0f} % de las semanas).")
for K in SEMANAS_ALERTA:
    t = EVAL_TAM[(EVAL_TAM.semanas == K) & (EVAL_TAM.variables == 'con variables nuevas')].set_index('anio')
    print(f"   Tamizaje a {K} semanas: detecta {t.loc[ANIO_PRUEBA, 'brotes_nuevos_detectados_%']:.0f} % de los brotes nuevos de 2025 "
          f"({t.loc[ANIO_EXTRA, 'brotes_nuevos_detectados_%']:.0f} % en 2026), con {t.loc[ANIO_PRUEBA, 'falsas_alarmas_%']:.0f} % de falsas alarmas "
          f"({t.loc[ANIO_EXTRA, 'falsas_alarmas_%']:.0f} % en 2026); {t.loc[ANIO_PRUEBA, 'avisos_correctos_%']:.0f} % de los avisos terminan en brote.")
print(f"5. Hoy: {(TAB.alerta_8sem == 'rojo').sum()} entidades en rojo a 8 semanas; {(TAB.tamizaje_8sem == 'aviso: revisar criaderos').sum()} entidades tranquilas con aviso de tamizaje; control de referencia insuficiente en "
      f"{(TAB.semaforo_biologico == 'control de referencia insuficiente').sum()}.")
reloj('Fin')
