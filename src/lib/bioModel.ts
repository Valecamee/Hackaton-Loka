/**
 * Modelo matemático-biológico exacto del criadero de Aedes aegypti:
 *   1. Arias et al. (2015), IJPAM 105(4), Tabla 5.1:
 *        dq/dt  = ε·k·(1 − q)·mₐ − (ν + δ_q + φKx)·q
 *        dmₐ/dt = f·ν·q − δ_a·mₐ
 *   2. Mordecai et al. (2017), PLoS NTD: curvas térmicas Brière/cuadráticas (14–35 °C).
 *   3. Caldwell et al. (2021), Nature Communications: capacidad de criaderos con lluvia y VPD.
 */

export const CONTROL_REFERENCIA = 5.45;
export const K_ECLOSION = 0.9;
export const F_HEMBRAS = 0.5;
export const Q_MINIMO = 1e-3;

export const TABLA_5_1 = {
  T: [19.0, 23.9, 29.8] as const,
  eps: [2.15, 5.49, 8.82] as const,
  nu: [0.068, 0.08, 0.14] as const,
  dq: [0.029, 0.068, 0.07] as const,
  da: [0.036, 0.035, 0.03] as const,
};

type NombreParam = "eps" | "nu" | "dq" | "da";

function interpLineal(x: number, xs: readonly number[], ys: readonly number[]): number {
  if (x <= xs[0]) return ys[0];
  if (x >= xs[xs.length - 1]) return ys[ys.length - 1];
  for (let i = 0; i < xs.length - 1; i++) {
    if (x >= xs[i] && x <= xs[i + 1]) {
      const t = (x - xs[i]) / (xs[i + 1] - xs[i]);
      return ys[i] + t * (ys[i + 1] - ys[i]);
    }
  }
  return ys[ys.length - 1];
}

export function parPaper(temp: number, nombre: NombreParam): number {
  return interpLineal(temp, TABLA_5_1.T, TABLA_5_1[nombre]);
}

export function estaEnRangoPaper(temp: number): boolean {
  return temp >= TABLA_5_1.T[0] && temp <= TABLA_5_1.T[2];
}

export function parametrosArias(temp: number) {
  const eps = parPaper(temp, "eps");
  const nu = parPaper(temp, "nu");
  const dq = parPaper(temp, "dq");
  const da = parPaper(temp, "da");
  return { eps, nu, dq, da };
}

/** Número reproductivo básico del criadero Q(T, φKx). */
export function qPaper(temp: number, control = 0): number {
  const { eps, nu, dq, da } = parametrosArias(temp);
  return (eps * K_ECLOSION * F_HEMBRAS * nu) / (da * (nu + dq + control));
}

/** Umbral mínimo de control biológico φKx para extinguir el criadero (Q(T, φKx) <= 1). */
export function controlNecesarioPaper(temp: number): number {
  const { nu, dq } = parametrosArias(temp);
  return (nu + dq) * (qPaper(temp, 0) - 1);
}

/** Equilibrio analítico exacto del criadero (q*, mₐ*). */
export function equilibrioArias(temp: number, control: number): { qStar: number; mStar: number; Q: number } {
  const { nu, da } = parametrosArias(temp);
  const Q = qPaper(temp, control);
  if (Q <= 1) {
    return { qStar: 0, mStar: 0, Q };
  }
  const qStar = 1 - 1 / Q;
  const mStar = (F_HEMBRAS * nu * qStar) / da;
  return { qStar, mStar, Q };
}

export interface PuntoTrayectoria {
  dia: number;
  q: number;
  m: number;
  mSinControl: number;
}

/**
 * Integra el sistema EDO de Arias et al. durante `dias` (paso 0,1 d) partiendo de un criadero activo
 * para comparar la evolución con control `phiKx` vs sin control (phiKx = 0).
 */
