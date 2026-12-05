import type {
  EntidadObservatorio,
  EstadoEntidad2025,
  NivelAlerta,
  SemaforoBio,
  ZonaINS,
} from "../types/observatorio";

// Identidad Visor Geográfico Editorial — Pikup (inspirado en CAEM + Colvin)
export const EDITORIAL = {
  petrolDark: "#113836",
  petrol: "#143D3A",
  petrolHeader: "#2A6472",
  petrolSoft: "#EAF2F3",
  paper: "#F7F5F0",
  gisBg: "#F4F3EF",
  white: "#FFFFFF",
  subtleBg: "#F9F8F5",
  border: "#E5E2DC",
  borderStrong: "#D3CEC5",
  ink: "#182026",
  inkSecondary: "#4B5563",
  inkMuted: "#64748B",
  pikup: "#D92332",
  sinDatos: "#64748B",
} as const;

// Estándar oficial OBLIGATORIO de Canales Endémicos INS / OPS (Dengue)
export const CANAL_INS: Record<
  ZonaINS,
  {
    color: string; // color exacto INS/OPS
    fill: string; // relleno sobre mapa satelital
    textColor: string; // color de texto accesible sobre fondo claro
    onColor: string; // color de texto sobre el color sólido
    bgSoft: string;
    borderSoft: string;
    corto: string;
    largo: string;
  }
> = {
  epidemia: {
    color: "#DC2626",
    fill: "#DC2626",
    textColor: "#B91C1C",
    onColor: "#FFFFFF",
    bgSoft: "#FEF2F2",
    borderSoft: "#FECACA",
    corto: "Epidemia",
    largo: "Por encima del límite superior histórico (brote INS/OPS)",
  },
  alarma: {
    color: "#EAB308",
    fill: "#EAB308",
    textColor: "#854D0E",
    onColor: "#111827", // texto oscuro obligatorio sobre amarillo
    bgSoft: "#FEFCE8",
    borderSoft: "#FDE047",
    corto: "Alarma",
    largo: "Entre la media geométrica y el límite superior",
  },
  seguridad: {
    color: "#16A34A",
    fill: "#16A34A",
    textColor: "#15803D",
    onColor: "#FFFFFF",
    bgSoft: "#F0FDF4",
    borderSoft: "#BBF7D0",
    corto: "Seguridad",
    largo: "Dentro de lo esperado (entre límite inferior y media)",
  },
  exito: {
    color: "#2563EB",
    fill: "#2563EB",
    textColor: "#1D4ED8",
    onColor: "#FFFFFF",
    bgSoft: "#EFF6FF",
    borderSoft: "#BFDBFE",
    corto: "Éxito",
    largo: "Por debajo del límite inferior esperado",
  },
};

export const ZONAS_ORDEN: ZonaINS[] = ["epidemia", "alarma", "seguridad", "exito"];

export interface EstadoTamizajeResuelto {
  clave: "brote_activo" | "epidemia_canal_aviso" | "aviso_temprano" | "sin_aviso" | "sin_reporte";
  color: string;
  textColor: string;
  fill: string;
  bg: string;
  border: string;
  etiqueta: string;
  descripcion: string;
  icono: string;
}

/**
 * Coherencia obligatoria entre Tamizaje y Canal INS/OPS:
 * Si una entidad ya está en Epidemia INS, nunca muestra "Entidad aún tranquila".
 */
