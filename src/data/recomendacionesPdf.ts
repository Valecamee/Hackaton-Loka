import type { EntidadObservatorio } from "types/observatorio";
import { resolverTamizajeCoherente } from "lib/themeTokens";

export type CategoriaConsejo = "hogar" | "personal" | "alerta";

export interface ConsejoDengue {
  id: string;
  categoria: CategoriaConsejo;
  prioritario: boolean;
  titulo: string;
  detalle: string;
  icono: string;
  fuente: string;
}

export interface PlanTerritorial {
  nivel: "alerta_temprana" | "brote_activo" | "estable";
  tituloBanner: string;
  subtituloBanner: string;
  color: string;
  textColor: string;
  bg: string;
  border: string;
  etiquetaNivel: string;
  esZonaAlta: boolean;
  consejosBase: ConsejoDengue[];
  consejosExtra: ConsejoDengue[];
}

/**
 * Medidas de prevención, autocuidado y respuesta comunitaria extraídas de los 5 PDFs adjuntos:
 *  - El Heraldo (Colombia, 29 mar. 2026) — INS / OMS
 *  - El Debate (México, 2 abr. 2025) — Seis recomendaciones
 *  - Diario Gestión (Perú, 7 oct. 2024) — Minsa
 *  - Vanguardia (México, 17 jul. 2024) — Acuña y Piedras Negras
 *  - La Razón (México, 7 jul. 2024) — Secretaría de Salud / Cenaprece
 */
export const CONSEJOS_BASE: ConsejoDengue[] = [
  {
    id: "lava-tapa-voltea",
    categoria: "hogar",
    prioritario: false,
    titulo: "Lava, tapa, voltea y tira",
    detalle: "Elimina o cubre llantas viejas, baldes, macetas, botellas y tanques donde se acumule agua estancada.",
    icono: "ic:round-cleaning-services",
    fuente: "Ssa / El Debate",
  },
  {
    id: "floreros-mascotas",
    categoria: "hogar",
    prioritario: false,
    titulo: "Cambia agua de floreros y mascotas",
    detalle: "Renueva el agua y cepilla con frecuencia floreros, platos de macetas y bebederos de animales.",
    icono: "ic:round-water-drop",
    fuente: "Vanguardia / El Debate",
  },
  {
    id: "patios-maleza",
    categoria: "hogar",
    prioritario: false,
    titulo: "Despeja patios y corta maleza",
    detalle: "Corta el pasto alto, retira maleza y basura del entorno para quitar refugios al mosquito.",
    icono: "ic:round-grass",
    fuente: "Vanguardia",
  },
  {
    id: "repelente-4h",
    categoria: "personal",
    prioritario: false,
    titulo: "Usa repelente cada 4 horas",
    detalle: "Aplica repelente con DEET, picaridina o aceite de eucalipto de limón, especialmente al amanecer y al atardecer.",
    icono: "ic:round-shield",
    fuente: "Minsa / El Debate / OMS",
  },
  {
    id: "ropa-protectora",
    categoria: "personal",
    prioritario: false,
    titulo: "Viste ropa clara y ligera",
    detalle: "Prefiere prendas holgadas de algodón, colores claros, manga larga, pantalón y calcetines al aire libre.",
    icono: "ic:round-checkroom",
    fuente: "Vanguardia / Minsa",
  },
  {
    id: "mosquiteros-toldillos",
    categoria: "personal",
    prioritario: false,
    titulo: "Instala mosquiteros y toldillos",
    detalle: "Coloca mallas en puertas y ventanas y usa toldillo al dormir, en especial para niños y adultos mayores.",
    icono: "ic:round-bed",
    fuente: "El Debate / El Heraldo",
  },
];