export function simularTrayectoriaArias(
  temp: number,
  control: number,
  dias = 90,
  dt = 0.1,
): PuntoTrayectoria[] {
  const { eps, nu, dq, da } = parametrosArias(temp);
  const eqSin = equilibrioArias(temp, 0);
  // Arranca al 45 % del equilibrio sin control (criadero recién establecido donde se aplica intervención)
  let q = Math.max(0.25, eqSin.qStar * 0.45);
  let m = Math.max(0.25, eqSin.mStar * 0.45);
  let q0 = q;
  let m0 = m;

  const pasosPorDia = Math.round(1 / dt);
  const serie: PuntoTrayectoria[] = [{ dia: 0, q, m, mSinControl: m0 }];

  for (let d = 1; d <= dias; d++) {
    for (let s = 0; s < pasosPorDia; s++) {
      const dqDt = eps * K_ECLOSION * (1 - q) * m - (nu + dq + control) * q;
      const dmDt = F_HEMBRAS * nu * q - da * m;
      q = Math.min(1, Math.max(Q_MINIMO, q + dt * dqDt));
      m = Math.max(0, m + dt * dmDt);

      const dq0 = eps * K_ECLOSION * (1 - q0) * m0 - (nu + dq) * q0;
      const dm0 = F_HEMBRAS * nu * q0 - da * m0;
      q0 = Math.min(1, Math.max(Q_MINIMO, q0 + dt * dq0));
      m0 = Math.max(0, m0 + dt * dm0);
    }
    serie.push({
      dia: d,
      q: Number(q.toFixed(4)),
      m: Number(m.toFixed(4)),
      mSinControl: Number(m0.toFixed(4)),
    });
  }
  return serie;
}

// ---------------------------------------------------------------- Mordecai (2017) & Caldwell (2021)
const RASGOS = {
  EFD: ["briere", 8.56e-3, 14.58, 34.61],
  pEA: ["cuadratica", -5.99e-3, 13.56, 38.29],
  MDR: ["briere", 7.86e-5, 11.36, 39.17],
  a: ["briere", 2.02e-4, 13.35, 40.08],
  pMI: ["briere", 4.91e-4, 12.22, 37.46],
  PDR: ["briere", 6.56e-5, 10.68, 45.9],
  b: ["briere", 8.49e-4, 17.05, 35.83],
  lf: ["cuadratica", -1.48e-1, 9.16, 37.73],
} as const;

type NombreRasgo = keyof typeof RASGOS;

function rasgo(nombre: NombreRasgo, T: number): number {
  const [tipo, c, T0, Tm] = RASGOS[nombre];
  if (T <= T0 || T >= Tm) return 0;
  if (tipo === "briere") {
    return c * T * (T - T0) * Math.sqrt(Math.max(0, Tm - T));
  }
  return c * (T - T0) * (T - Tm);
}

export function deficitVapor(T: number, hr: number): number {
  return 0.6108 * Math.exp((17.27 * T) / (T + 237.3)) * (1 - hr / 100);
}

function mortalidad(T: number, svpd?: number): number {
  const lf = rasgo("lf", T);
  const mu = lf > 0 ? 1 / lf : 1;
  if (svpd === undefined) return mu;
  const ajuste =
    svpd <= 1
      ? (1 - (0.01256 + 2.00893 * svpd)) * 0.005
      : (1 - (1.2248 + 0.2673 * svpd)) * 0.01;
  return mu + ajuste;
}

function r0MordecaiBruto(T: number): number {
  const mu = mortalidad(T);
  const pdr = rasgo("PDR", T);
  if (pdr <= 0) return 0;
  const num =
    rasgo("a", T) ** 2 *
    rasgo("b", T) *
    rasgo("pMI", T) *
    Math.exp(-mu / pdr) *
    rasgo("EFD", T) *
    rasgo("pEA", T) *
    rasgo("MDR", T);
  return Math.sqrt(Math.max(0, num / mu ** 3));
}

// Máximo teórico exacto de Mordecai (~29,0 °C) precalculado una sola vez
const R0_MAX_MORDECAI = (() => {
  let max = 0;
  for (let t = 10; t <= 40; t += 0.05) {
    const v = r0MordecaiBruto(t);
    if (v > max) max = v;
  }
  return max;
})();

