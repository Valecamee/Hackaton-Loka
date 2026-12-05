import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";
import ButtonBase from "@mui/material/ButtonBase";
import IconifyIcon from "components/base/IconifyIcon";
import CriaderoCanvas from "./CriaderoCanvas";
import CurvasBiologicasChart from "./CurvasBiologicasChart";
import { CONTROL_REFERENCIA, evaluarCriadero, vidaAdultaDias } from "lib/bioModel";
import type { EntidadObservatorio } from "types/observatorio";
import { EDITORIAL, fmtDec, fmtPct } from "lib/themeTokens";

interface SimuladorCriaderoProps {
  entidadMapa: EntidadObservatorio;
  tempInicial: number;
  lluviaInicial: number;
  humedadInicial: number;
  etiquetaOrigen: string | null;
}

const PRESETS = [
  { nombre: "Cali · Templado", temp: 23.9, lluvia: 42, hum: 78 },
  { nombre: "Bolívar · Cálido", temp: 28.9, lluvia: 44, hum: 81 },
  { nombre: "Cundinamarca · Frío", temp: 15.2, lluvia: 41, hum: 83 },
  { nombre: "Barranquilla · Calor", temp: 29.5, lluvia: 50, hum: 85 },
];

const PRESETS_AGUA = [
  { label: "Sequía", lluvia: 10, hum: 55 },
  { label: "Lluvia moderada", lluvia: 60, hum: 80 },
  { label: "Tormenta", lluvia: 160, hum: 92 },
];

const sliderEditorialSx = {
  color: EDITORIAL.petrol,
  py: 0.9,
  "& .MuiSlider-rail": { bgcolor: "#E2DFD9", height: 5 },
  "& .MuiSlider-track": { height: 5, bgcolor: EDITORIAL.petrol },
  "& .MuiSlider-thumb": {
    width: 18,
    height: 18,
    bgcolor: EDITORIAL.white,
    border: `2.5px solid ${EDITORIAL.petrol}`,
    boxShadow: "0 1px 4px rgba(20,61,58,0.22)",
    "&:hover, &.Mui-focusVisible": { boxShadow: "0 0 0 6px rgba(20,61,58,0.12)" },
  },
} as const;

