import { useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonBase from "@mui/material/ButtonBase";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import IconifyIcon from "components/base/IconifyIcon";
import CanalPronosticoChart from "./CanalPronosticoChart";
import { entidades, observatorio } from "data/observatorioData";
import { construirPlanTerritorial } from "data/recomendacionesPdf";
import type {
  DatosRebobinar2025,
  EntidadObservatorio,
  EstadoEntidad2025,
} from "types/observatorio";
import {
  ALERTA_COLOR,
  CANAL_INS,
  EDITORIAL,
  SEMAFORO_BIO,
  colorHospital,
  colorHospitalTexto,
  fmtDec,
  fmtNum,
  fmtPct,
  resolverEstado2025,
  resolverTamizajeCoherente,
} from "lib/themeTokens";

interface InspectorDepartamentalProps {
  entidad: EntidadObservatorio;
  onSeleccion: (id: string) => void;
  onSimularConEntidad: (entidad: EntidadObservatorio) => void;
  onVerRecomendaciones: () => void;
  modo: "actual" | "rebobinar";
  rebobinar?: DatosRebobinar2025;
  semanaIdx2025?: number;
}

const opcionesOrdenadas = [...entidades].sort(
  (a, b) => a.tipo.localeCompare(b.tipo) || a.nombre.localeCompare(b.nombre, "es"),
);

const fmtDeltaPct = (actual: number | null | undefined, futuro: number | null | undefined) => {
  if (actual === null || actual === undefined || futuro === null || futuro === undefined || actual <= 0) return null;
  const pct = Math.round(((futuro - actual) / actual) * 100);
  if (pct === 0) return "Sin cambio";
  return pct > 0 ? `↑ +${pct} %` : `↓ ${pct} %`;
};

const InspectorDepartamental = ({
  entidad: e,
  onSeleccion,
  onSimularConEntidad,
  onVerRecomendaciones,
  modo,
  rebobinar,
  semanaIdx2025 = 0,
}: InspectorDepartamentalProps) => {
  const [subTab, setSubTab] = useState<"pronostico" | "entorno">("pronostico");
  const [mostrarCanal, setMostrarCanal] = useState(true);
  const [mostrarBandas, setMostrarBandas] = useState(true);
  const planRec = construirPlanTerritorial(e);
  const totalConsejos = planRec.consejosBase.length + planRec.consejosExtra.length;

  const frame25 = modo === "rebobinar" && rebobinar ? rebobinar.frames[semanaIdx2025] : null;
  const st25: EstadoEntidad2025 | undefined = frame25?.entidades[e.id];
  const estado25 = st25 ? resolverEstado2025(st25) : null;

  const zonaActualInfo = e.sit ? CANAL_INS[e.sit] : null;
  const tamizaje = resolverTamizajeCoherente(e);
  const bioInfo = SEMAFORO_BIO[e.clima_bio.semaforo];

  const pron4 = e.pron[3];
  const pron8 = e.pron[7];
  const delta4 = fmtDeltaPct(e.casos, pron4?.y);
  const delta8 = fmtDeltaPct(e.casos, pron8?.y);

  const presion4 = e.hospital.presion_100_camas_t4;
  const presionPctBar = presion4 !== null ? Math.min(100, (presion4 / 20) * 100) : 0;
  const r0Pct = e.clima_bio.r0_mordecai !== null ? Math.round(e.clima_bio.r0_mordecai * 100) : null;
  const controlRefPct =
    e.clima_bio.phiKx_necesario !== null ? Math.min(100, Math.round((e.clima_bio.phiKx_necesario / 10) * 100)) : 0;

  // Badge del encabezado: 100 % sincronizado con 2025 en Rebobinar, o con Canal INS 2026 en Mapa Vivo
  const badgeBg =
    modo === "rebobinar"
      ? estado25?.color ?? EDITORIAL.sinDatos
      : zonaActualInfo?.color ?? EDITORIAL.sinDatos;
  const badgeTextColor =
    modo === "rebobinar"
      ? estado25?.onColor ?? "#FFFFFF"
      : zonaActualInfo?.onColor ?? "#FFFFFF";
  const badgeTexto =
    modo === "rebobinar"
      ? estado25?.etiquetaBadge ?? "Sin datos"
      : zonaActualInfo?.corto ?? "Sin reporte";

  return (
    <Box
      component="aside"
      aria-label="Ficha del departamento"
      sx={{
        width: { xs: "100%", lg: 418, xl: 444 },
        height: "100%",
        bgcolor: EDITORIAL.white,
        borderLeft: { xs: "none", lg: `1px solid ${EDITORIAL.border}` },
        borderTop: { xs: `1px solid ${EDITORIAL.border}`, lg: "none" },
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      {/* Franja superior verde-petróleo estilo panel CAEM */}
      <Box
        sx={{
          px: 2.25,
          py: 1.05,
          bgcolor: EDITORIAL.petrolHeader,
          color: "#FFFFFF",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <Stack direction="row" alignItems="center" spacing={0.85}>
          <IconifyIcon icon="ic:round-insights" fontSize={18} />
          <Typography sx={{ fontSize: "0.83rem", fontWeight: 700, letterSpacing: "0.01em" }}>
            {modo === "rebobinar"
              ? `Resumen 2025 · Semana ${frame25?.num_semana}`
              : `Ficha del territorio · Semana ${observatorio.num_semana}`}
          </Typography>
        </Stack>
        <Typography className="num-tabular" sx={{ fontSize: "0.74rem", opacity: 0.85 }}>
          Cód. {e.id}
        </Typography>
      </Box>

      {/* Buscador limpio */}
      <Box sx={{ px: 2.25, py: 1.15, bgcolor: EDITORIAL.gisBg, borderBottom: `1px solid ${EDITORIAL.border}`, flexShrink: 0 }}>
        <Autocomplete
          size="small"
          options={opcionesOrdenadas}
          value={e}
          disableClearable
          autoHighlight
          groupBy={(o) => (o.tipo === "departamento" ? "Departamentos (32)" : "Distritos especiales (5)")}
          getOptionLabel={(o) => o.nombre}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          onChange={(_, v) => v && onSeleccion(v.id)}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder="Cambiar de departamento o distrito…"
              sx={{
                "& .MuiOutlinedInput-root": {
                  bgcolor: EDITORIAL.white,
                  fontSize: "0.85rem",
                  borderRadius: 1.5,
                  "& fieldset": { borderColor: EDITORIAL.borderStrong },
                  "&:hover fieldset": { borderColor: EDITORIAL.petrol },
                },
              }}
              slotProps={{
                input: {
                  ...params.InputProps,
                  startAdornment: (
                    <InputAdornment position="start">
                      <IconifyIcon icon="ic:round-search" fontSize={18} sx={{ color: EDITORIAL.inkMuted }} />
                    </InputAdornment>
                  ),
                },
              }}
            />
          )}
        />
      </Box>

      {/* Cuerpo scrollable limpio */}
      <Box
        key={`${e.id}-${modo}`}
        className="section-enter"
        sx={{
          flex: 1,
          overflowY: "auto",
          px: 2.25,
          py: 1.75,
          display: "flex",
          flexDirection: "column",
          gap: 1.75,
        }}
      >
        {/* Cabecera territorial en Fraunces + Badge exacto INS/OPS */}
        <Box>
          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1.25}>
            <Box minWidth={0}>
              <Typography
                className="font-editorial"
                sx={{ fontSize: "1.52rem", fontWeight: 700, lineHeight: 1.12, color: EDITORIAL.ink }}
              >
                {e.nombre}
              </Typography>
              <Typography sx={{ fontSize: "0.79rem", color: EDITORIAL.inkSecondary, mt: 0.3 }}>
                {fmtNum(e.elevacion_m)} m de altitud · {fmtNum(e.poblacion)} hab.
              </Typography>
            </Box>

            <Box
              sx={{
                px: 1.25,
                py: 0.42,
                borderRadius: 99,
                bgcolor: badgeBg,
                color: badgeTextColor,
                fontSize: "0.76rem",
                fontWeight: 700,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              {badgeTexto}
            </Box>
          </Stack>

          {/* Estado sincronizado en Rebobinar 2025 */}
          {modo === "rebobinar" && st25 && estado25 && frame25 && (
            <Box
              sx={{
                mt: 1.25,
                pl: 1.5,
                py: 1,
                pr: 1.25,
                bgcolor: estado25.bg,
                borderLeft: `4px solid ${estado25.color}`,
                borderRadius: "0 8px 8px 0",
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="center" gap={1} flexWrap="wrap">
                <Typography sx={{ fontSize: "0.83rem", fontWeight: 700, color: estado25.textColor }}>
                  {estado25.tituloBanner}
                </Typography>
                {st25.early && st25.ventaja > 0 && (
                  <Box
                    className="num-tabular"
                    sx={{
                      px: 0.85,
                      py: 0.18,
                      borderRadius: 1,
                      bgcolor: "#EAB308",
                      color: "#111827",
                      fontSize: "0.74rem",
                      fontWeight: 800,
                    }}
                  >
                    +{st25.ventaja} sem. antes
                  </Box>
                )}
              </Stack>
              <Typography sx={{ fontSize: "0.79rem", color: EDITORIAL.ink, mt: 0.3 }}>
                {estado25.detalleBanner}
              </Typography>
            </Box>
          )}

          {/* Aviso transparente por reclasificación negativa 2026 */}
          {modo === "actual" && e.boletin_negativo && (
            <Box
              sx={{
                mt: 1.25,
                pl: 1.5,
                py: 0.9,
                pr: 1.25,
                bgcolor: "#F1F5F9",
                borderLeft: "4px solid #64748B",
                borderRadius: "0 8px 8px 0",
              }}
            >
              <Typography sx={{ fontSize: "0.79rem", color: EDITORIAL.ink }}>
                <b>Ajuste del boletín INS ({fmtNum(e.casos_boletin_publicado)} casos):</b> sin casos netos nuevos esta semana.
              </Typography>
            </Box>
          )}
        </Box>

        {/* Tira limpia de 3 cifras en español cotidiano */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
            gap: 1,
            p: 1.15,
            borderRadius: 1.75,
            bgcolor: EDITORIAL.subtleBg,
            border: `1px solid ${EDITORIAL.border}`,
          }}
        >
          {modo === "rebobinar" && st25 ? (
            <>
              <Box>
                <Typography sx={{ fontSize: "0.72rem", color: EDITORIAL.inkSecondary }}>Casos reales</Typography>
                <Typography className="num-tabular" sx={{ fontSize: "1.38rem", fontWeight: 700, color: EDITORIAL.ink, mt: 0.1 }}>
                  {fmtNum(st25.y)}
                </Typography>
                <Typography className="num-tabular" sx={{ fontSize: "0.71rem", color: EDITORIAL.inkMuted }}>
                  umbral: {fmtNum(st25.u)}
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.72rem", color: EDITORIAL.inkSecondary }}>Estimado +4s</Typography>
                <Typography className="num-tabular" sx={{ fontSize: "1.38rem", fontWeight: 700, color: "#2563EB", mt: 0.1 }}>
                  {fmtNum(st25.p4_fut)}
                </Typography>
                <Typography className="num-tabular" sx={{ fontSize: "0.71rem", color: EDITORIAL.inkMuted }}>
                  {fmtNum(st25.lo80)}–{fmtNum(st25.hi80)}
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.72rem", color: EDITORIAL.inkSecondary }}>Hospitalizados</Typography>
                <Typography className="num-tabular" sx={{ fontSize: "1.38rem", fontWeight: 700, color: EDITORIAL.ink, mt: 0.1 }}>
                  {fmtNum(st25.hosp)}
                </Typography>
                <Typography className="num-tabular" sx={{ fontSize: "0.71rem", color: EDITORIAL.inkMuted }}>
                  {fmtNum(st25.mun)} municipios
                </Typography>
              </Box>
            </>
          ) : (
            <>
              <Box>
                <Typography sx={{ fontSize: "0.72rem", color: EDITORIAL.inkSecondary }}>Esta semana</Typography>
                <Typography className="num-tabular" sx={{ fontSize: "1.38rem", fontWeight: 700, color: EDITORIAL.ink, mt: 0.1 }}>
                  {fmtNum(e.casos)}
                </Typography>
                <Typography className="num-tabular" sx={{ fontSize: "0.71rem", color: EDITORIAL.inkMuted }}>
                  {e.racha_epidemia > 0 ? `${e.racha_epidemia} sem. en brote` : `umbral: ${fmtNum(e.umbral_p90)}`}
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.72rem", color: EDITORIAL.inkSecondary }}>En 4 semanas</Typography>
                <Typography className="num-tabular" sx={{ fontSize: "1.38rem", fontWeight: 700, color: EDITORIAL.petrol, mt: 0.1 }}>
                  {fmtNum(pron4?.y)}
                </Typography>
                <Typography
                  className="num-tabular"
                  sx={{
                    fontSize: "0.71rem",
                    fontWeight: 600,
                    color: delta4?.startsWith("↑") ? "#B91C1C" : delta4?.startsWith("↓") ? "#15803D" : EDITORIAL.inkMuted,
                  }}
                >
                  {delta4 ?? "sin proyección"}
                </Typography>
              </Box>
              <Box>
                <Typography sx={{ fontSize: "0.72rem", color: EDITORIAL.inkSecondary }}>En 8 semanas</Typography>
                <Typography className="num-tabular" sx={{ fontSize: "1.38rem", fontWeight: 700, color: EDITORIAL.ink, mt: 0.1 }}>
                  {fmtNum(pron8?.y)}
                </Typography>
                <Typography
                  className="num-tabular"
                  sx={{
                    fontSize: "0.71rem",
                    fontWeight: 600,
                    color: delta8?.startsWith("↑") ? "#B91C1C" : delta8?.startsWith("↓") ? "#15803D" : EDITORIAL.inkMuted,
                  }}
                >
                  {delta8 ?? "sin proyección"}
                </Typography>
              </Box>
            </>
          )}
        </Box>

        {/* Pestañas internas para explorar sin sobrecargar texto */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            p: 0.4,
            borderRadius: 1.5,
            bgcolor: EDITORIAL.gisBg,
            border: `1px solid ${EDITORIAL.border}`,
          }}
        >
          {(
            [
              { id: "pronostico", label: modo === "rebobinar" ? "Curva 2025" : "Pronóstico y alerta" },
              { id: "entorno", label: "Clima y hospitales" },
            ] as const
          ).map((t) => {
            const activa = subTab === t.id;
            return (
              <ButtonBase
                key={t.id}
                onClick={() => setSubTab(t.id)}
                sx={{
                  py: 0.65,
                  borderRadius: 1.15,
                  fontSize: "0.8rem",
                  fontWeight: activa ? 700 : 500,
                  bgcolor: activa ? EDITORIAL.white : "transparent",
                  color: activa ? EDITORIAL.petrol : EDITORIAL.inkSecondary,
                  boxShadow: activa ? "0 1px 4px rgba(0,0,0,0.08)" : "none",
                  transition: "all 140ms ease",
                }}
              >
                {t.label}
              </ButtonBase>
            );
          })}
        </Box>

        {/* PESTAÑA 1: Gráfica interactiva + Riesgo visual */}
        {subTab === "pronostico" ? (
          <Stack spacing={1.75}>
            <Box>
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.75} gap={1} flexWrap="wrap">
                <Typography sx={{ fontSize: "0.82rem", fontWeight: 700, color: EDITORIAL.ink }}>
                  {modo === "rebobinar" ? "Evolución real vs pronóstico" : "Evolución y proyección"}
                </Typography>

                {modo === "actual" && (
                  <Stack direction="row" spacing={0.5}>
                    {[
                      { label: "Zonas INS", activo: mostrarCanal, onClick: () => setMostrarCanal((v) => !v) },
                      { label: "Rango", activo: mostrarBandas, onClick: () => setMostrarBandas((v) => !v) },
                    ].map((pill) => (
                      <ButtonBase
                        key={pill.label}
                        onClick={pill.onClick}
                        sx={{
                          px: 0.85,
                          py: 0.25,
                          borderRadius: 99,
                          fontSize: "0.71rem",
                          fontWeight: 600,
                          bgcolor: pill.activo ? EDITORIAL.petrolSoft : EDITORIAL.subtleBg,
                          color: pill.activo ? EDITORIAL.petrol : EDITORIAL.inkMuted,
                          border: "1px solid",
                          borderColor: pill.activo ? "#9CC2C9" : EDITORIAL.border,
                        }}
                      >
                        {pill.label}
                      </ButtonBase>
                    ))}
                  </Stack>
                )}
              </Stack>

              <CanalPronosticoChart
                entidad={e}
                modo={modo}
                rebobinar={rebobinar}
                semanaIdx2025={semanaIdx2025}
                height={216}
                mostrarCanal={mostrarCanal}
                mostrarBandas={mostrarBandas}
              />
            </Box>

            {/* Tarjeta visual de alerta temprana (sin sobrecarga de texto) */}
            {modo === "actual" && (
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 1.75,
                  bgcolor: tamizaje.bg,
                  border: `1px solid ${tamizaje.border}`,
                }}
              >
                <Stack direction="row" alignItems="center" spacing={0.8}>
                  <IconifyIcon icon={tamizaje.icono} fontSize={18} sx={{ color: tamizaje.textColor }} />
                  <Typography sx={{ fontSize: "0.84rem", fontWeight: 700, color: EDITORIAL.ink }}>
                    {tamizaje.etiqueta}
                  </Typography>
                </Stack>
                <Typography sx={{ fontSize: "0.79rem", color: EDITORIAL.inkSecondary, mt: 0.4, lineHeight: 1.45 }}>
                  {tamizaje.descripcion}
                </Typography>

                {/* Barras visuales de probabilidad en 4 y 8 semanas */}
                <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1.25, mt: 1.25 }}>
                  {[
                    { titulo: "Riesgo en 4 sem.", val: e.prob_alerta_4, color: ALERTA_COLOR[e.alerta_4] },
                    { titulo: "Riesgo en 8 sem.", val: e.prob_alerta_8, color: ALERTA_COLOR[e.alerta_8] },
                  ].map((item) => (
                    <Box key={item.titulo}>
                      <Stack direction="row" justifyContent="space-between" alignItems="baseline" mb={0.35}>
                        <Typography sx={{ fontSize: "0.73rem", color: EDITORIAL.inkSecondary }}>{item.titulo}</Typography>
                        <Typography className="num-tabular" sx={{ fontSize: "0.82rem", fontWeight: 700, color: item.color }}>
                          {fmtPct(item.val)}
                        </Typography>
                      </Stack>
                      <Box height={6} borderRadius={99} bgcolor="rgba(255,255,255,0.85)" overflow="hidden">
                        <Box
                          width={`${Math.min(100, Math.round((item.val ?? 0) * 100))}%`}
                          height="100%"
                          borderRadius={99}
                          bgcolor={item.color}
                        />
                      </Box>
                    </Box>
                  ))}
                </Box>
              </Box>
            )}
          </Stack>
        ) : (
          /* PESTAÑA 2: Clima para el mosquito + Presión hospitalaria (visual y amigable) */
          <Stack spacing={1.75}>
            <Box
              sx={{
                p: 1.5,
                borderRadius: 1.75,
                bgcolor: bioInfo.bg,
                border: `1px solid ${bioInfo.border}`,
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
                <Stack direction="row" alignItems="center" spacing={0.75}>
                  <IconifyIcon icon={bioInfo.icono} fontSize={18} sx={{ color: bioInfo.textColor }} />
                  <Typography sx={{ fontSize: "0.84rem", fontWeight: 700, color: EDITORIAL.ink }}>
                    Clima · {bioInfo.corto}
                  </Typography>
                </Stack>
                <Typography className="num-tabular" sx={{ fontSize: "1.05rem", fontWeight: 800, color: bioInfo.textColor }}>
                  {fmtDec(e.clima_bio.temp)} °C
                </Typography>
              </Stack>
              <Typography sx={{ fontSize: "0.79rem", color: EDITORIAL.inkSecondary, lineHeight: 1.45 }}>
                {bioInfo.largo}
              </Typography>

              <Stack spacing={1} mt={1.25}>
                <Box>
                  <Stack direction="row" justifyContent="space-between" mb={0.3}>
                    <Typography sx={{ fontSize: "0.74rem", color: EDITORIAL.inkSecondary }}>
                      Actividad del mosquito por temperatura
                    </Typography>
                    <Typography className="num-tabular" sx={{ fontSize: "0.78rem", fontWeight: 700, color: EDITORIAL.ink }}>
                      {r0Pct !== null ? `${r0Pct} %` : "—"}
                    </Typography>
                  </Stack>
                  <Box height={7} borderRadius={99} bgcolor="rgba(255,255,255,0.85)" overflow="hidden">
                    <Box
                      width={`${r0Pct ?? 0}%`}
                      height="100%"
                      borderRadius={99}
                      bgcolor={r0Pct !== null && r0Pct >= 65 ? "#DC2626" : r0Pct !== null && r0Pct >= 35 ? "#EAB308" : "#2563EB"}
                    />
                  </Box>
                </Box>

                {e.clima_bio.phiKx_necesario !== null && (
                  <Box>
                    <Stack direction="row" justifyContent="space-between" mb={0.3}>
                      <Typography sx={{ fontSize: "0.74rem", color: EDITORIAL.inkSecondary }}>
                        Control biológico necesario
                      </Typography>
                      <Typography className="num-tabular" sx={{ fontSize: "0.78rem", fontWeight: 700, color: bioInfo.textColor }}>
                        {fmtDec(e.clima_bio.phiKx_necesario, 1)} / 5,5 estándar
                      </Typography>
                    </Stack>
                    <Box height={7} borderRadius={99} bgcolor="rgba(255,255,255,0.85)" overflow="hidden">
                      <Box width={`${controlRefPct}%`} height="100%" borderRadius={99} bgcolor={bioInfo.color} />
                    </Box>
                  </Box>
                )}
              </Stack>
            </Box>

            <Box
              sx={{
                p: 1.5,
                borderRadius: 1.75,
                bgcolor: EDITORIAL.subtleBg,
                border: `1px solid ${EDITORIAL.border}`,
              }}
            >
              <Stack direction="row" justifyContent="space-between" alignItems="baseline" mb={0.75}>
                <Typography sx={{ fontSize: "0.84rem", fontWeight: 700, color: EDITORIAL.ink }}>
                  Presión en hospitales
                </Typography>
                <Typography className="num-tabular" sx={{ fontSize: "0.85rem", fontWeight: 700, color: colorHospitalTexto(presion4) }}>
                  {presion4 !== null ? `${fmtDec(presion4)} / 100 camas` : "Sin proyección"}
                </Typography>
              </Stack>
              <Box height={8} borderRadius={99} bgcolor="#E6E3DC" overflow="hidden">
                <Box
                  width={`${presionPctBar}%`}
                  height="100%"
                  borderRadius={99}
                  bgcolor={colorHospital(presion4)}
                  sx={{ transition: "width 280ms var(--ease-out)" }}
                />
              </Box>
              <Box sx={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, mt: 1.25 }}>
                <Box sx={{ p: 0.9, borderRadius: 1.25, bgcolor: EDITORIAL.white, border: `1px solid ${EDITORIAL.border}` }}>
                  <Typography sx={{ fontSize: "0.69rem", color: EDITORIAL.inkMuted }}>Ingresos/sem.</Typography>
                  <Typography className="num-tabular" sx={{ fontSize: "1.02rem", fontWeight: 700, color: EDITORIAL.ink }}>
                    {fmtNum(e.hospital.ingresos_sem_t4)}
                  </Typography>
                </Box>
                <Box sx={{ p: 0.9, borderRadius: 1.25, bgcolor: EDITORIAL.white, border: `1px solid ${EDITORIAL.border}` }}>
                  <Typography sx={{ fontSize: "0.69rem", color: EDITORIAL.inkMuted }}>Hospitalizados</Typography>
                  <Typography className="num-tabular" sx={{ fontSize: "1.02rem", fontWeight: 700, color: EDITORIAL.ink }}>
                    {fmtPct(e.hospital.prop_hospitalizados, true)}
                  </Typography>
                </Box>
                <Box sx={{ p: 0.9, borderRadius: 1.25, bgcolor: EDITORIAL.white, border: `1px solid ${EDITORIAL.border}` }}>
                  <Typography sx={{ fontSize: "0.69rem", color: EDITORIAL.inkMuted }}>Graves 2025</Typography>
                  <Typography className="num-tabular" sx={{ fontSize: "1.02rem", fontWeight: 700, color: EDITORIAL.ink }}>
                    {fmtNum(e.hospital.dengue_grave_2025)}
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Stack>
        )}
      </Box>

      {/* Pie fijo siempre visible: acceso directo a Recomendaciones del depto + Simulador */}
      <Box
        sx={{
          p: 1.5,
          borderTop: `1px solid ${EDITORIAL.border}`,
          bgcolor: EDITORIAL.white,
          flexShrink: 0,
          display: "grid",
          gridTemplateColumns: "1.15fr 1fr",
          gap: 1,
        }}
      >
        <ButtonBase
          onClick={onVerRecomendaciones}
          sx={{
            py: 1.05,
            px: 1.35,
            borderRadius: 1.5,
            bgcolor: planRec.consejosExtra.length > 0 ? planRec.bg : EDITORIAL.petrolSoft,
            border: "1px solid",
            borderColor: planRec.consejosExtra.length > 0 ? planRec.color : "#9CC2C9",
            color: planRec.consejosExtra.length > 0 ? planRec.textColor : EDITORIAL.petrolDark,
            fontSize: "0.8rem",
            fontWeight: 700,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 0.65,
            transition: "transform 120ms ease, filter 140ms ease",
            "&:hover": { filter: "brightness(0.97)" },
          }}
        >
          <IconifyIcon icon="ic:round-health-and-safety" fontSize={17} />
          Consejos ({totalConsejos})
        </ButtonBase>

        <ButtonBase
          onClick={() => onSimularConEntidad(e)}
          sx={{
            py: 1.05,
            px: 1.35,
            borderRadius: 1.5,
            bgcolor: EDITORIAL.petrol,
            color: "#FFFFFF",
            fontSize: "0.8rem",
            fontWeight: 600,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 0.65,
            transition: "background-color 150ms ease",
            "&:hover": { bgcolor: EDITORIAL.petrolDark },
          }}
        >
          <IconifyIcon icon="ic:round-science" fontSize={17} />
          Simulador →
        </ButtonBase>
      </Box>
    </Box>
  );
};

export default InspectorDepartamental;
