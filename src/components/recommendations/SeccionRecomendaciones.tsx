import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonBase from "@mui/material/ButtonBase";
import Autocomplete from "@mui/material/Autocomplete";
import TextField from "@mui/material/TextField";
import InputAdornment from "@mui/material/InputAdornment";
import IconifyIcon from "components/base/IconifyIcon";
import { entidades } from "data/observatorioData";
import {
  FUENTES_PDF,
  SIGNOS_ALARMA_URGENCIAS,
  SINTOMAS_INICIALES,
  construirPlanTerritorial,
  tieneAlertaTemprana,
  type ConsejoDengue,
} from "data/recomendacionesPdf";
import type { EntidadObservatorio } from "types/observatorio";
import { CANAL_INS, EDITORIAL, fmtDec, fmtNum } from "lib/themeTokens";

interface SeccionRecomendacionesProps {
  entidad: EntidadObservatorio;
  onSeleccion: (id: string) => void;
  onIrAlMapa: () => void;
}

const opcionesOrdenadas = [...entidades].sort(
  (a, b) => a.tipo.localeCompare(b.tipo) || a.nombre.localeCompare(b.nombre, "es"),
);

const TarjetaConsejo = ({
  consejo,
  marcado,
  onToggle,
  destacado = false,
}: {
  consejo: ConsejoDengue;
  marcado: boolean;
  onToggle: () => void;
  destacado?: boolean;
}) => {
  const iconBg = marcado
    ? "#16A34A"
    : destacado
      ? "#FEF3C7"
      : consejo.categoria === "hogar"
        ? "#E0F2FE"
        : EDITORIAL.petrolSoft;
  const iconColor = marcado
    ? "#FFFFFF"
    : destacado
      ? "#92400E"
      : consejo.categoria === "hogar"
        ? "#0369A1"
        : EDITORIAL.petrol;

  return (
    <ButtonBase
      onClick={onToggle}
      sx={{
        p: 2,
        borderRadius: 2,
        bgcolor: marcado ? "#F0FDF4" : EDITORIAL.white,
        border: "1px solid",
        borderColor: marcado ? "#86EFAC" : destacado ? "#FDE047" : EDITORIAL.border,
        display: "flex",
        alignItems: "flex-start",
        gap: 1.5,
        textAlign: "left",
        width: "100%",
        height: "100%",
        transition: "transform 130ms ease, box-shadow 130ms ease, border-color 130ms ease",
        "&:hover": {
          transform: "translateY(-1px)",
          boxShadow: "0 6px 18px rgba(20, 61, 58, 0.08)",
          borderColor: marcado ? "#16A34A" : destacado ? "#EAB308" : EDITORIAL.petrolHeader,
        },
      }}
    >
      <Box
        sx={{
          width: 40,
          height: 40,
          borderRadius: 1.5,
          bgcolor: iconBg,
          color: iconColor,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
          transition: "all 150ms ease",
        }}
      >
        <IconifyIcon icon={marcado ? "ic:round-check" : consejo.icono} fontSize={21} />
      </Box>

      <Box flex={1} minWidth={0}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1}>
          <Typography
            sx={{
              fontSize: "0.92rem",
              fontWeight: 700,
              color: marcado ? "#15803D" : EDITORIAL.ink,
              textDecoration: marcado ? "line-through" : "none",
              lineHeight: 1.25,
            }}
          >
            {consejo.titulo}
          </Typography>
          {destacado && !marcado && (
            <Box
              sx={{
                px: 0.75,
                py: 0.15,
                borderRadius: 99,
                bgcolor: "#EAB308",
                color: "#111827",
                fontSize: "0.66rem",
                fontWeight: 800,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              Prioritario
            </Box>
          )}
        </Stack>
        <Typography sx={{ fontSize: "0.82rem", color: EDITORIAL.inkSecondary, mt: 0.45, lineHeight: 1.48 }}>
          {consejo.detalle}
        </Typography>
      </Box>
    </ButtonBase>
  );
};

const SeccionRecomendaciones = ({ entidad: e, onSeleccion, onIrAlMapa }: SeccionRecomendacionesProps) => {
  const [completados, setCompletados] = useState<Record<string, boolean>>({});

  const plan = useMemo(() => construirPlanTerritorial(e), [e]);

  const totalConsejos = plan.consejosExtra.length + plan.consejosBase.length;
  const todosIds = useMemo(
    () => [...plan.consejosExtra, ...plan.consejosBase].map((c) => `${e.id}:${c.id}`),
    [e.id, plan.consejosBase, plan.consejosExtra],
  );
  const hechos = todosIds.filter((k) => completados[k]).length;
  const pctHechos = totalConsejos > 0 ? Math.round((hechos / totalConsejos) * 100) : 0;

  const toggleConsejo = (id: string) => {
    const key = `${e.id}:${id}`;
    setCompletados((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const zonaInfo = e.sit ? CANAL_INS[e.sit] : null;

  return (
    <Box component="section" className="section-enter" sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {/* Cabecera editorial + selector de cualquiera de los 37 territorios */}
      <Stack
        direction={{ xs: "column", lg: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", lg: "flex-end" }}
        gap={2.5}
      >
        <Box maxWidth={700}>
          <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: EDITORIAL.petrolHeader }}>
            Guía preventiva personalizada · 37 entidades territoriales
          </Typography>
          <Typography className="font-editorial" sx={{ fontSize: { xs: "1.8rem", md: "2.35rem" }, fontWeight: 600, color: EDITORIAL.ink, lineHeight: 1.12, mt: 0.4 }}>
            Recomendaciones contra el dengue
          </Typography>
          <Typography sx={{ fontSize: "0.95rem", color: EDITORIAL.inkSecondary, mt: 0.6 }}>
            Elige cualquier departamento para ver su plan de cuidado. En territorios con <b>alerta temprana</b> o <b>brote</b> se activan consejos extra prioritarios.
          </Typography>
        </Box>

        <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25} width={{ xs: "100%", lg: "auto" }} alignItems={{ sm: "center" }}>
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
            sx={{ width: { xs: "100%", sm: 310 } }}
            renderOption={(props, option) => {
              const { key, ...rest } = props;
              const alerta = tieneAlertaTemprana(option);
              const dotColor = alerta
                ? "#EAB308"
                : option.sit
                  ? CANAL_INS[option.sit].color
                  : EDITORIAL.sinDatos;
              return (
                <Box
                  component="li"
                  key={key}
                  {...rest}
                  sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, fontSize: "0.85rem" }}
                >
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <Box width={8} height={8} borderRadius="50%" bgcolor={dotColor} flexShrink={0} />
                    <span>{option.nombre}</span>
                  </Stack>
                  {alerta && (
                    <Typography sx={{ fontSize: "0.7rem", fontWeight: 700, color: "#854D0E" }}>
                      Alerta
                    </Typography>
                  )}
                </Box>
              );
            }}
            renderInput={(params) => (
              <TextField
                {...params}
                placeholder="Buscar departamento o distrito…"
                sx={{
                  "& .MuiOutlinedInput-root": {
                    bgcolor: EDITORIAL.white,
                    fontSize: "0.86rem",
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
                        <IconifyIcon icon="ic:round-location-on" fontSize={18} sx={{ color: EDITORIAL.petrol }} />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            )}
          />

          <ButtonBase
            onClick={onIrAlMapa}
            sx={{
              px: 1.8,
              py: 1.05,
              borderRadius: 1.5,
              bgcolor: EDITORIAL.white,
              border: `1px solid ${EDITORIAL.borderStrong}`,
              color: EDITORIAL.petrol,
              fontSize: "0.84rem",
              fontWeight: 700,
              gap: 0.65,
              whiteSpace: "nowrap",
              "&:hover": { bgcolor: EDITORIAL.petrolSoft, borderColor: EDITORIAL.petrol },
            }}
          >
            <IconifyIcon icon="ic:round-map" fontSize={18} />
            Ver en el mapa
          </ButtonBase>
        </Stack>
      </Stack>

      {/* Banner dinámico del territorio seleccionado + progreso del checklist */}
      <Box
        sx={{
          bgcolor: plan.bg,
          border: `1px solid ${plan.border}`,
          borderLeft: `5px solid ${plan.color}`,
          borderRadius: 2,
          p: { xs: 2.25, md: 3 },
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1.5fr 1fr" },
          gap: 2.5,
          alignItems: "center",
        }}
      >
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap mb={0.75}>
            <Box
              sx={{
                px: 1.15,
                py: 0.3,
                borderRadius: 99,
                bgcolor: plan.color,
                color: plan.color === "#EAB308" ? "#111827" : "#FFFFFF",
                fontSize: "0.74rem",
                fontWeight: 800,
              }}
            >
              {plan.etiquetaNivel}
            </Box>
            {zonaInfo && (
              <Typography sx={{ fontSize: "0.78rem", color: EDITORIAL.inkSecondary, fontWeight: 600 }}>
                Estado INS: {zonaInfo.corto}
              </Typography>
            )}
            <Typography className="num-tabular" sx={{ fontSize: "0.78rem", color: EDITORIAL.inkSecondary }}>
              · {fmtNum(e.elevacion_m)} m s.n.m. · {fmtDec(e.clima_bio.temp)} °C
            </Typography>
          </Stack>

          <Typography className="font-editorial" sx={{ fontSize: { xs: "1.45rem", md: "1.75rem" }, fontWeight: 700, color: EDITORIAL.ink, lineHeight: 1.15 }}>
            {plan.tituloBanner}
          </Typography>
          <Typography sx={{ fontSize: "0.9rem", color: EDITORIAL.inkSecondary, mt: 0.55, lineHeight: 1.5 }}>
            {plan.subtituloBanner}
          </Typography>
        </Box>

        {/* Tarjeta interactiva de progreso personal */}
        <Box sx={{ bgcolor: EDITORIAL.white, border: `1px solid ${EDITORIAL.border}`, borderRadius: 2, p: 2 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="baseline" mb={0.6}>
            <Typography sx={{ fontSize: "0.8rem", fontWeight: 700, color: EDITORIAL.ink }}>
              Tu lista de cuidado en {e.nombre}
            </Typography>
            <Typography className="num-tabular" sx={{ fontSize: "0.88rem", fontWeight: 800, color: EDITORIAL.petrol }}>
              {hechos} / {totalConsejos}
            </Typography>
          </Stack>
          <Box height={9} borderRadius={99} bgcolor="#ECEAE4" overflow="hidden">
            <Box
              width={`${pctHechos}%`}
              height="100%"
              borderRadius={99}
              bgcolor={pctHechos === 100 ? "#16A34A" : EDITORIAL.petrol}
              sx={{ transition: "width 220ms ease" }}
            />
          </Box>
          <Typography sx={{ fontSize: "0.76rem", color: EDITORIAL.inkMuted, mt: 0.7 }}>
            {hechos === 0
              ? "Haz clic en cada tarjeta para ir marcando las acciones en tu hogar."
              : pctHechos === 100
                ? "¡Excelente! Completaste todas las acciones recomendadas."
                : `Llevas ${pctHechos} % completado. Sigue marcando tus acciones.`}
          </Typography>
        </Box>
      </Box>

      {/* BLOQUE EXTRA DESTACADO: Solo cuando el departamento tiene alerta temprana o brote/alarma */}
      {plan.consejosExtra.length > 0 && (
        <Box>
          <Stack direction="row" alignItems="center" justifyContent="space-between" flexWrap="wrap" gap={1} mb={1.5}>
            <Stack direction="row" alignItems="center" spacing={1}>
              <Box
                sx={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  bgcolor: "#EAB308",
                  color: "#111827",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <IconifyIcon icon="ic:round-priority-high" fontSize={18} />
              </Box>
              <Typography className="font-editorial" sx={{ fontSize: "1.3rem", fontWeight: 600, color: EDITORIAL.ink }}>
                Consejos adicionales por alerta activa en {e.nombre} ({plan.consejosExtra.length})
              </Typography>
            </Stack>
            <Typography sx={{ fontSize: "0.8rem", color: "#854D0E", fontWeight: 600 }}>
              Acciones reforzadas recomendadas esta semana
            </Typography>
          </Stack>

          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" }, gap: 2 }}>
            {plan.consejosExtra.map((c) => (
              <TarjetaConsejo
                key={c.id}
                consejo={c}
                destacado
                marcado={!!completados[`${e.id}:${c.id}`]}
                onToggle={() => toggleConsejo(c.id)}
              />
            ))}
          </Box>
        </Box>
      )}

      {/* BLOQUE BASE: Prevención esencial en todos los departamentos */}
      <Box>
        <Typography className="font-editorial" sx={{ fontSize: "1.3rem", fontWeight: 600, color: EDITORIAL.ink, mb: 0.35 }}>
          Medidas esenciales en casa y al salir ({plan.consejosBase.length})
        </Typography>
        <Typography sx={{ fontSize: "0.86rem", color: EDITORIAL.inkSecondary, mb: 1.75 }}>
          Hábitos cotidianos para eliminar criaderos y evitar picaduras en todo el país.
        </Typography>

        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2, 1fr)", lg: "repeat(3, 1fr)" }, gap: 2 }}>
          {plan.consejosBase.map((c) => (
            <TarjetaConsejo
              key={c.id}
              consejo={c}
              marcado={!!completados[`${e.id}:${c.id}`]}
              onToggle={() => toggleConsejo(c.id)}
            />
          ))}
        </Box>
      </Box>

      {/* Tarjeta visual: Síntomas vs Signos de Alarma (Urgencias) */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2.5 }}>
        <Box sx={{ bgcolor: EDITORIAL.white, border: `1px solid ${EDITORIAL.border}`, borderTop: "4px solid #EAB308", borderRadius: 2, p: 2.5 }}>
          <Stack direction="row" alignItems="center" spacing={1} mb={1.25}>
            <IconifyIcon icon="ic:round-thermostat" fontSize={22} sx={{ color: "#CA8A04" }} />
            <Typography className="font-editorial" sx={{ fontSize: "1.18rem", fontWeight: 600, color: EDITORIAL.ink }}>
              Síntomas iniciales de dengue
            </Typography>
          </Stack>
          <Stack spacing={0.85}>
            {SINTOMAS_INICIALES.map((s) => (
              <Stack key={s} direction="row" alignItems="center" spacing={1}>
                <Box width={7} height={7} borderRadius="50%" bgcolor="#EAB308" flexShrink={0} />
                <Typography sx={{ fontSize: "0.86rem", color: EDITORIAL.ink }}>{s}</Typography>
              </Stack>
            ))}
          </Stack>
          <Box sx={{ mt: 1.75, p: 1.25, borderRadius: 1.5, bgcolor: "#FEFCE8" }}>
            <Typography sx={{ fontSize: "0.8rem", color: "#854D0E", fontWeight: 600 }}>
              Qué hacer: descansa, hidrátate bien, consulta a un médico y <b>no te automediques</b>.
            </Typography>
          </Box>
        </Box>

        <Box sx={{ bgcolor: "#FEF2F2", border: "1px solid #FECACA", borderTop: "4px solid #DC2626", borderRadius: 2, p: 2.5 }}>
          <Stack direction="row" alignItems="center" spacing={1} mb={1.25}>
            <IconifyIcon icon="ic:round-local-hospital" fontSize={22} sx={{ color: "#DC2626" }} />
            <Typography className="font-editorial" sx={{ fontSize: "1.18rem", fontWeight: 600, color: "#991B1B" }}>
              Signos de alarma · Ve a urgencias
            </Typography>
          </Stack>
          <Stack spacing={0.85}>
            {SIGNOS_ALARMA_URGENCIAS.map((s) => (
              <Stack key={s} direction="row" alignItems="center" spacing={1}>
                <IconifyIcon icon="ic:round-warning" fontSize={16} sx={{ color: "#DC2626", flexShrink: 0 }} />
                <Typography sx={{ fontSize: "0.86rem", color: EDITORIAL.ink, fontWeight: 500 }}>{s}</Typography>
              </Stack>
            ))}
          </Stack>
          <Box sx={{ mt: 1.75, p: 1.25, borderRadius: 1.5, bgcolor: EDITORIAL.white, border: "1px solid #FECACA" }}>
            <Typography sx={{ fontSize: "0.8rem", color: "#B91C1C", fontWeight: 700 }}>
              Ante cualquiera de estos signos, acude de inmediato al centro de salud más cercano.
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Pie discreto de fuentes documentales */}
      <Typography sx={{ fontSize: "0.76rem", color: EDITORIAL.inkMuted, textAlign: "center", pt: 0.5 }}>
        <b>Fuentes consultadas:</b> {FUENTES_PDF.join(" · ")}
      </Typography>
    </Box>
  );
};

export default SeccionRecomendaciones;
