import { useEffect, useRef } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonBase from "@mui/material/ButtonBase";
import IconifyIcon from "components/base/IconifyIcon";
import type { EvaluacionCriadero } from "lib/bioModel";
import { EDITORIAL, fmtDec } from "lib/themeTokens";

interface CriaderoCanvasProps {
  temp: number;
  control: number;
  lluvia14d: number;
  humedad: number;
  modoAgua: "lluvia" | "almacenada";
  evaluacion: EvaluacionCriadero;
  onSoltarCopepodos?: () => void;
  onSubirCalor?: () => void;
  onReiniciar?: () => void;
}

interface Particula {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fase: number;
  tam: number;
}

interface Gota {
  x: number;
  y: number;
  vy: number;
  len: number;
}

interface Onda {
  x: number;
  y: number;
  r: number;
  alpha: number;
  color: string;
}

/**
 * Ilustración científica interactiva (Canvas 2D a 60 fps):
 * Responde en vivo a Temperatura, Copépodos, Lluvia, Humedad y Modo (Lluvia vs Agua guardada).
 * Haz clic dentro del agua para soltar copépodos con efecto de onda.
 */
const CriaderoCanvas = ({
  temp,
  control,
  lluvia14d,
  humedad,
  modoAgua,
  evaluacion,
  onSoltarCopepodos,
  onSubirCalor,
  onReiniciar,
}: CriaderoCanvasProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ temp, control, lluvia14d, humedad, modoAgua, evaluacion });
  const ondasRef = useRef<Onda[]>([]);
  const geomRef = useRef({ tankLeft: 40, tankRight: 400, waterY: 160, tankBottom: 300 });

  useEffect(() => {
    stateRef.current = { temp, control, lluvia14d, humedad, modoAgua, evaluacion };
  }, [temp, control, lluvia14d, humedad, modoAgua, evaluacion]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const larvas: Particula[] = [];
    const copepodos: Particula[] = [];
    const adultos: Particula[] = [];
    const gotas: Gota[] = [];

    const crear = (xMin: number, xMax: number, yMin: number, yMax: number, vel: number): Particula => ({
      x: xMin + Math.random() * (xMax - xMin),
      y: yMin + Math.random() * (yMax - yMin),
      vx: (Math.random() - 0.5) * vel,
      vy: (Math.random() - 0.5) * vel,
      fase: Math.random() * Math.PI * 2,
      tam: 0.8 + Math.random() * 0.45,
    });

    let animId = 0;
    let t0 = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.round(rect.width * dpr));
      canvas.height = Math.max(300, Math.round(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - t0) / 1000);
      t0 = now;
      const w = canvas.getBoundingClientRect().width;
      const h = canvas.getBoundingClientRect().height;
      const {
        temp: T,
        control: C,
        lluvia14d: R,
        humedad: HR,
        modoAgua: modo,
        evaluacion: ev,
      } = stateRef.current;

      const padX = Math.max(36, w * 0.11);
      const tankLeft = padX;
      const tankRight = w - padX;
      const tankBottom = h * 0.88;
      const tankTop = h * 0.42;
      const tankH = tankBottom - tankTop;

      // Nivel de agua coherente con el modo:
      // - En "Lluvia": sube con la lluvia (0 mm = casi seco; >123 mm = desbordando)
      // - En "Agua guardada": en sequía (poca lluvia) la gente llena tanques al máximo
      const nivelAguaFrac =
        modo === "lluvia"
          ? Math.min(0.95, Math.max(0.12, 0.12 + (Math.min(R, 160) / 160) * 0.82))
          : Math.min(0.92, Math.max(0.42, 0.92 - (Math.min(R, 160) / 160) * 0.44));
      const waterY = tankBottom - tankH * nivelAguaFrac;
      geomRef.current = { tankLeft, tankRight, waterY, tankBottom };

      // Factor visual de agua + humedad (Caldwell 2021):
      // - Sin lluvia en recipiente abierto (0 mm) casi no hay agua para larvas
      // - Lluvia >123 mm en recipiente abierto lava parte de las larvas
      // - En agua guardada la sequía dispara la densidad de criaderos
      // - Mayor humedad prolonga la vida y actividad de adultos
      const factorHumedad = 0.55 + ((HR - 40) / 55) * 0.65; // 0.55 en aire seco (40%) -> 1.20 en muy húmedo (95%)
      const factorAgua =
        modo === "lluvia"
          ? R < 2
            ? 0.15
            : R > 123
              ? 0.45
              : 1.05
          : R < 40
            ? 1.28
            : 0.82;

      const nLarvasObj = ev.controlAlcanza
        ? 0
        : Math.min(92, Math.max(0, Math.round(ev.qEquilibrio * 84 * factorAgua)));
      const nCopObj = Math.min(64, Math.round(C * 4.8));
      const nAdultosObj = ev.controlAlcanza
        ? 0
        : Math.min(82, Math.max(0, Math.round(ev.mEquilibrio * 28 * factorAgua * factorHumedad)));

      while (larvas.length < nLarvasObj) larvas.push(crear(tankLeft + 18, tankRight - 18, waterY + 12, tankBottom - 16, 32));
      if (larvas.length > nLarvasObj) larvas.length = nLarvasObj;

      while (copepodos.length < nCopObj) copepodos.push(crear(tankLeft + 18, tankRight - 18, waterY + 12, tankBottom - 16, 56));
      if (copepodos.length > nCopObj) copepodos.length = nCopObj;

      while (adultos.length < nAdultosObj) adultos.push(crear(w * 0.12, w * 0.88, 38, Math.max(54, waterY - 16), 86));
      if (adultos.length > nAdultosObj) adultos.length = nAdultosObj;

      // Gotas de lluvia animadas SOLO en modo "lluvia" cuando R > 0
      const nGotasObj = modo === "lluvia" && R > 0 ? Math.min(72, Math.max(6, Math.round(R * 0.42))) : 0;
      while (gotas.length < nGotasObj) {
        gotas.push({
          x: Math.random() * w,
          y: Math.random() * waterY,
          vy: 180 + Math.random() * 140 + (R > 123 ? 110 : 0),
          len: R > 123 ? 13 : 8,
        });
      }
      if (gotas.length > nGotasObj) gotas.length = nGotasObj;

      // Fondo limpio marfil con matiz sutil de humedad atmosférica (más fresco/brumoso si HR es alta)
      const hrNorm = Math.max(0, Math.min(1, (HR - 40) / 55));
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      skyGrad.addColorStop(0, hrNorm > 0.6 ? "#EFF6F8" : "#FAF8F4");
      skyGrad.addColorStop(1, "#FAF8F4");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Rejilla editorial sutil
      ctx.strokeStyle = "rgba(24, 32, 38, 0.04)";
      ctx.lineWidth = 1;
      for (let gx = 40; gx < w; gx += 40) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 40; gy < h; gy += 40) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      // Neblina suave proporcional a la humedad del aire
      if (hrNorm > 0.25) {
        ctx.fillStyle = `rgba(14, 165, 233, ${(hrNorm * 0.075).toFixed(3)})`;
        ctx.fillRect(0, 0, w, tankTop);
      }

      // Interior del recipiente
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(tankLeft, tankTop, tankRight - tankLeft, tankH);

      // Agua aguamarina traslúcida ondulante
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tankLeft, tankBottom);
      ctx.lineTo(tankLeft, waterY);
      const waveAmp = modo === "lluvia" ? 1.5 + Math.min(R / 55, 3.6) : 1.4;
      for (let x = tankLeft; x <= tankRight; x += 8) {
        const yWave = waterY + Math.sin((x - tankLeft) * 0.032 + now * (R > 123 && modo === "lluvia" ? 0.0055 : 0.0028)) * waveAmp;
        ctx.lineTo(x, yWave);
      }
      ctx.lineTo(tankRight, tankBottom);
      ctx.closePath();

      const waterGrad = ctx.createLinearGradient(0, waterY, 0, tankBottom);
      if (ev.controlAlcanza) {
        waterGrad.addColorStop(0, "rgba(56, 189, 248, 0.20)");
        waterGrad.addColorStop(1, "rgba(20, 184, 166, 0.32)");
      } else if (modo === "almacenada") {
        waterGrad.addColorStop(0, "rgba(37, 99, 235, 0.16)");
        waterGrad.addColorStop(1, "rgba(20, 61, 58, 0.28)");
      } else {
        waterGrad.addColorStop(0, "rgba(14, 165, 233, 0.18)");
        waterGrad.addColorStop(1, "rgba(2, 132, 199, 0.30)");
      }
      ctx.fillStyle = waterGrad;
      ctx.fill();

      ctx.strokeStyle = ev.controlAlcanza ? "#0F766E" : "#0284C7";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();

      // Paredes del criadero (en "Agua guardada" muestra borde de tanque doméstico)
      ctx.strokeStyle = "#182026";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(tankLeft - 6, tankTop);
      ctx.lineTo(tankLeft, tankTop);
      ctx.lineTo(tankLeft, tankBottom);
      ctx.lineTo(tankRight, tankBottom);
      ctx.lineTo(tankRight, tankTop);
      ctx.lineTo(tankRight + 6, tankTop);
      ctx.stroke();

      if (modo === "almacenada") {
        // Borde superior semi-cubierto de tanque doméstico mal tapado
        ctx.strokeStyle = "#143D3A";
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(tankLeft - 6, tankTop - 2);
        ctx.lineTo(tankLeft + (tankRight - tankLeft) * 0.34, tankTop - 2);
        ctx.moveTo(tankRight - (tankRight - tankLeft) * 0.28, tankTop - 2);
        ctx.lineTo(tankRight + 6, tankTop - 2);
        ctx.stroke();
      }

      // Dibujar gotas de lluvia cayendo
      if (gotas.length > 0) {
        ctx.strokeStyle = R > 123 ? "rgba(2, 132, 199, 0.52)" : "rgba(14, 165, 233, 0.42)";
        ctx.lineWidth = R > 123 ? 1.5 : 1.15;
        ctx.beginPath();
        for (const g of gotas) {
          g.y += g.vy * dt;
          g.x += (R > 123 ? -26 : -8) * dt;
          if (g.y >= waterY) {
            if (g.x > tankLeft + 8 && g.x < tankRight - 8 && Math.random() < 0.08) {
              ondasRef.current.push({ x: g.x, y: waterY + 4, r: 2, alpha: 0.45, color: "2, 132, 199" });
            }
            g.y = 26 + Math.random() * 14;
            g.x = Math.random() * w;
          }
          if (g.x < 0) g.x = w;
          ctx.moveTo(g.x, g.y);
          ctx.lineTo(g.x - (R > 123 ? 2.5 : 0.8), g.y + g.len);
        }
        ctx.stroke();
      }

      // Etiquetas amigables en español cotidiano
      const nivelMosquitos =
        nAdultosObj === 0 ? "Ninguno" : nAdultosObj < 15 ? "Bajo" : nAdultosObj < 35 ? "Moderado" : "Alto";
      const pctLarvasVisible = ev.controlAlcanza ? 0 : Math.min(100, Math.round(ev.qEquilibrio * 100 * factorAgua));
      ctx.fillStyle = "#4B5563";
      ctx.font = '600 11.5px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(`AIRE · Mosquitos: ${nivelMosquitos} · Humedad ${Math.round(HR)} %`, tankLeft, 24);
      ctx.fillText(`AGUA · Larvas: ${pctLarvasVisible} %`, tankLeft + 12, tankBottom - 12);

      const estadoAguaTxt =
        modo === "almacenada"
          ? R < 40
            ? "Tanque lleno por sequía"
            : "Tanque doméstico"
          : R === 0
            ? "Sin lluvia (casi seco)"
            : R > 123
              ? `Lluvia intensa (${Math.round(R)} mm · lava larvas)`
              : `Lluvia: ${Math.round(R)} mm`;
      ctx.fillStyle = modo === "almacenada" ? "#143D3A" : R > 123 ? "#0369A1" : "#2A6472";
      const mText = ctx.measureText(estadoAguaTxt);
      ctx.fillText(estadoAguaTxt, Math.max(tankLeft + 10, tankRight - mText.width - 8), Math.max(tankTop - 8, waterY - 8));

      const calorFrac = Math.max(0, Math.min(1, (T - 16) / 17));
      const speedMul = (0.65 + calorFrac * 1.05) * (0.8 + hrNorm * 0.3);

      // Ondas de interacción (clic en agua o salpicaduras)
      const ondas = ondasRef.current;
      for (let i = ondas.length - 1; i >= 0; i--) {
        const o = ondas[i];
        o.r += dt * 76;
        o.alpha -= dt * 1.3;
        if (o.alpha <= 0) {
          ondas.splice(i, 1);
          continue;
        }
        ctx.strokeStyle = `rgba(${o.color}, ${o.alpha.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 1. Larvas y pupas
      for (const p of larvas) {
        p.fase += dt * 7.2 * speedMul;
        p.x += (p.vx + Math.sin(p.fase) * 12) * dt * speedMul;
        p.y += (p.vy + Math.cos(p.fase * 0.8) * 9) * dt * speedMul;
        if (p.x < tankLeft + 12 || p.x > tankRight - 12) p.vx *= -1;
        if (p.y < waterY + 10 || p.y > tankBottom - 26) p.vy *= -1;
        p.x = Math.max(tankLeft + 12, Math.min(tankRight - 12, p.x));
        p.y = Math.max(waterY + 10, Math.min(tankBottom - 26, p.y));

        ctx.strokeStyle = "#A16207";
        ctx.lineWidth = 2.1 * p.tam;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - Math.cos(p.fase) * 7 * p.tam, p.y - Math.sin(p.fase) * 5.5 * p.tam);
        ctx.stroke();

        ctx.fillStyle = "#EAB308";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.3 * p.tam, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Copépodos depredadores (verde INS)
      for (const p of copepodos) {
        p.fase += dt * 8.5;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < tankLeft + 14 || p.x > tankRight - 14) p.vx *= -1;
        if (p.y < waterY + 10 || p.y > tankBottom - 26) p.vy *= -1;
        p.x = Math.max(tankLeft + 14, Math.min(tankRight - 14, p.x));
        p.y = Math.max(waterY + 10, Math.min(tankBottom - 26, p.y));

        const ang = Math.atan2(p.vy, p.vx);
        ctx.fillStyle = "#16A34A";
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, 4.6 * p.tam, 2.4 * p.tam, ang, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "rgba(22, 163, 74, 0.55)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(ang + 0.5) * 6.5, p.y + Math.sin(ang + 0.5) * 6.5);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(ang - 0.5) * 6.5, p.y + Math.sin(ang - 0.5) * 6.5);
        ctx.stroke();
      }

      // 3. Mosquitos hembra adultos (rojo INS)
      for (const p of adultos) {
        p.fase += dt * 24 * speedMul;
        p.vx += (Math.random() - 0.5) * 240 * dt;
        p.vy += (Math.random() - 0.5) * 200 * dt;
        const maxV = 90 * speedMul;
        const mag = Math.hypot(p.vx, p.vy) || 1;
        if (mag > maxV) {
          p.vx = (p.vx / mag) * maxV;
          p.vy = (p.vy / mag) * maxV;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.x < 22 || p.x > w - 22) p.vx *= -1;
        if (p.y < 36 || p.y > waterY - 14) p.vy *= -1;
        p.x = Math.max(22, Math.min(w - 22, p.x));
        p.y = Math.max(36, Math.min(waterY - 14, p.y));

        const wing = Math.sin(p.fase) * 4.5 * p.tam;
        ctx.strokeStyle = "rgba(24, 32, 38, 0.52)";
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 5 * p.tam, p.y - 4.2 + wing);
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 5 * p.tam, p.y - 4.2 - wing);
        ctx.stroke();

        ctx.fillStyle = "#DC2626";
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.7 * p.tam, 0, Math.PI * 2);
        ctx.fill();
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(animId);
      ro.disconnect();
    };
  }, []);

  const handleClickCanvas = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = ev.currentTarget.getBoundingClientRect();
    const x = ev.clientX - rect.left;
    const y = ev.clientY - rect.top;
    const g = geomRef.current;
    const clampedX = Math.max(g.tankLeft + 16, Math.min(g.tankRight - 16, x));
    const clampedY = Math.max(g.waterY + 14, Math.min(g.tankBottom - 16, y));
    ondasRef.current.push({ x: clampedX, y: clampedY, r: 6, alpha: 0.9, color: "22, 163, 74" });
    onSoltarCopepodos?.();
  };

  const alcanza = evaluacion.controlAlcanza;

  return (
    <Box
      sx={{
        bgcolor: EDITORIAL.white,
        border: `1px solid ${EDITORIAL.border}`,
        borderRadius: 2,
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        height: "100%",
      }}
    >
      {/* Veredicto claro y directo */}
      <Box
        sx={{
          px: 2.5,
          py: 1.85,
          bgcolor: alcanza ? "#F0FDF4" : "#FEF2F2",
          borderBottom: `1px solid ${alcanza ? "#BBF7D0" : "#FECACA"}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 2,
          flexWrap: "wrap",
        }}
      >
        <Box>
          <Typography
            className="font-editorial"
            sx={{
              fontSize: "1.22rem",
              fontWeight: 600,
              color: alcanza ? "#15803D" : "#B91C1C",
              lineHeight: 1.2,
            }}
          >
            {alcanza ? "Criadero controlado · El mosquito desaparece" : "El criadero sigue creciendo"}
          </Typography>
          <Typography sx={{ fontSize: "0.85rem", color: EDITORIAL.inkSecondary, mt: 0.3 }}>
            {alcanza
              ? `Los copépodos eliminan las larvas y reducen los mosquitos en un ${fmtDec(evaluacion.reduccionPct, 0)} %.`
              : `Necesitas subir el control en +${fmtDec(evaluacion.deficitControl, 2)} para detener el criadero.`}
          </Typography>
        </Box>

        <Box textAlign="right" flexShrink={0}>
          <Typography sx={{ fontSize: "0.74rem", color: EDITORIAL.inkSecondary }}>
            Índice de crecimiento
          </Typography>
          <Typography
            className="num-tabular"
            sx={{
              fontSize: "1.6rem",
              fontWeight: 700,
              color: alcanza ? "#16A34A" : "#DC2626",
              lineHeight: 1.1,
            }}
          >
            {fmtDec(evaluacion.QconControl, 2)}
            <Box component="span" sx={{ fontSize: "0.8rem", color: EDITORIAL.inkMuted, fontWeight: 500 }}>
              {" "}
              (meta &lt; 1,0)
            </Box>
          </Typography>
        </Box>
      </Box>

      {/* Lienzo interactivo 60 fps */}
      <Box position="relative" flex={1} minHeight={340}>
        <Box
          component="canvas"
          ref={canvasRef}
          onClick={handleClickCanvas}
          title="Haz clic en el agua para soltar más copépodos"
          sx={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", cursor: "pointer" }}
        />

        <Box
          sx={{
            position: "absolute",
            top: 10,
            right: 12,
            px: 1.15,
            py: 0.45,
            borderRadius: 99,
            bgcolor: "rgba(255,255,255,0.92)",
            border: `1px solid ${EDITORIAL.border}`,
            fontSize: "0.73rem",
            fontWeight: 600,
            color: EDITORIAL.petrol,
            pointerEvents: "none",
          }}
        >
          Haz clic en el agua para soltar copépodos
        </Box>
      </Box>

      {/* Pie con leyenda + acciones rápidas táctiles */}
      <Stack
        direction={{ xs: "column", sm: "row" }}
        alignItems={{ xs: "flex-start", sm: "center" }}
        justifyContent="space-between"
        gap={1.25}
        sx={{
          px: 2.25,
          py: 1.25,
          borderTop: `1px solid ${EDITORIAL.border}`,
          bgcolor: EDITORIAL.subtleBg,
        }}
      >
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          <Stack direction="row" alignItems="center" spacing={0.7}>
            <Box width={10} height={10} borderRadius="50%" bgcolor="#DC2626" />
            <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>Mosquitos</Typography>
          </Stack>
          <Stack direction="row" alignItems="center" spacing={0.7}>
            <Box width={10} height={10} borderRadius="50%" bgcolor="#EAB308" sx={{ border: "1px solid #A16207" }} />
            <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>Larvas</Typography>
          </Stack>
          <Stack direction="row" alignItems="center" spacing={0.7}>
            <Box width={10} height={10} borderRadius="50%" bgcolor="#16A34A" />
            <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>Copépodos</Typography>
          </Stack>
        </Stack>

        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
          {onSoltarCopepodos && (
            <ButtonBase
              onClick={onSoltarCopepodos}
              sx={{
                px: 1.1,
                py: 0.45,
                borderRadius: 99,
                bgcolor: "#F0FDF4",
                border: "1px solid #BBF7D0",
                color: "#15803D",
                fontSize: "0.76rem",
                fontWeight: 700,
                gap: 0.4,
                "&:hover": { bgcolor: "#DCFCE7" },
              }}
            >
              <IconifyIcon icon="ic:round-add-circle-outline" fontSize={15} />
              Soltar copépodos
            </ButtonBase>
          )}
          {onSubirCalor && (
            <ButtonBase
              onClick={onSubirCalor}
              sx={{
                px: 1.1,
                py: 0.45,
                borderRadius: 99,
                bgcolor: "#FEF2F2",
                border: "1px solid #FECACA",
                color: "#B91C1C",
                fontSize: "0.76rem",
                fontWeight: 700,
                gap: 0.4,
                "&:hover": { bgcolor: "#FEE2E2" },
              }}
            >
              <IconifyIcon icon="ic:round-wb-sunny" fontSize={15} />
              +2 °C calor
            </ButtonBase>
          )}
          {onReiniciar && (
            <ButtonBase
              onClick={onReiniciar}
              sx={{
                px: 1.05,
                py: 0.45,
                borderRadius: 99,
                bgcolor: EDITORIAL.white,
                border: `1px solid ${EDITORIAL.borderStrong}`,
                color: EDITORIAL.inkSecondary,
                fontSize: "0.76rem",
                fontWeight: 600,
                "&:hover": { color: EDITORIAL.ink, borderColor: EDITORIAL.ink },
              }}
            >
              Reiniciar
            </ButtonBase>
          )}
        </Stack>
      </Stack>
    </Box>
  );
};

export default CriaderoCanvas;