export function resolverTamizajeCoherente(e: EntidadObservatorio): EstadoTamizajeResuelto {
  if (e.casos === null || e.tamizaje_8 === "sin_reporte") {
    return {
      clave: "sin_reporte",
      color: "#64748B",
      textColor: "#475569",
      fill: "#64748B",
      bg: "#F1F5F9",
      border: "#CBD5E1",
      etiqueta: "Sin reporte neto (reclasificación INS)",
      descripcion:
        "Boletín provisional con ajuste negativo retroactivo; no se imputan casos y se muestran las probabilidades de alerta.",
      icono: "ic:round-info",
    };
  }
  if (e.tamizaje_8 === "ya_en_brote") {
    return {
      clave: "brote_activo",
      color: "#DC2626",
      textColor: "#B91C1C",
      fill: "#DC2626",
      bg: "#FEF2F2",
      border: "#FECACA",
      etiqueta: "Brote activo en curso",
      descripcion: "Los casos ya superan el umbral habitual: conviene priorizar control de criaderos y atención.",
      icono: "ic:round-crisis-alert",
    };
  }
  if (e.tamizaje_8 === "aviso_criaderos" && e.sit === "epidemia") {
    return {
      clave: "epidemia_canal_aviso",
      color: "#DC2626",
      textColor: "#B91C1C",
      fill: "#DC2626",
      bg: "#FEF2F2",
      border: "#FECACA",
      etiqueta: "En epidemia · Riesgo de aumento",
      descripcion: "Ya está en zona de epidemia y el modelo detecta probabilidad alta de seguir subiendo en 4 a 8 semanas.",
      icono: "ic:round-warning",
    };
  }
  if (e.tamizaje_8 === "aviso_criaderos") {
    const zonaTxt = e.sit ? `en zona de ${CANAL_INS[e.sit].corto.toLowerCase()}` : "bajo el umbral de brote";
    return {
      clave: "aviso_temprano",
      color: "#EAB308",
      textColor: "#854D0E",
      fill: "#EAB308",
      bg: "#FEFCE8",
      border: "#FDE047",
      etiqueta: "Alerta temprana · Revisar criaderos",
      descripcion: `Aún sigue ${zonaTxt}, pero hay señales tempranas de posible brote en 4 a 8 semanas.`,
      icono: "ic:round-radar",
    };
  }
  return {
    clave: "sin_aviso",
    color: "#16A34A",
    textColor: "#15803D",
    fill: "#16A34A",
    bg: "#F0FDF4",
    border: "#BBF7D0",
    etiqueta: "Sin señal de brote nuevo",
    descripcion: "Sin señales de repunte en las próximas semanas; mantener vigilancia habitual.",
    icono: "ic:round-verified-user",
  };
}

export interface EstadoSemana2025Resuelto {
  etiquetaBadge: string;
  tituloBanner: string;
  detalleBanner: string;
  color: string;
  textColor: string;
  onColor: string;
  bg: string;
  border: string;
  fillMapa: string;
  rayado: boolean;
}

/**
 * Fuente única de verdad sincronizada para badge + mapa + explicación en Rebobinar 2025.
 */
