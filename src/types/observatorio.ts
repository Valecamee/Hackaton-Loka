export type ZonaINS = "exito" | "seguridad" | "alarma" | "epidemia";

export type NivelAlerta = "verde" | "amarillo" | "rojo";

export type EstadoTamizaje =
  | "sin_reporte"
  | "ya_en_brote"
  | "aviso_criaderos"
  | "sin_aviso";

export type SemaforoBio =
  | "control de referencia insuficiente"
  | "control de referencia suficiente"
  | "fuera del rango del paper"
  | "sin temperatura";

export interface CanalEndemico {
  li: number;
  me: number;
  ls: number;
}

export interface PuntoSerie {
  f: string;
  s: number;
  y: number | null;
  u: number | null;
  c: CanalEndemico | null;
}

export interface PuntoPronostico {
  f: string;
  s: number;
  h: number;
  y: number | null;
  lo80: number | null;
  hi80: number | null;
  lo95: number | null;
  hi95: number | null;
  c: CanalEndemico | null;
}

export interface HospitalEntidad {
  camas_por_100k: number | null;
  camas_totales: number | null;
  prop_hospitalizados: number | null;
  ingresos_sem_t4: number | null;
  ingresos_sem_t8: number | null;
  presion_100_camas_t4: number | null;
  presion_100_camas_t8: number | null;
  hosp_2025: number;
  dengue_grave_2025: number;
  municipios_activos_2025: number;
}

export interface ClimaBioEntidad {
  semana_clima: number;
  temp: number | null;
  humedad: number | null;
  lluvia_14d: number | null;
  irca: number | null;
  fuera_rango_paper: boolean;
  Q_T: number | null;
  Q_con_control_ref: number | null;
  phiKx_necesario: number | null;
  hembras_sin_control: number | null;
  hembras_con_control: number | null;
  semaforo: SemaforoBio;
  r0_mordecai: number | null;
  mosquitos_caldwell_briere: number | null;
  mosquitos_caldwell_inversa: number | null;
}

export interface EntidadObservatorio {
  id: string;
  nombre: string;
  tipo: "departamento" | "distrito";
  poblacion: number;
  elevacion_m: number | null;
  casos: number | null;
  casos_boletin_publicado: number | null;
  boletin_negativo: boolean;
  umbral_p90: number | null;
  incidencia_100k: number | null;
  incidencia_vecinos: number | null;
  suma4: number | null;
  suma8: number | null;
  sit: ZonaINS | null;
  sit4: ZonaINS | null;
  sit8: ZonaINS | null;
  racha_epidemia: number;
  prob_alerta_4: number;
  alerta_4: NivelAlerta;
  prob_alerta_8: number;
  alerta_8: NivelAlerta;
  prob_tamizaje_4: number;
  tamizaje_4: EstadoTamizaje;
  prob_tamizaje_8: number;
  tamizaje_8: EstadoTamizaje;
  hospital: HospitalEntidad;
  clima_bio: ClimaBioEntidad;
  serie: PuntoSerie[];
  pron: PuntoPronostico[];
}

export interface DatosObservatorio {
  semana: number;
  anio: number;
  num_semana: number;
  fecha: string;
  fecha_fin: string;
  oni_2m: number;
  modelo_casos: string;
  horizontes: number[];
  control_ref: number;
  canal_metodo: string;
  umbrales: {
    alerta_4: { amarillo: number; rojo: number };
    alerta_8: { amarillo: number; rojo: number };
    tamizaje_4: number;
    tamizaje_8: number;
  };
  entidades: EntidadObservatorio[];
}

export interface EstadoEntidad2025 {
  y: number | null;
  u: number | null;
  z: ZonaINS | null;
  p4_eval: number | null;
  p4_fut: number | null;
  lo80: number | null;
  hi80: number | null;
  pt4: number;
  pt8: number;
  pa4: number;
  brote: boolean;
  early: boolean;
  ventaja: number;
  semana_brote_obj: number | null;
  hosp: number | null;
  grave: number | null;
  mun: number | null;
  temp: number | null;
  phiKx: number | null;
}

export interface Frame2025 {
  idx: number;
  semana: number;
  num_semana: number;
  fecha: string;
  iso: string;
  total_real: number;
  total_pred_h1: number;
  total_pred_h4: number;
  en_alerta_temprana: number;
  en_brote_p90: number;
  episodios_acumulados: number;
  episodios_anticipados: number;
  ventaja_media_semanas: number;
  entidades: Record<string, EstadoEntidad2025>;
}

export interface MomentoClave2025 {
  entidad_id: string;
  nombre: string;
  idx_salto: number;
  semana_aviso: number;
  idx_brote: number;
  semana_brote: number;
  semana_pico: number;
  pico_casos: number;
  ventaja_semanas: number;
  resumen: string;
}

export interface DatosRebobinar2025 {
  anio: number;
  resumen_anual: {
    total_casos_2025: number;
    total_hosp_2025: number;
    total_grave_2025: number;
    episodios_brote_nuevos: number;
    episodios_anticipados: number;
    pct_episodios_anticipados: number;
    ventaja_media_semanas: number;
    ventaja_maxima_semanas: number;
    ventaja_sistema_reactivo: number;
  };
  momentos_clave: MomentoClave2025[];
  frames: Frame2025[];
}

export interface DatosEvidencia {
  resumen_evaluacion: {
    entrenamiento: string;
    spearman_2024_2025: number;
    permutacion_real_mae_h1_h4_h8: number[];
    permutacion_barajado_mae_h1_h4_h8: number[];
    jaccard_top10_h4_h8: number;
    filas_totales: number;
    columnas_totales: number;
    entidades_totales: number;
    semanas_totales: number;
    periodo: string;
  };
  regresion_2025_por_horizonte: {
    h: number;
    mae: number;
    mae_pers: number;
    mejora_pct: number;
    acierto_nacional_pct: number;
    cob80_pct: number;
    cob95_pct: number;
    tendencia_pct: number;
  }[];
  comparativa_modelos: {
    modelo: string;
    elegido: boolean;
    mae_2024: number;
    mae_2025: number;
    mejora_2024_pct: number;
    mejora_2025_pct: number;
    mae_h1_2025: number;
    mae_h4_2025: number;
    mae_h8_2025: number;
    donde_falla: string;
  }[];
  alertas_2025: {
    semanas: number;
    nivel: string;
    umbral: number;
    brotes_detectados_pct: number;
    inicios_detectados_pct: number;
    avisos_correctos_pct: number;
    falsas_alarmas_pct: number;
  }[];
  tamizaje_evaluacion: {
    semanas: number;
    anio: number;
    umbral: number;
    auc: number;
    brotes_nuevos: number;
    detectados_pct: number;
    precision_pct: number;
    falsas_alarmas_pct: number;
  }[];
  correlacion_biologica: {
    indice: string;
    sem_0: number;
    sem_4: number;
    sem_8: number;
  }[];
  verificacion_ecuaciones: {
    prueba: string;
    ok: boolean;
    valor: string;
  }[];
  calidad_datos: {
    fuentes: { nombre: string; detalle: string }[];
    problemas_resueltos: {
      problema: string;
      impacto: string;
      solucion: string;
    }[];
    peor_cobertura_ideam: {
      entidad_id: string;
      entidad_territorial: string;
      temp_pct: number;
      lluvia_pct: number;
    }[];
  };
  limites_honestos: string[];
}