export function r0RelativoMordecai(T: number): number {
  return R0_MAX_MORDECAI > 0 ? r0MordecaiBruto(T) / R0_MAX_MORDECAI : 0;
}

function capacidadTermica(T: number): number {
  const K_T_OPTIMA = 29.0;
  const K_H0 = 6.0;
  const K_EA = 0.05;
  const BOLTZMANN = 8.617e-5;
  const N_MAX = 2.0;
  const m0 = mortalidad(K_T_OPTIMA, K_H0);
  const nac0 =
    (rasgo("EFD", K_T_OPTIMA) * rasgo("pEA", K_T_OPTIMA) * rasgo("MDR", K_T_OPTIMA)) / m0;
  return (
    ((nac0 - m0) / nac0) *
    N_MAX *
    Math.exp((-K_EA * (T - K_T_OPTIMA) ** 2) / (BOLTZMANN * (T + 273.0) * (K_T_OPTIMA + 273.0)))
  );
}

export function lluviaBriere(R: number): number {
  if (R >= 1.0 && R <= 123.0) {
    return 7.86e-5 * R * (R - 1.0) * Math.sqrt(Math.max(0, 123.0 - R)) * 0.28;
  }
  return 0.01;
}

export function lluviaInversa(R: number): number {
  return 0.6 / Math.max(R, 1.0);
}

export function vidaAdultaDias(T: number, humedad: number): number {
  const lf = rasgo("lf", T);
  const muBase = lf > 0 ? 1 / lf : 1;
  const vpd = Math.max(0, deficitVapor(T, humedad));
  // Aire más seco (mayor déficit de vapor) aumenta la deshidratación y acorta la vida del adulto
  const muAjustada = muBase + 0.014 * vpd;
  return muAjustada > 0 ? Math.min(40, 1 / muAjustada) : 0;
}

export function mosquitosCaldwell(
  T: number,
  lluvia14d: number,
  humedad: number,
  modo: "briere" | "inversa" = "briere",
): number {
  const mu = mortalidad(T, deficitVapor(T, humedad));
  const nac = rasgo("EFD", T) * rasgo("pEA", T) * rasgo("MDR", T);
  if (nac <= 0) return 0;
  const fLluvia = modo === "briere" ? lluviaBriere(lluvia14d) : lluviaInversa(lluvia14d);
  return Math.max(0, capacidadTermica(T) * fLluvia * (1 - (mu * mu) / nac));
}

export interface EvaluacionCriadero {
  enRangoPaper: boolean;
  QsinControl: number;
  QconControl: number;
  phiNecesario: number;
  deficitControl: number;
  controlAlcanza: boolean;
  qEquilibrio: number;
  mEquilibrio: number;
  mSinControlEq: number;
  reduccionPct: number;
  r0Mordecai: number;
  mosquitosBriere: number;
  mosquitosInversa: number;
}

export function evaluarCriadero(
  temp: number,
  control: number,
  lluvia14d: number,
  humedad: number,
): EvaluacionCriadero {
  const enRangoPaper = estaEnRangoPaper(temp);
  const QsinControl = qPaper(temp, 0);
  const eqCon = equilibrioArias(temp, control);
  const eqSin = equilibrioArias(temp, 0);
  const phiNecesario = controlNecesarioPaper(temp);
  const deficitControl = Math.max(0, phiNecesario - control);
  const reduccionPct =
    eqSin.mStar > 0 ? Math.max(0, Math.min(100, (1 - eqCon.mStar / eqSin.mStar) * 100)) : 100;

  return {
    enRangoPaper,
    QsinControl,
    QconControl: eqCon.Q,
    phiNecesario,
    deficitControl,
    controlAlcanza: eqCon.Q <= 1,
    qEquilibrio: eqCon.qStar,
    mEquilibrio: eqCon.mStar,
    mSinControlEq: eqSin.mStar,
    reduccionPct,
    r0Mordecai: r0RelativoMordecai(temp),
    mosquitosBriere: mosquitosCaldwell(temp, lluvia14d, humedad, "briere"),
    mosquitosInversa: mosquitosCaldwell(temp, lluvia14d, humedad, "inversa"),
  };
}