export const CONSEJOS_ALERTA_EXTRA: ConsejoDengue[] = [
  {
    id: "revision-48h",
    categoria: "alerta",
    prioritario: true,
    titulo: "Revisión urgente de criaderos hoy",
    detalle: "Inspecciona patios, canaletas y tanques de agua esta misma semana antes de que suban los contagios.",
    icono: "ic:round-bolt",
    fuente: "Cenaprece / OMS",
  },
  {
    id: "grupos-vulnerables",
    categoria: "alerta",
    prioritario: true,
    titulo: "Protege a niños, embarazadas y mayores",
    detalle: "Extrema barreras físicas y vigilancia en menores de 5 años, jóvenes (56 % de casos en Colombia), gestantes y adultos mayores.",
    icono: "ic:round-family-restroom",
    fuente: "El Heraldo / Ssa",
  },
  {
    id: "jornada-comunitaria",
    categoria: "alerta",
    prioritario: true,
    titulo: "Activa limpieza vecinal y fumigación",
    detalle: "Participa en jornadas comunitarias en espacios públicos y apoya las campañas de control larvario y fumigación local.",
    icono: "ic:round-groups",
    fuente: "El Debate / Vanguardia",
  },
  {
    id: "hidratacion-reposo",
    categoria: "alerta",
    prioritario: true,
    titulo: "Hidratación y reposo ante malestar",
    detalle: "Toma abundante líquido y descansa si hay fiebre: la deshidratación y falta de reposo aumentan el riesgo de dengue grave.",
    icono: "ic:round-local-drink",
    fuente: "Ssa / Minsa",
  },
  {
    id: "no-automedicarse-vacuna",
    categoria: "alerta",
    prioritario: true,
    titulo: "No te automediques y consulta vacunación",
    detalle: "Acude al centro de salud ante síntomas y pregunta a tu médico sobre vacunación preventiva para reducir hospitalizaciones.",
    icono: "ic:round-medical-services",
    fuente: "Minsa / El Heraldo",
  },
  {
    id: "educar-viajeros",
    categoria: "alerta",
    prioritario: true,
    titulo: "Avisa a vecinos y vigila al viajar",
    detalle: "Comparte los signos de alarma en tu barrio y mantén alerta si recibes o haces viajes hacia zonas cálidas bajo 2.200 m.",
    icono: "ic:round-campaign",
    fuente: "El Debate / El Heraldo",
  },
];

export const CONSEJO_VIAJERO_ALTURA: ConsejoDengue = {
  id: "viajero-zona-calida",
  categoria: "personal",
  prioritario: false,
  titulo: "¿Viajas a zonas cálidas (< 2.200 m)?",
  detalle: "El mosquito habita bajo los 2.200 m (~90 % del país). Lleva repelente, manga larga y consulta previa si vas a clima cálido.",
  icono: "ic:round-luggage",
  fuente: "El Heraldo · INS Colombia",
};

export const SINTOMAS_INICIALES = [
  "Fiebre alta repentina",
  "Dolor de cabeza intenso",
  "Dolor detrás de los ojos",
  "Dolor muscular y en articulaciones",
  "Sarpullido o malestar general",
];

export const SIGNOS_ALARMA_URGENCIAS = [
  "Dolor abdominal intenso y sostenido",
  "Vómito persistente o diarrea continua",
  "Sangrado de encías, nariz o mucosas",
  "Somnolencia, irritabilidad o decaimiento",
  "Fiebre sin control o alteración de conciencia",
];

export const FUENTES_PDF = [
  "El Heraldo (Colombia, 2026) · INS y OMS",
  "El Debate (2025) · Seis recomendaciones",
  "Diario Gestión (2024) · Ministerio de Salud",
  "La Razón (2024) · Secretaría de Salud / Cenaprece",
  "Vanguardia (2024) · Prevención municipal",
];

export function tieneAlertaTemprana(e: EntidadObservatorio): boolean {
  return e.tamizaje_8 === "aviso_criaderos";
}

export function esPrioritarioRecomendaciones(e: EntidadObservatorio): boolean {
  return (
    e.tamizaje_8 === "aviso_criaderos" ||
    e.tamizaje_8 === "ya_en_brote" ||
    e.sit === "epidemia" ||
    e.sit === "alarma"
  );
}

