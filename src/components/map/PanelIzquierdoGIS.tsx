import { useMemo } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";
import ButtonBase from "@mui/material/ButtonBase";
import IconifyIcon from "components/base/IconifyIcon";
import { departamentos, observatorio } from "data/observatorioData";
import type { Frame2025 } from "types/observatorio";
import {
  CANAL_INS,
  CAPAS_MAPA,
  EDITORIAL,
  SEMAFORO_BIO,
  ZONAS_ORDEN,
  fmtDec,
  fmtNum,
  type CapaMapa,
} from "lib/themeTokens";

interface PanelIzquierdoGISProps {
  modo: "actual" | "rebobinar";
  capa: CapaMapa;
  onCapa: (c: CapaMapa) => void;
  opacidad: number;
  onOpacidad: (v: number) => void;
  frame25?: Frame2025 | null;
}

const PanelIzquierdoGIS = ({
  modo,
  capa,
  onCapa,
  opacidad,
  onOpacidad,
  frame25,
}: PanelIzquierdoGISProps) => {
  const resumen = useMemo(() => {
    const ep = departamentos.filter((e) => e.sit === "epidemia").length;
    const al = departamentos.filter((e) => e.sit === "alarma").length;
    const tam = observatorio.entidades.filter((e) => e.tamizaje_8 === "aviso_criaderos").length;
    const bio = observatorio.entidades.filter((e) => e.clima_bio.semaforo === "control de referencia insuficiente").length;
    const casos = observatorio.entidades.reduce((acc, e) => acc + (e.casos ?? 0), 0);
    return { ep, al, tam, bio, casos };
  }, []);

  return (
    <Box
      component="aside"
      aria-label="Panel de capas y resumen nacional"
      sx={{
        width: { xs: "100%", lg: 286, xl: 304 },
        height: "100%",
        bgcolor: EDITORIAL.gisBg,
        borderRight: { xs: "none", lg: `1px solid ${EDITORIAL.border}` },
        borderBottom: { xs: `1px solid ${EDITORIAL.border}`, lg: "none" },
        display: "flex",
        flexDirection: "column",
        overflowY: "auto",
        p: 1.4,
        gap: 1.3,
        flexShrink: 0,
      }}
    >
      {/* Bloque 1: Resumen Nacional clicable (Mapa Vivo) o Ventaja Ganada (Rebobinar 2025) */}
      {modo === "actual" ? (
        <Box sx={{ flexShrink: 0, bgcolor: EDITORIAL.white, border: `1px solid ${EDITORIAL.border}`, borderRadius: 2, overflow: "hidden" }}>
          <Box sx={{ px: 1.5, py: 0.85, bgcolor: EDITORIAL.petrolHeader, color: "#FFFFFF", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, letterSpacing: "0.02em" }}>
              Resumen Nacional · Sem. {observatorio.num_semana}
            </Typography>
          </Box>
          <Box sx={{ p: 1.25, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 0.9 }}>
            {(
              [
                { label: "En epidemia", val: `${resumen.ep}/32`, sub: `+${resumen.al} en alarma`, accent: "#DC2626", bg: "#FEF2F2", targetCapa: "canal" as CapaMapa },
                { label: "Alertas nuevas", val: `${resumen.tam}`, sub: "revisar criaderos", accent: "#EAB308", bg: "#FEFCE8", targetCapa: "tamizaje" as CapaMapa },
                { label: "Clima crítico", val: `${resumen.bio}/37`, sub: "calor favorable", accent: "#2A6472", bg: "#EAF2F3", targetCapa: "biologico" as CapaMapa },
                { label: "Casos semana", val: fmtNum(resumen.casos), sub: "ver pronóstico 8s", accent: "#2563EB", bg: "#EFF6FF", targetCapa: "canal8" as CapaMapa },
              ]
            ).map((k) => {
              const activa = capa === k.targetCapa;
              return (
                <ButtonBase
                  key={k.label}
                  onClick={() => onCapa(k.targetCapa)}
                  sx={{
                    p: 0.95,
                    borderRadius: 1.25,
                    bgcolor: k.bg,
                    borderLeft: `3.5px solid ${k.accent}`,
                    outline: activa ? `1.5px solid ${k.accent}` : "1px solid transparent",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    textAlign: "left",
                    transition: "transform 120ms ease, box-shadow 120ms ease",
                    "&:hover": { transform: "translateY(-1px)", boxShadow: "0 3px 10px rgba(0,0,0,0.08)" },
                  }}
                >
                  <Typography sx={{ fontSize: "0.69rem", fontWeight: 600, color: EDITORIAL.inkSecondary }}>{k.label}</Typography>
                  <Typography className="num-tabular" sx={{ fontSize: "1.12rem", fontWeight: 700, color: EDITORIAL.ink, lineHeight: 1.15, mt: 0.15 }}>
                    {k.val}
                  </Typography>
                  <Typography sx={{ fontSize: "0.66rem", color: EDITORIAL.inkMuted }}>{k.sub}</Typography>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>
      ) : (
        frame25 && (
          <Box sx={{ flexShrink: 0, bgcolor: EDITORIAL.white, border: `1px solid ${EDITORIAL.border}`, borderRadius: 2, overflow: "hidden" }}>
            <Box sx={{ px: 1.5, py: 0.85, bgcolor: EDITORIAL.petrol, color: "#FFFFFF" }}>
              <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, letterSpacing: "0.02em" }}>
                Año 2025 · Semana {String(frame25.num_semana).padStart(2, "0")}
              </Typography>
            </Box>
            <Box sx={{ p: 1.35, display: "flex", flexDirection: "column", gap: 1.1 }}>
              <Box
                sx={{
                  p: 1.2,
                  borderRadius: 1.5,
                  bgcolor: "#FEFCE8",
                  borderLeft: "4px solid #EAB308",
                }}
              >
                <Typography sx={{ fontSize: "0.71rem", fontWeight: 700, textTransform: "uppercase", color: "#854D0E" }}>
                  Anticipación ganada
                </Typography>
                <Stack direction="row" alignItems="baseline" spacing={0.75} mt={0.25}>
                  <Typography className="num-tabular" sx={{ fontSize: "1.9rem", fontWeight: 800, color: "#111827", lineHeight: 1 }}>
                    +{fmtDec(frame25.ventaja_media_semanas, 1)}
                  </Typography>
                  <Typography sx={{ fontSize: "0.84rem", fontWeight: 700, color: "#854D0E" }}>
                    semanas antes
                  </Typography>
                </Stack>
                <Typography sx={{ fontSize: "0.76rem", color: EDITORIAL.inkSecondary, mt: 0.5 }}>
                  Sistema reactivo actual: <b style={{ color: "#DC2626" }}>0,0 sem.</b>
                </Typography>
                <Typography sx={{ fontSize: "0.76rem", color: EDITORIAL.inkSecondary, mt: 0.15 }}>
                  Brotes avisados a tiempo:{" "}
                  <b style={{ color: "#15803D" }}>
                    {frame25.episodios_anticipados} de {frame25.episodios_acumulados}
                  </b>
                </Typography>
              </Box>

              <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
                <Box sx={{ p: 1.05, borderRadius: 1.25, bgcolor: "#FEFCE8", borderLeft: "3.5px solid #EAB308" }}>
                  <Typography sx={{ fontSize: "0.7rem", fontWeight: 600, color: "#854D0E" }}>Alerta temprana</Typography>
                  <Typography className="num-tabular" sx={{ fontSize: "1.28rem", fontWeight: 700, color: "#111827" }}>
                    {frame25.en_alerta_temprana}
                  </Typography>
                  <Typography sx={{ fontSize: "0.68rem", color: EDITORIAL.inkSecondary }}>aviso anticipado</Typography>
                </Box>
                <Box sx={{ p: 1.05, borderRadius: 1.25, bgcolor: "#FEF2F2", borderLeft: "3.5px solid #DC2626" }}>
                  <Typography sx={{ fontSize: "0.7rem", fontWeight: 600, color: "#B91C1C" }}>En brote activo</Typography>
                  <Typography className="num-tabular" sx={{ fontSize: "1.28rem", fontWeight: 700, color: EDITORIAL.ink }}>
                    {frame25.en_brote_p90}
                  </Typography>
                  <Typography sx={{ fontSize: "0.68rem", color: EDITORIAL.inkSecondary }}>casos altos</Typography>
                </Box>
              </Box>
            </Box>
          </Box>
        )
      )}

      {/* Bloque 2: Capas Disponibles (estilo lista CAEM) — solo en Mapa Vivo */}
      {modo === "actual" && (
        <Box sx={{ flexShrink: 0, bgcolor: EDITORIAL.white, border: `1px solid ${EDITORIAL.border}`, borderRadius: 2, overflow: "hidden" }}>
          <Box sx={{ px: 1.5, py: 0.8, bgcolor: EDITORIAL.subtleBg, borderBottom: `1px solid ${EDITORIAL.border}` }}>
            <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: EDITORIAL.petrol, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Capas Disponibles
            </Typography>
          </Box>
          <Stack spacing={0.25} p={0.9}>
            {(Object.keys(CAPAS_MAPA) as CapaMapa[]).map((c) => {
              const activa = capa === c;
              return (
                <ButtonBase
                  key={c}
                  onClick={() => onCapa(c)}
                  sx={{
                    width: "100%",
                    px: 1.15,
                    py: 0.65,
                    borderRadius: 1.25,
                    justifyContent: "flex-start",
                    gap: 0.9,
                    bgcolor: activa ? EDITORIAL.petrolSoft : "transparent",
                    border: "1px solid",
                    borderColor: activa ? "#9CC2C9" : "transparent",
                    color: activa ? EDITORIAL.petrolDark : EDITORIAL.ink,
                    textAlign: "left",
                    "&:hover": { bgcolor: activa ? EDITORIAL.petrolSoft : EDITORIAL.subtleBg },
                  }}
                >
                  <IconifyIcon
                    icon={activa ? "ic:round-radio-button-checked" : "ic:round-radio-button-unchecked"}
                    fontSize={16}
                    sx={{ color: activa ? EDITORIAL.petrol : EDITORIAL.inkMuted, flexShrink: 0 }}
                  />
                  <Typography sx={{ fontSize: "0.8rem", fontWeight: activa ? 700 : 500 }}>
                    {CAPAS_MAPA[c].corto}
                  </Typography>
                </ButtonBase>
              );
            })}
          </Stack>
        </Box>
      )}

      {/* Bloque 3: Leyenda oficial INS / OPS + Control de Transparencia estilo CAEM */}
      <Box sx={{ flexShrink: 0, bgcolor: EDITORIAL.white, border: `1px solid ${EDITORIAL.border}`, borderRadius: 2, p: 1.4 }}>
        <Typography sx={{ fontSize: "0.74rem", fontWeight: 700, color: EDITORIAL.petrol, textTransform: "uppercase", letterSpacing: "0.05em", mb: 0.95 }}>
          {modo === "rebobinar" ? "Simbología 2025" : "Leyenda · Estándar INS / OPS"}
        </Typography>

        {modo === "rebobinar" ? (
          <Stack spacing={0.75}>
            {[
              { color: "#EAB308", rayado: true, label: "Alerta temprana (aviso anticipado)" },
              { color: "#DC2626", rayado: true, label: "Brote activo confirmado" },
              { color: "#16A34A", rayado: false, label: "Seguridad (esperado)" },
              { color: "#2563EB", rayado: false, label: "Éxito (casos bajos)" },
            ].map((it) => (
              <Stack key={it.label} direction="row" alignItems="center" spacing={1}>
                <Box
                  width={15}
                  height={15}
                  borderRadius={0.6}
                  flexShrink={0}
                  sx={{
                    bgcolor: it.color,
                    backgroundImage: it.rayado
                      ? "repeating-linear-gradient(-45deg, transparent, transparent 2px, rgba(255,255,255,0.5) 2px, rgba(255,255,255,0.5) 3.5px)"
                      : "none",
                    border: "1px solid rgba(0,0,0,0.14)",
                  }}
                />
                <Typography sx={{ fontSize: "0.78rem", color: EDITORIAL.inkSecondary }}>{it.label}</Typography>
              </Stack>
            ))}
          </Stack>
        ) : capa === "canal" || capa === "canal8" ? (
          <Stack spacing={0.75}>
            {ZONAS_ORDEN.map((z) => {
              const rayado = z === "epidemia" || z === "alarma";
              return (
                <Stack key={z} direction="row" alignItems="center" spacing={1}>
                  <Box
                    width={15}
                    height={15}
                    borderRadius={0.6}
                    flexShrink={0}
                    sx={{
                      bgcolor: CANAL_INS[z].color,
                      backgroundImage: rayado
                        ? "repeating-linear-gradient(-45deg, transparent, transparent 2px, rgba(255,255,255,0.5) 2px, rgba(255,255,255,0.5) 3.5px)"
                        : "none",
                      border: "1px solid rgba(0,0,0,0.14)",
                    }}
                  />
                  <Typography sx={{ fontSize: "0.79rem", color: EDITORIAL.inkSecondary }}>
                    <b style={{ color: EDITORIAL.ink }}>{CANAL_INS[z].corto}</b> ·{" "}
                    {z === "epidemia" ? "Brote" : z === "alarma" ? "Alerta" : z === "seguridad" ? "Esperado" : "Bajo"}
                  </Typography>
                </Stack>
              );
            })}
            <Stack direction="row" alignItems="center" spacing={1}>
              <Box width={15} height={15} borderRadius={0.6} bgcolor={EDITORIAL.sinDatos} flexShrink={0} />
              <Typography sx={{ fontSize: "0.78rem", color: EDITORIAL.inkMuted }}>Sin reporte neto (ajuste INS)</Typography>
            </Stack>
          </Stack>
        ) : capa === "tamizaje" ? (
          <Stack spacing={0.75}>
            {[
              { color: "#DC2626", label: "Brote activo / Epidemia INS" },
              { color: "#EAB308", label: "Alerta temprana (revisar criaderos)" },
              { color: "#16A34A", label: "Sin señal de brote nuevo" },
              { color: "#64748B", label: "Sin reporte neto (ajuste INS)" },
            ].map((it) => (
              <Stack key={it.label} direction="row" alignItems="center" spacing={1}>
                <Box width={14} height={14} borderRadius="50%" bgcolor={it.color} flexShrink={0} />
                <Typography sx={{ fontSize: "0.79rem", color: EDITORIAL.inkSecondary }}>{it.label}</Typography>
              </Stack>
            ))}
          </Stack>
        ) : capa === "biologico" ? (
          <Stack spacing={0.75}>
            {(
              [
                "control de referencia insuficiente",
                "control de referencia suficiente",
                "fuera del rango del paper",
              ] as const
            ).map((k) => (
              <Stack key={k} direction="row" alignItems="center" spacing={1}>
                <Box width={14} height={14} borderRadius="50%" bgcolor={SEMAFORO_BIO[k].color} flexShrink={0} />
                <Typography sx={{ fontSize: "0.79rem", color: EDITORIAL.inkSecondary }}>
                  {SEMAFORO_BIO[k].corto}
                </Typography>
              </Stack>
            ))}
          </Stack>
        ) : (
          <Box>
            <Box display="flex" height={10} borderRadius={99} overflow="hidden" mb={0.6}>
              {["#2563EB", "#16A34A", "#EAB308", "#EA580C", "#DC2626"].map((c) => (
                <Box key={c} flex={1} bgcolor={c} />
              ))}
            </Box>
            <Typography className="num-tabular" sx={{ fontSize: "0.76rem", color: EDITORIAL.inkSecondary }}>
              &lt;0,8 · 2 · 5 · ≥10 ingresos / 100 camas
            </Typography>
          </Box>
        )}

        {/* Slider de Transparencia estilo tarjeta CAEM */}
        <Box sx={{ mt: 1.75, pt: 1.5, borderTop: `1px solid ${EDITORIAL.border}` }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Stack direction="row" alignItems="center" spacing={0.6}>
              <IconifyIcon icon="ic:round-opacity" fontSize={16} sx={{ color: EDITORIAL.petrol }} />
              <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, color: EDITORIAL.ink }}>
                Transparencia de capa
              </Typography>
            </Stack>
            <Typography className="num-tabular" sx={{ fontSize: "0.78rem", fontWeight: 700, color: EDITORIAL.petrol }}>
              {Math.round(opacidad * 100)} %
            </Typography>
          </Stack>
          <Slider
            size="small"
            min={0.15}
            max={0.9}
            step={0.05}
            value={opacidad}
            onChange={(_, v) => onOpacidad(v as number)}
            aria-label="Opacidad de capa sobre satélite"
            sx={{
              color: EDITORIAL.petrol,
              py: 0.75,
              "& .MuiSlider-thumb": { width: 14, height: 14, bgcolor: EDITORIAL.petrol },
              "& .MuiSlider-rail": { bgcolor: "#D8D4CC" },
            }}
          />
          <Typography sx={{ fontSize: "0.72rem", color: EDITORIAL.inkMuted, mt: -0.4 }}>
            Ajusta para ver más textura satelital real de Colombia.
          </Typography>
        </Box>
      </Box>
    </Box>
  );
};

export default PanelIzquierdoGIS;