const SimuladorCriadero = ({
  entidadMapa,
  tempInicial,
  lluviaInicial,
  humedadInicial,
  etiquetaOrigen,
}: SimuladorCriaderoProps) => {
  const [temp, setTemp] = useState<number>(tempInicial);
  const [control, setControl] = useState<number>(CONTROL_REFERENCIA);
  const [lluvia, setLluvia] = useState<number>(lluviaInicial);
  const [humedad, setHumedad] = useState<number>(humedadInicial);
  const [origen, setOrigen] = useState<string>(etiquetaOrigen ?? entidadMapa.nombre);
  const [modoAgua, setModoAgua] = useState<"lluvia" | "almacenada">("lluvia");

  const aplicarEntidadActual = () => {
    setTemp(entidadMapa.clima_bio.temp ?? 23.9);
    setLluvia(Math.min(200, Math.round(entidadMapa.clima_bio.lluvia_14d ?? 50)));
    setHumedad(Math.round(entidadMapa.clima_bio.humedad ?? 80));
    setControl(CONTROL_REFERENCIA);
    setOrigen(entidadMapa.nombre);
  };

  const soltarCopepodos = () => {
    setControl((c) => Number(Math.min(14, c + 0.6).toFixed(2)));
  };

  const subirCalor = () => {
    setTemp((t) => Number(Math.min(35, t + 2).toFixed(1)));
    setOrigen("Simulación manual");
  };

  const reiniciar = () => {
    setTemp(tempInicial);
    setLluvia(lluviaInicial);
    setHumedad(humedadInicial);
    setControl(CONTROL_REFERENCIA);
    setModoAgua("lluvia");
    setOrigen(etiquetaOrigen ?? entidadMapa.nombre);
  };

  const ev = useMemo(() => evaluarCriadero(temp, control, lluvia, humedad), [temp, control, lluvia, humedad]);
  const vidaDias = useMemo(() => vidaAdultaDias(temp, humedad), [temp, humedad]);

  const etiquetaClima =
    temp < 19 ? "Clima fresco" : temp <= 25 ? "Templado" : temp <= 29.8 ? "Calor ideal para el mosquito" : "Calor extremo";
  const colorClima = temp < 19 ? "#2563EB" : temp <= 25 ? "#15803D" : "#DC2626";
  const progresoMeta = Math.min(100, Math.round((control / Math.max(0.1, ev.phiNecesario)) * 100));

  const mosqActivo = modoAgua === "lluvia" ? ev.mosquitosBriere : ev.mosquitosInversa;
  const explicacionAgua =
    modoAgua === "almacenada"
      ? lluvia < 40
        ? "Con poca lluvia la gente guarda agua en tanques: suben los criaderos domésticos."
        : "Con más lluvia disminuye la necesidad de almacenar agua en casa."
      : lluvia <= 20
        ? "Poca lluvia o sequía: casi no se forman charcos afuera; prueba 'Agua guardada' si almacenan agua en tanques."
        : lluvia > 123
          ? "Lluvia intensa (>123 mm): el agua desborda y arrastra las larvas (efecto lavado)."
          : "Lluvia moderada: llena macetas y baldes y favorece el desarrollo de larvas.";

  return (
    <Box component="section" className="section-enter" sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {/* Encabezado limpio y cercano */}
      <Stack
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", md: "flex-end" }}
        gap={2}
      >
        <Box maxWidth={700}>
          <Typography sx={{ fontSize: "0.78rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.08em", color: EDITORIAL.petrolHeader }}>
            Laboratorio interactivo · Control biológico del mosquito
          </Typography>
          <Typography className="font-editorial" sx={{ fontSize: { xs: "1.8rem", md: "2.35rem" }, fontWeight: 600, color: EDITORIAL.ink, lineHeight: 1.12, mt: 0.4 }}>
            Simulador del criadero
          </Typography>
          <Typography sx={{ fontSize: "0.95rem", color: EDITORIAL.inkSecondary, mt: 0.6 }}>
            Mueve la temperatura, la lluvia o la humedad, o haz clic en el agua para soltar copépodos y ver cómo cambia el criadero al instante.
          </Typography>
        </Box>

        <ButtonBase
          onClick={aplicarEntidadActual}
          sx={{
            px: 2,
            py: 1.1,
            borderRadius: 1.5,
            bgcolor: EDITORIAL.petrol,
            color: EDITORIAL.white,
            fontSize: "0.85rem",
            fontWeight: 600,
            display: "inline-flex",
            alignItems: "center",
            gap: 0.85,
            whiteSpace: "nowrap",
            "&:hover": { bgcolor: EDITORIAL.petrolDark },
          }}
        >
          <IconifyIcon icon="ic:round-my-location" fontSize={18} />
          Usar clima real de {entidadMapa.nombre} ({fmtDec(entidadMapa.clima_bio.temp)} °C)
        </ButtonBase>
      </Stack>

      {/* Fila principal: Controles amigables + Tanque interactivo */}
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "390px minmax(0, 1fr)" },
          gap: 3,
          alignItems: "stretch",
        }}
      >
        {/* Panel de controles limpio (todos los botones activos y con efecto inmediato) */}
        <Box
          sx={{
            bgcolor: EDITORIAL.white,
            border: `1px solid ${EDITORIAL.border}`,
            borderRadius: 2,
            p: { xs: 2.25, md: 2.65 },
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          <Box>
            <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>
              Escenario: <b style={{ color: EDITORIAL.ink }}>{origen}</b>
            </Typography>
            <Stack direction="row" spacing={0.65} flexWrap="wrap" useFlexGap mt={0.9}>
              {PRESETS.map((p) => {
                const activo = origen === p.nombre;
                return (
                  <ButtonBase
                    key={p.nombre}
                    onClick={() => {
                      setTemp(p.temp);
                      setLluvia(p.lluvia);
                      setHumedad(p.hum);
                      setOrigen(p.nombre);
                    }}
                    sx={{
                      px: 1.15,
                      py: 0.48,
                      borderRadius: 99,
                      fontSize: "0.77rem",
                      fontWeight: activo ? 700 : 500,
                      bgcolor: activo ? EDITORIAL.petrolSoft : EDITORIAL.subtleBg,
                      border: `1px solid ${activo ? EDITORIAL.petrolHeader : EDITORIAL.border}`,
                      color: activo ? EDITORIAL.petrol : EDITORIAL.ink,
                      "&:hover": { borderColor: EDITORIAL.petrol },
                    }}
                  >
                    {p.nombre}
                  </ButtonBase>
                );
              })}
            </Stack>
          </Box>

          {/* 1. Temperatura */}
          <Box sx={{ pt: 1.65, borderTop: `1px solid ${EDITORIAL.border}` }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography sx={{ fontSize: "0.88rem", fontWeight: 700, color: EDITORIAL.ink }}>
                Temperatura ambiente
              </Typography>
              <Typography className="num-tabular" sx={{ fontSize: "1.15rem", fontWeight: 700, color: colorClima }}>
                {temp.toFixed(1)} °C
              </Typography>
            </Stack>
            <Slider
              min={14}
              max={35}
              step={0.1}
              value={temp}
              onChange={(_, v) => {
                setTemp(v as number);
                setOrigen("Simulación manual");
              }}
              aria-label="Temperatura ambiente"
              sx={sliderEditorialSx}
            />
            <Typography sx={{ fontSize: "0.77rem", color: colorClima, fontWeight: 600 }}>
              {etiquetaClima}
            </Typography>
          </Box>

          {/* 2. Control con copépodos */}
          <Box sx={{ pt: 1.65, borderTop: `1px solid ${EDITORIAL.border}` }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography sx={{ fontSize: "0.88rem", fontWeight: 700, color: EDITORIAL.ink }}>
                Control con copépodos
              </Typography>
              <Typography
                className="num-tabular"
                sx={{ fontSize: "1.15rem", fontWeight: 700, color: ev.controlAlcanza ? "#15803D" : "#DC2626" }}
              >
                {control.toFixed(2)}
              </Typography>
            </Stack>
            <Slider
              min={0}
              max={14}
              step={0.05}
              value={control}
              onChange={(_, v) => setControl(v as number)}
              aria-label="Nivel de control con copépodos"
              sx={sliderEditorialSx}
            />

            <Box mb={1.1}>
              <Stack direction="row" justifyContent="space-between" mb={0.35}>
                <Typography sx={{ fontSize: "0.74rem", color: EDITORIAL.inkSecondary }}>
                  Meta para apagar el criadero ({ev.phiNecesario.toFixed(2)})
                </Typography>
                <Typography className="num-tabular" sx={{ fontSize: "0.75rem", fontWeight: 700, color: ev.controlAlcanza ? "#15803D" : "#B91C1C" }}>
                  {ev.controlAlcanza ? "¡Logrado!" : `${progresoMeta} %`}
                </Typography>
              </Stack>
              <Box height={7} borderRadius={99} bgcolor="#EAE7E0" overflow="hidden">
                <Box
                  width={`${progresoMeta}%`}
                  height="100%"
                  borderRadius={99}
                  bgcolor={ev.controlAlcanza ? "#16A34A" : "#EAB308"}
                  sx={{ transition: "width 180ms ease" }}
                />
              </Box>
            </Box>

            <ButtonBase
              onClick={() => setControl(Number(Math.min(14, ev.phiNecesario + 0.1).toFixed(2)))}
              sx={{
                width: "100%",
                py: 0.8,
                px: 1.5,
                borderRadius: 1.25,
                bgcolor: "#F0FDF4",
                border: "1px solid #BBF7D0",
                color: "#15803D",
                fontSize: "0.81rem",
                fontWeight: 700,
                "&:hover": { bgcolor: "#DCFCE7" },
              }}
            >
              Aplicar dosis que detiene el criadero
            </ButtonBase>
          </Box>

          {/* 3. Agua y humedad — todos los botones y sliders responden visualmente */}
          <Box sx={{ pt: 1.65, borderTop: `1px solid ${EDITORIAL.border}` }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
              <Typography sx={{ fontSize: "0.88rem", fontWeight: 700, color: EDITORIAL.ink }}>
                Agua y humedad
              </Typography>
              <Stack direction="row" sx={{ border: `1px solid ${EDITORIAL.borderStrong}`, borderRadius: 1.25, overflow: "hidden" }}>
                {(
                  [
                    { id: "lluvia", label: "Lluvia", icon: "ic:round-water-drop" },
                    { id: "almacenada", label: "Agua guardada", icon: "ic:round-inventory-2" },
                  ] as const
                ).map((m) => (
                  <ButtonBase
                    key={m.id}
                    onClick={() => setModoAgua(m.id)}
                    sx={{
                      px: 1.05,
                      py: 0.45,
                      fontSize: "0.74rem",
                      fontWeight: 700,
                      gap: 0.4,
                      bgcolor: modoAgua === m.id ? EDITORIAL.petrol : EDITORIAL.white,
                      color: modoAgua === m.id ? EDITORIAL.white : EDITORIAL.inkSecondary,
                      transition: "all 140ms ease",
                    }}
                  >
                    <IconifyIcon icon={m.icon} fontSize={14} />
                    {m.label}
                  </ButtonBase>
                ))}
              </Stack>
            </Stack>

            {/* Atajos rápidos de clima húmedo/seco */}
            <Stack direction="row" spacing={0.6} mb={1.1}>
              {PRESETS_AGUA.map((pa) => {
                const activo = lluvia === pa.lluvia && humedad === pa.hum;
                return (
                  <ButtonBase
                    key={pa.label}
                    onClick={() => {
                      setLluvia(pa.lluvia);
                      setHumedad(pa.hum);
                    }}
                    sx={{
                      flex: 1,
                      py: 0.42,
                      px: 0.75,
                      borderRadius: 1,
                      fontSize: "0.73rem",
                      fontWeight: activo ? 700 : 600,
                      bgcolor: activo ? "#E0F2FE" : EDITORIAL.subtleBg,
                      color: activo ? "#0369A1" : EDITORIAL.inkSecondary,
                      border: `1px solid ${activo ? "#7DD3FC" : EDITORIAL.border}`,
                    }}
                  >
                    {pa.label}
                  </ButtonBase>
                );
              })}
            </Stack>

            <Stack direction="row" justifyContent="space-between">
              <Typography sx={{ fontSize: "0.81rem", color: EDITORIAL.inkSecondary }}>Lluvia (últimos 14 días)</Typography>
              <Typography className="num-tabular" sx={{ fontSize: "0.85rem", fontWeight: 700, color: "#0369A1" }}>
                {lluvia} mm
              </Typography>
            </Stack>
            <Slider min={0} max={200} step={2} value={lluvia} onChange={(_, v) => setLluvia(v as number)} aria-label="Lluvia en 14 días" sx={sliderEditorialSx} />

            <Stack direction="row" justifyContent="space-between" mt={0.35}>
              <Typography sx={{ fontSize: "0.81rem", color: EDITORIAL.inkSecondary }}>Humedad del aire</Typography>
              <Typography className="num-tabular" sx={{ fontSize: "0.85rem", fontWeight: 700, color: EDITORIAL.petrol }}>
                {humedad} % · vive ~{fmtDec(vidaDias, 1)} días
              </Typography>
            </Stack>
            <Slider min={40} max={95} step={1} value={humedad} onChange={(_, v) => setHumedad(v as number)} aria-label="Humedad relativa" sx={sliderEditorialSx} />

            <Box sx={{ mt: 0.8, p: 1.05, borderRadius: 1.25, bgcolor: EDITORIAL.petrolSoft }}>
              <Typography sx={{ fontSize: "0.76rem", color: EDITORIAL.petrolDark, lineHeight: 1.45 }}>
                {explicacionAgua}
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* Tanque interactivo + 4 indicadores claros */}
        <Stack spacing={2.25}>
          <Box flex={1}>
            <CriaderoCanvas
              temp={temp}
              control={control}
              lluvia14d={lluvia}
              humedad={humedad}
              modoAgua={modoAgua}
              evaluacion={ev}
              onSoltarCopepodos={soltarCopepodos}
              onSubirCalor={subirCalor}
              onReiniciar={reiniciar}
            />
          </Box>

          <Box
            sx={{
              bgcolor: EDITORIAL.white,
              border: `1px solid ${EDITORIAL.border}`,
              borderRadius: 2,
              display: "grid",
              gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" },
            }}
          >
            {[
              { titulo: "Velocidad sin control", valor: `${fmtDec(ev.QsinControl, 1)}×`, sub: "reproducción libre" },
              { titulo: "Dosis mínima segura", valor: fmtDec(ev.phiNecesario, 2), sub: "para apagar el brote" },
              { titulo: "Vida media mosquito", valor: `${fmtDec(vidaDias, 1)} d`, sub: `humedad ${humedad} % · calor ${fmtPct(ev.r0Mordecai)}` },
              {
                titulo: "Mosquitos / persona",
                valor: fmtDec(mosqActivo, mosqActivo < 0.1 ? 3 : 2),
                sub: modoAgua === "lluvia" ? "modo lluvia abierta" : "modo agua guardada",
              },
            ].map((m, idx) => (
              <Box
                key={m.titulo}
                sx={{
                  p: 1.85,
                  borderRight: { xs: idx % 2 === 0 ? `1px solid ${EDITORIAL.border}` : "none", sm: idx < 3 ? `1px solid ${EDITORIAL.border}` : "none" },
                  borderBottom: { xs: idx < 2 ? `1px solid ${EDITORIAL.border}` : "none", sm: "none" },
                }}
              >
                <Typography sx={{ fontSize: "0.78rem", color: EDITORIAL.inkSecondary }}>{m.titulo}</Typography>
                <Typography className="num-tabular" sx={{ fontSize: "1.42rem", fontWeight: 700, color: EDITORIAL.ink, mt: 0.2 }}>
                  {m.valor}
                </Typography>
                <Typography sx={{ fontSize: "0.75rem", color: EDITORIAL.inkMuted }}>{m.sub}</Typography>
              </Box>
            ))}
          </Box>
        </Stack>
      </Box>

      {/* Gráficas amigables conectadas también a lluvia, humedad y modo agua */}
      <CurvasBiologicasChart temp={temp} control={control} lluvia={lluvia} humedad={humedad} modoAgua={modoAgua} />
    </Box>
  );
};

export default SimuladorCriadero;
