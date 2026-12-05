// Datos del tablero: los escribe tablero/generar_tablero.py a partir de las salidas del modelo.
import crudo from "./tablero.json";

export interface PuntoSerie {
  f: string; // fecha de inicio de la semana
  s: number; // semana epidemiológica (AAAASS)
  y: number | null; // casos observados
  u: number | null; // umbral de alerta (p90 de las últimas 52 semanas)
}

export interface PuntoPronostico {
  f: string;
  h: number; // semanas hacia adelante
  y: number | null;
  lo80: number | null;
  hi80: number | null;
  lo95: number | null;
  hi95: number | null;
}

export type Semaforo =
  | "control de referencia insuficiente"
  | "control de referencia suficiente"
  | "fuera del rango del paper";

export interface Entidad {
  id: string;
  nombre: string;
  tipo: "departamento" | "distrito";
  casos: number | null;
  umbral1: number | null;
  umbral4: number | null;
  suma4: number | null;
  incid4: number | null;
  camas: number | null;
  p1: number;
  a1: boolean;
  p4: number;
  a4: boolean;
  temp: number | null;
  phiKx: number | null;
  semaforo: Semaforo;
  serie: PuntoSerie[];
  pron: PuntoPronostico[];
}

export interface DesempenoCasos {
  h: number;
  MAE: number;
  MAE_pers: number;
  mejora: number;
  cob80: number;
  cob95: number;
  tendencia: number;
}

export interface DesempenoAlerta {
  tarea: "alerta_1sem" | "alerta_4sem";
  modelo: string;
  elegido: boolean;
  sensibilidad: number;
  precision: number;
  F1: number;
  AUC_PR: number;
  inicios: number;
  sens_inicios: number;
}

export interface Tablero {
  semana: number;
  anio: number;
  num_semana: number;
  fecha: string;
  fecha_fin: string;
  modelo_casos: string;
  modelo_alerta: Record<"alerta_1sem" | "alerta_4sem", string>;
  umbral_alerta: Record<"alerta_1sem" | "alerta_4sem", number>;
  control_ref: number;
  desempeno_casos: DesempenoCasos[];
  desempeno_alerta: DesempenoAlerta[];
  entidades: Entidad[];
}

export const tablero = crudo as unknown as Tablero;
export const entidades = tablero.entidades;
export const departamentos = entidades.filter((e) => e.tipo === "departamento");
export const distritos = entidades.filter((e) => e.tipo === "distrito");

// Ubicación de los distritos (cabeceras) para dibujarlos como puntos sobre el mapa.
export const coordenadasDistritos: Record<string, [number, number]> = {
  "08001": [-74.806, 10.964], // Barranquilla
  "13001": [-75.514, 10.391], // Cartagena de Indias
  "47001": [-74.199, 11.241], // Santa Marta
  "76001": [-76.532, 3.452], // Santiago de Cali
  "76109": [-77.031, 3.883], // Buenaventura
};

// ---------------------------------------------------------------- colores
// Rampa secuencial azul (un solo tono, claro → oscuro) para magnitudes.
export const RAMPA = ["#cce3fd", "#84b9f3", "#338ced", "#2370cd", "#0e3d7e"];
export const SIN_DATOS = "#E4E3DD";
export const OBSERVADO = "#257de0";
export const PRONOSTICO = "#f47230";

// Estado del control vectorial: color de estado + ícono + texto (nunca solo color).
export const SEMAFORO: Record<
  Semaforo,
  { color: string; icono: string; corto: string; largo: string }
> = {
  "control de referencia insuficiente": {
    color: "#dc3c3d",
    icono: "ic:round-error",
    corto: "Insuficiente",
    largo: "El control de referencia no alcanzaría",
  },
  "control de referencia suficiente": {
    color: "#0aac23",
    icono: "ic:round-check-circle",
    corto: "Suficiente",
    largo: "El control de referencia alcanzaría",
  },
  "fuera del rango del paper": {
    color: "#8E8D86",
    icono: "ic:round-remove-circle",
    corto: "Fuera de rango",
    largo: "Temperatura fuera del rango medido en el paper (19–29,8 °C)",
  },
};

export interface Clase {
  desde: number;
  hasta: number;
  color: string;
  etiqueta: string;
}

const clasesProb: Clase[] = [0, 0.2, 0.4, 0.6, 0.8].map((d, i) => ({
  desde: d,
  hasta: d + 0.2,
  color: RAMPA[i],
  etiqueta: `${Math.round(d * 100)}–${Math.round((d + 0.2) * 100)} %`,
}));

const cortesIncid = [0, 2, 5, 10, 20, Infinity];
const clasesIncid: Clase[] = cortesIncid.slice(0, -1).map((d, i) => ({
  desde: d,
  hasta: cortesIncid[i + 1],
  color: RAMPA[i],
  etiqueta:
    cortesIncid[i + 1] === Infinity ? `≥ ${d}` : `${d}–${cortesIncid[i + 1]}`,
}));

export type Metrica = "p4" | "p1" | "incid4" | "semaforo";

export const METRICAS: Record<
  Metrica,
  { titulo: string; corto: string; clases?: Clase[] }
> = {
  p4: {
    titulo: "Probabilidad de alerta en las próximas 4 semanas",
    corto: "Alerta 4 sem.",
    clases: clasesProb,
  },
  p1: {
    titulo: "Probabilidad de alerta la próxima semana",
    corto: "Alerta 1 sem.",
    clases: clasesProb,
  },
  incid4: {
    titulo: "Incidencia pronosticada a 4 semanas (casos por 100.000 hab.)",
    corto: "Incidencia",
    clases: clasesIncid,
  },
  semaforo: {
    titulo: "Control vectorial según el índice Q(T)",
    corto: "Control Q(T)",
  },
};

export const valorMetrica = (e: Entidad, m: Metrica): number | null => {
  if (m === "semaforo") return null;
  return e[m];
};

export const colorMetrica = (e: Entidad | undefined, m: Metrica): string => {
  if (!e) return SIN_DATOS;
  if (m === "semaforo") return SEMAFORO[e.semaforo].color;
  const v = valorMetrica(e, m);
  if (v === null) return SIN_DATOS;
  const clases = METRICAS[m].clases!;
  return (
    clases.find((c) => v >= c.desde && v < c.hasta) ?? clases[clases.length - 1]
  ).color;
};

// ---------------------------------------------------------------- formatos
const nf = new Intl.NumberFormat("es-CO");
export const num = (x: number | null | undefined) =>
  x === null || x === undefined ? "—" : nf.format(x);
export const pct = (x: number | null | undefined) =>
  x === null || x === undefined ? "—" : `${Math.round(x * 100)} %`;
export const dec = (x: number | null | undefined, d = 1) =>
  x === null || x === undefined
    ? "—"
    : x.toLocaleString("es-CO", {
        minimumFractionDigits: d,
        maximumFractionDigits: d,
      });

const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];
export const fechaCorta = (iso: string) => {
  const [, m, d] = iso.split("-");
  return `${Number(d)} ${MESES[Number(m) - 1]}`;
};