export function resolverEstado2025(st: EstadoEntidad2025): EstadoSemana2025Resuelto {
  if (st.early) {
    return {
      etiquetaBadge: "Alerta temprana",
      tituloBanner: "Pikup avisó antes de que estallara el brote",
      detalleBanner: `Con ${fmtNum(st.y)} casos todavía bajo el umbral (${fmtNum(st.u)}), el modelo ya activó el aviso anticipado.`,
      color: "#EAB308",
      textColor: "#854D0E",
      onColor: "#111827",
      bg: "#FEFCE8",
      border: "#EAB308",
      fillMapa: "#EAB308",
      rayado: true,
    };
  }
  if (st.brote) {
    return {
      etiquetaBadge: "Brote activo",
      tituloBanner: "Brote confirmado esta semana",
      detalleBanner: `Se registraron ${fmtNum(st.y)} casos, por encima del umbral local de brote (${fmtNum(st.u)}).`,
      color: "#DC2626",
      textColor: "#B91C1C",
      onColor: "#FFFFFF",
      bg: "#FEF2F2",
      border: "#DC2626",
      fillMapa: "#DC2626",
      rayado: true,
    };
  }
  if (st.z === "epidemia") {
    return {
      etiquetaBadge: "Sobre canal INS",
      tituloBanner: "Por encima del rango histórico esperado",
      detalleBanner: `Registró ${fmtNum(st.y)} casos (por encima de lo habitual, aún bajo el umbral crítico de ${fmtNum(st.u)}).`,
      color: "#DC2626",
      textColor: "#B91C1C",
      onColor: "#FFFFFF",
      bg: "#FEF2F2",
      border: "#FCA5A5",
      fillMapa: "#DC2626",
      rayado: false,
    };
  }
  if (st.z === "alarma") {
    return {
      etiquetaBadge: "Alarma INS",
      tituloBanner: "Zona de alarma del canal endémico",
      detalleBanner: `Registró ${fmtNum(st.y)} casos, en vigilancia cercana (umbral de brote: ${fmtNum(st.u)}).`,
      color: "#EAB308",
      textColor: "#854D0E",
      onColor: "#111827",
      bg: "#FEFCE8",
      border: "#FDE047",
      fillMapa: "#EAB308",
      rayado: false,
    };
  }
  const esExito = st.z === "exito";
  return {
    etiquetaBadge: esExito ? "Éxito INS" : "Seguridad INS",
    tituloBanner: "Situación estable esta semana",
    detalleBanner: `Registró ${fmtNum(st.y)} casos, dentro de lo esperado para esta época del año.`,
    color: esExito ? "#2563EB" : "#16A34A",
    textColor: esExito ? "#1D4ED8" : "#15803D",
    onColor: "#FFFFFF",
    bg: esExito ? "#EFF6FF" : "#F0FDF4",
    border: esExito ? "#BFDBFE" : "#BBF7D0",
    fillMapa: esExito ? "#2563EB" : "#16A34A",
    rayado: false,
  };
}

export const SEMAFORO_BIO: Record<
  SemaforoBio,
  { color: string; textColor: string; fill: string; bg: string; border: string; corto: string; largo: string; icono: string }
> = {
  "control de referencia insuficiente": {
    color: "#DC2626",
    textColor: "#B91C1C",
    fill: "#DC2626",
    bg: "#FEF2F2",
    border: "#FECACA",
    corto: "Clima muy favorable",
    largo: "El calor actual acelera el criadero: el control básico no alcanza y conviene reforzarlo.",
    icono: "ic:round-local-fire-department",
  },
  "control de referencia suficiente": {
    color: "#16A34A",
    textColor: "#15803D",
    fill: "#16A34A",
    bg: "#F0FDF4",
    border: "#BBF7D0",
    corto: "Controlable",
    largo: "Con esta temperatura, el control biológico estándar logra detener el criadero.",
    icono: "ic:round-check-circle",
  },
  "fuera del rango del paper": {
    color: "#2563EB",
    textColor: "#1D4ED8",
    fill: "#2563EB",
    bg: "#EFF6FF",
    border: "#BFDBFE",
    corto: "Clima fresco",
    largo: "Temperatura fuera del rango cálido habitual del mosquito; la transmisión es mucho menor.",
    icono: "ic:round-thermostat",
  },
  "sin temperatura": {
    color: "#64748B",
    textColor: "#475569",
    fill: "#64748B",
    bg: "#F1F5F9",
    border: "#CBD5E1",
    corto: "Sin lectura",
    largo: "Sin lectura climática disponible para esta semana.",
    icono: "ic:round-remove-circle",
  },
};

export const ALERTA_COLOR: Record<NivelAlerta, string> = {
  rojo: "#DC2626",
  amarillo: "#854D0E",
  verde: "#15803D",
};

export type CapaMapa = "canal" | "canal8" | "tamizaje" | "biologico" | "hospital";

