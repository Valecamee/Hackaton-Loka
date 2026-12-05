import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";
import ButtonBase from "@mui/material/ButtonBase";
import IconifyIcon from "components/base/IconifyIcon";
import type { DatosRebobinar2025, MomentoClave2025 } from "types/observatorio";
import { EDITORIAL, fmtNum } from "lib/themeTokens";

interface DockRebobinar2025Props {
  datos: DatosRebobinar2025;
  semanaIdx: number;
  onCambiarSemana: (idx: number) => void;
  reproduciendo: boolean;
  onTogglePlay: () => void;
  velocidad: number;
  onVelocidad: (v: number) => void;
  momentoActivo: MomentoClave2025 | null;
  onSaltarMomento: (m: MomentoClave2025) => void;
}

const VELOCIDADES = [0.5, 1, 2, 4];

const DockRebobinar2025 = ({
  datos,
  semanaIdx,
  onCambiarSemana,
  reproduciendo,
  onTogglePlay,
  velocidad,
  onVelocidad,
  momentoActivo,
  onSaltarMomento,
}: DockRebobinar2025Props) => {
  const frames = datos.frames;
  const actual = frames[semanaIdx];
  const maxCasos = Math.max(1, ...frames.map((f) => Math.max(f.total_real, f.total_pred_h4)));

  const puntosReal = frames
    .map((f, i) => `${(i / (frames.length - 1)) * 100},${100 - (f.total_real / maxCasos) * 86}`)
    .join(" ");
  const puntosPred = frames
    .map((f, i) => `${(i / (frames.length - 1)) * 100},${100 - (f.total_pred_h4 / maxCasos) * 86}`)
    .join(" ");

  return (
    <Box
      sx={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom: 16,
        zIndex: 20,
        bgcolor: "rgba(255, 255, 255, 0.97)",
        backdropFilter: "blur(12px)",
        border: `1px solid ${EDITORIAL.borderStrong}`,
        borderRadius: 3,
        boxShadow: "0 14px 36px rgba(0, 0, 0, 0.28)",
        px: 2,
        py: 1.35,
        display: "flex",
        flexDirection: "column",
        gap: 1,
      }}
    >
      {/* Fila superior: botones de salto rápido a brotes clave */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={0.75}>
        <Stack direction="row" alignItems="center" spacing={0.65} flexWrap="wrap" useFlexGap>
          <Typography sx={{ fontSize: "0.75rem", fontWeight: 700, color: EDITORIAL.petrol, mr: 0.35 }}>
            Ver brotes clave:
          </Typography>
          {datos.momentos_clave.map((m) => {
            const esActivo =
              momentoActivo?.entidad_id === m.entidad_id && momentoActivo?.idx_salto === m.idx_salto;
            return (
              <ButtonBase
                key={`${m.entidad_id}-${m.semana_aviso}`}
                onClick={() => onSaltarMomento(m)}
                sx={{
                  px: 1.15,
                  py: 0.4,
                  borderRadius: 99,
                  fontSize: "0.76rem",
                  fontWeight: esActivo ? 700 : 600,
                  bgcolor: esActivo ? "#EAB308" : EDITORIAL.gisBg,
                  color: esActivo ? "#111827" : EDITORIAL.ink,
                  border: "1.5px solid",
                  borderColor: esActivo ? "#CA8A04" : EDITORIAL.borderStrong,
                  transition: "all 140ms ease",
                  "&:hover": {
                    bgcolor: esActivo ? "#EAB308" : EDITORIAL.petrolSoft,
                    borderColor: esActivo ? "#CA8A04" : EDITORIAL.petrol,
                  },
                  "&:focus-visible": {
                    outline: `2px solid ${EDITORIAL.petrol}`,
                    outlineOffset: 1,
                  },
                }}
              >
                {m.nombre}
                <Box component="span" className="num-tabular" sx={{ ml: 0.5, fontWeight: 800, color: esActivo ? "#111827" : "#854D0E" }}>
                  +{m.ventaja_semanas}s
                </Box>
              </ButtonBase>
            );
          })}
        </Stack>

        {momentoActivo && (
          <Typography sx={{ fontSize: "0.75rem", color: EDITORIAL.inkSecondary }}>
            <b style={{ color: EDITORIAL.ink }}>{momentoActivo.nombre}:</b> {momentoActivo.resumen}
          </Typography>
        )}
      </Stack>

      {/* Fila inferior: Play/Pause, velocidad, scrubber con sparkline y telemetría nacional */}
      <Stack direction="row" alignItems="center" spacing={1.5}>
        <ButtonBase
          onClick={onTogglePlay}
          aria-label={reproduciendo ? "Pausar reproducción 2025" : "Reproducir año 2025"}
          sx={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            bgcolor: reproduciendo ? "#DC2626" : EDITORIAL.petrol,
            color: "#FFFFFF",
            flexShrink: 0,
            transition: "transform 120ms ease, background-color 140ms ease",
            "&:hover": { bgcolor: reproduciendo ? "#B91C1C" : EDITORIAL.petrolDark },
            "&:active": { transform: "scale(0.95)" },
          }}
        >
          <IconifyIcon icon={reproduciendo ? "ic:round-pause" : "ic:round-play-arrow"} fontSize={23} />
        </ButtonBase>

        <Stack
          direction="row"
          sx={{
            display: { xs: "none", sm: "flex" },
            border: `1px solid ${EDITORIAL.borderStrong}`,
            borderRadius: 1.5,
            overflow: "hidden",
          }}
        >
          {VELOCIDADES.map((v) => {
            const activa = velocidad === v;
            return (
              <ButtonBase
                key={v}
                onClick={() => onVelocidad(v)}
                className="num-tabular"
                sx={{
                  px: 0.9,
                  py: 0.5,
                  fontSize: "0.75rem",
                  fontWeight: activa ? 700 : 500,
                  bgcolor: activa ? EDITORIAL.petrol : EDITORIAL.white,
                  color: activa ? "#FFFFFF" : EDITORIAL.inkSecondary,
                }}
              >
                {v}×
              </ButtonBase>
            );
          })}
        </Stack>

        <Box flex={1} minWidth={0} position="relative" pt={2.1}>
          <Box
            component="svg"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            sx={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: 24,
              pointerEvents: "none",
            }}
          >
            <polyline fill="none" stroke="#2563EB" strokeOpacity="0.65" strokeWidth="1.8" strokeDasharray="2 1.5" points={puntosPred} />
            <polyline fill="none" stroke={EDITORIAL.ink} strokeWidth="2.1" points={puntosReal} />
          </Box>
          <Slider
            size="small"
            min={0}
            max={frames.length - 1}
            step={1}
            value={semanaIdx}
            onChange={(_, val) => onCambiarSemana(val as number)}
            aria-label="Semana epidemiológica de 2025"
            sx={{
              color: EDITORIAL.petrol,
              py: 0.65,
              "& .MuiSlider-thumb": {
                width: 16,
                height: 16,
                bgcolor: EDITORIAL.petrol,
                border: "2px solid #FFFFFF",
                boxShadow: "0 1px 5px rgba(0,0,0,0.3)",
              },
              "& .MuiSlider-rail": { bgcolor: "#D8D4CC", height: 4 },
              "& .MuiSlider-track": { height: 4 },
            }}
          />
        </Box>

        <Box textAlign="right" flexShrink={0} minWidth={154}>
          <Typography className="num-tabular" sx={{ fontSize: "0.86rem", fontWeight: 700, color: EDITORIAL.ink, lineHeight: 1.15 }}>
            Semana {String(actual.num_semana).padStart(2, "0")} · 2025
          </Typography>
          <Typography className="num-tabular" sx={{ fontSize: "0.73rem", color: EDITORIAL.inkSecondary, mt: 0.2 }}>
            Reales <b style={{ color: EDITORIAL.ink }}>{fmtNum(actual.total_real)}</b> · Estim.{" "}
            <b style={{ color: "#2563EB" }}>{fmtNum(actual.total_pred_h4)}</b>
          </Typography>
        </Box>
      </Stack>
    </Box>
  );
};

export default DockRebobinar2025;