export function construirPlanTerritorial(e: EntidadObservatorio): PlanTerritorial {
  const tam = resolverTamizajeCoherente(e);
  const esZonaAlta = (e.elevacion_m ?? 0) >= 2200 || (e.clima_bio.temp !== null && e.clima_bio.temp < 18);
  const base = esZonaAlta ? [...CONSEJOS_BASE, CONSEJO_VIAJERO_ALTURA] : CONSEJOS_BASE;

  // Caso 1: Alerta temprana activa (señal anticipada de brote o escalamiento)
  if (tam.clave === "aviso_temprano" || tam.clave === "epidemia_canal_aviso") {
    const yaEnEpidemia = tam.clave === "epidemia_canal_aviso";
    return {
      nivel: "alerta_temprana",
      tituloBanner: yaEnEpidemia
        ? `Alerta temprana de aumento en ${e.nombre}`
        : `Alerta temprana activa en ${e.nombre}`,
      subtituloBanner: yaEnEpidemia
        ? "Ya hay brote activo y señal de repunte en las próximas 4 a 8 semanas: activamos 6 medidas urgentes adicionales."
        : "Detectamos señales tempranas de posible brote en 4 a 8 semanas: actuar hoy evita contagios. Desbloqueamos 6 consejos extra.",
      color: yaEnEpidemia ? "#DC2626" : "#EAB308",
      textColor: yaEnEpidemia ? "#B91C1C" : "#854D0E",
      bg: yaEnEpidemia ? "#FEF2F2" : "#FEFCE8",
      border: yaEnEpidemia ? "#FECACA" : "#FDE047",
      etiquetaNivel: yaEnEpidemia ? "Alerta temprana + Epidemia" : "Alerta temprana activa",
      esZonaAlta,
      consejosBase: base,
      consejosExtra: CONSEJOS_ALERTA_EXTRA,
    };
  }

  // Caso 2: Brote activo o zona de epidemia/alarma
  if (tam.clave === "brote_activo" || e.sit === "epidemia" || e.sit === "alarma") {
    const esEpidemia = tam.clave === "brote_activo" || e.sit === "epidemia";
    return {
      nivel: "brote_activo",
      tituloBanner: esEpidemia
        ? `Plan de contención en ${e.nombre}`
        : `Vigilancia reforzada en ${e.nombre}`,
      subtituloBanner: esEpidemia
        ? "Los casos superan lo habitual: refuerza la eliminación de criaderos, la protección familiar y la atención temprana."
        : "Zona en alarma del canal endémico: conviene reforzar las medidas preventivas en casa y comunidad.",
      color: esEpidemia ? "#DC2626" : "#EAB308",
      textColor: esEpidemia ? "#B91C1C" : "#854D0E",
      bg: esEpidemia ? "#FEF2F2" : "#FEFCE8",
      border: esEpidemia ? "#FECACA" : "#FDE047",
      etiquetaNivel: esEpidemia ? "Brote activo · Plan reforzado" : "Zona de alarma",
      esZonaAlta,
      consejosBase: base,
      consejosExtra: esEpidemia ? CONSEJOS_ALERTA_EXTRA : CONSEJOS_ALERTA_EXTRA.slice(0, 4),
    };
  }

  // Caso 3: Territorio estable (Seguridad / Éxito / Clima fresco)
  return {
    nivel: "estable",
    tituloBanner: `Prevención habitual en ${e.nombre}`,
    subtituloBanner: esZonaAlta
      ? "Por su altitud y clima fresco el riesgo local es bajo; mantén medidas básicas y cuídate al viajar a zonas cálidas (< 2.200 m)."
      : "Sin señal de brote nuevo en las próximas semanas: sostener estos hábitos en casa evita la aparición de criaderos.",
    color: e.sit === "exito" ? "#2563EB" : "#16A34A",
    textColor: e.sit === "exito" ? "#1D4ED8" : "#15803D",
    bg: e.sit === "exito" ? "#EFF6FF" : "#F0FDF4",
    border: e.sit === "exito" ? "#BFDBFE" : "#BBF7D0",
    etiquetaNivel: e.sit === "exito" ? "Zona de éxito · Prevención" : "Situación estable",
    esZonaAlta,
    consejosBase: base,
    consejosExtra: [],
  };
}