export const CAPAS_MAPA: Record<CapaMapa, { corto: string; titulo: string }> = {
  canal: {
    corto: "Situación actual",
    titulo: "Canal Endémico INS / OPS — Semana 46 de 2026",
  },
  canal8: {
    corto: "Pronóstico a 8 semanas",
    titulo: "Cómo estará el mapa en 8 semanas (Canal INS / OPS)",
  },
  tamizaje: {
    corto: "Alertas tempranas",
    titulo: "Territorios con señal temprana de brote en 4 a 8 semanas",
  },
  biologico: {
    corto: "Riesgo por clima",
    titulo: "Condiciones de temperatura para criaderos de mosquito",
  },
  hospital: {
    corto: "Presión en hospitales",
    titulo: "Ingresos proyectados por cada 100 camas disponibles",
  },
};

export function colorHospital(presion: number | null): string {
  if (presion === null) return EDITORIAL.sinDatos;
  if (presion >= 10) return "#DC2626";
  if (presion >= 5) return "#EA580C";
  if (presion >= 2) return "#EAB308";
  if (presion >= 0.8) return "#16A34A";
  return "#2563EB";
}

export function colorHospitalTexto(presion: number | null): string {
  if (presion === null) return EDITORIAL.inkMuted;
  if (presion >= 10) return "#B91C1C";
  if (presion >= 5) return "#C2410C";
  if (presion >= 2) return "#854D0E";
  if (presion >= 0.8) return "#15803D";
  return "#1D4ED8";
}

export function colorEntidadMapa(e: EntidadObservatorio | undefined, capa: CapaMapa): string {
  if (!e) return EDITORIAL.sinDatos;
  if (capa === "canal") return e.sit ? CANAL_INS[e.sit].fill : EDITORIAL.sinDatos;
  if (capa === "canal8") return e.sit8 ? CANAL_INS[e.sit8].fill : EDITORIAL.sinDatos;
  if (capa === "tamizaje") return resolverTamizajeCoherente(e).fill;
  if (capa === "biologico") return SEMAFORO_BIO[e.clima_bio.semaforo].fill;
  return colorHospital(e.hospital.presion_100_camas_t4);
}

export function llevaRayadoEntidad(e: EntidadObservatorio | undefined, capa: CapaMapa): boolean {
  if (!e) return false;
  if (capa === "canal") return e.sit === "epidemia" || e.sit === "alarma";
  if (capa === "canal8") return e.sit8 === "epidemia" || e.sit8 === "alarma";
  if (capa === "tamizaje") {
    const t = resolverTamizajeCoherente(e).clave;
    return t === "brote_activo" || t === "epidemia_canal_aviso" || t === "aviso_temprano";
  }
  if (capa === "biologico") return e.clima_bio.semaforo === "control de referencia insuficiente";
  return (e.hospital.presion_100_camas_t4 ?? 0) >= 5;
}

export const COORDENADAS_PUNTOS: Record<string, [number, number]> = {
  "08001": [-74.806, 10.964],
  "13001": [-75.514, 10.391],
  "47001": [-74.199, 11.241],
  "76001": [-76.532, 3.452],
  "76109": [-77.031, 3.883],
  "88": [-81.7, 12.55],
};

// Formateadores numéricos (es-CO)
const nf = new Intl.NumberFormat("es-CO");
export const fmtNum = (x: number | null | undefined): string =>
  x === null || x === undefined ? "—" : nf.format(Math.round(x));

export const fmtDec = (x: number | null | undefined, d = 1): string =>
  x === null || x === undefined
    ? "—"
    : x.toLocaleString("es-CO", { minimumFractionDigits: d, maximumFractionDigits: d });

export const fmtPct = (x: number | null | undefined, yaEnPorcentaje = false): string => {
  if (x === null || x === undefined) return "—";
  const v = yaEnPorcentaje ? x : x * 100;
  return `${v.toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
};

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const fmtFechaCorta = (iso: string): string => {
  const parts = iso.split("-");
  if (parts.length < 3) return iso;
  return `${Number(parts[2])} ${MESES[Number(parts[1]) - 1]}`;
};
