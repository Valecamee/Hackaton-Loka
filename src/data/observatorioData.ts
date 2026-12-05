import observatorioRaw from "./observatorio.json";
import rebobinarRaw from "./rebobinar_2025.json";
import evidenciaRaw from "./evidencia.json";
import type {
  DatosEvidencia,
  DatosObservatorio,
  DatosRebobinar2025,
  EntidadObservatorio,
} from "types/observatorio";

export const observatorio = observatorioRaw as unknown as DatosObservatorio;
export const rebobinar2025 = rebobinarRaw as unknown as DatosRebobinar2025;
export const evidencia = evidenciaRaw as unknown as DatosEvidencia;

export const entidades: EntidadObservatorio[] = observatorio.entidades;
export const entidadPorId = new Map<string, EntidadObservatorio>(
  entidades.map((e) => [e.id, e]),
);
export const departamentos = entidades.filter((e) => e.tipo === "departamento");
export const distritos = entidades.filter((e) => e.tipo === "distrito");

// Entidad inicial de mayor impacto visual para abrir la demo (Bolívar o Valle del Cauca)
export const ENTIDAD_INICIAL_ID =
  entidades.find((e) => e.id === "76")?.id ??
  [...departamentos].sort((a, b) => (b.casos ?? 0) - (a.casos ?? 0))[0].id;
