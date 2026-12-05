import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonBase from "@mui/material/ButtonBase";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  MarkAreaComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import ReactEchart from "components/base/ReactEchart";
import {
  TABLA_5_1,
  mosquitosCaldwell,
  qPaper,
  r0RelativoMordecai,
  simularTrayectoriaArias,
} from "lib/bioModel";
import { EDITORIAL } from "lib/themeTokens";

echarts.use([
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  MarkAreaComponent,
  CanvasRenderer,
]);

interface CurvasBiologicasChartProps {
  temp: number;
  control: number;
  lluvia: number;
  humedad: number;
  modoAgua: "lluvia" | "almacenada";
}

const CurvasBiologicasChart = ({ temp, control, lluvia, humedad, modoAgua }: CurvasBiologicasChartProps) => {
  const [vistaDerecha, setVistaDerecha] = useState<"temperatura" | "agua">("agua");

  const opcionEvolucion = useMemo(() => {
    const serie = simularTrayectoriaArias(temp, control, 90, 0.1);
    return {
      animationDuration: 240,
      grid: { top: 38, bottom: 28, left: 44, right: 16 },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 14,
        itemHeight: 8,
        itemGap: 14,
        textStyle: { color: EDITORIAL.inkSecondary, fontSize: 12, fontFamily: "Plus Jakarta Sans" },
        data: ["Sin intervención", "Con tu control", "Larvas en el agua"],
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: EDITORIAL.white,
        borderColor: EDITORIAL.borderStrong,
        borderWidth: 1,
        padding: [10, 12],
        textStyle: { color: EDITORIAL.ink, fontSize: 12.5, fontFamily: "Plus Jakarta Sans" },
        extraCssText: "box-shadow: 0 8px 24px rgba(17,56,54,0.12); border-radius: 10px;",
      },
      xAxis: {
        type: "category",
        data: serie.map((p) => `Día ${p.dia}`),
        boundaryGap: false,
        axisLine: { lineStyle: { color: EDITORIAL.borderStrong } },
        axisTick: { show: false },
        axisLabel: { color: EDITORIAL.inkSecondary, fontSize: 11.5, fontFamily: "Plus Jakarta Sans", interval: 14 },
      },
      yAxis: {
        type: "value",
        min: 0,
        splitLine: { lineStyle: { color: "#ECEAE4" } },
        axisLabel: { color: EDITORIAL.inkSecondary, fontSize: 11.5, fontFamily: "Plus Jakarta Sans" },
      },
      series: [
        {
          name: "Sin intervención",
          type: "line",
          smooth: true,
          data: serie.map((p) => p.mSinControl),
          symbol: "none",
          lineStyle: { color: "#DC2626", width: 2, type: "dashed", opacity: 0.72 },
          itemStyle: { color: "#DC2626" },
        },
        {
          name: "Con tu control",
          type: "line",
          smooth: true,
          data: serie.map((p) => p.m),
          symbol: "none",
          lineStyle: { color: "#16A34A", width: 2.6 },
          areaStyle: { color: "rgba(22, 163, 74, 0.14)" },
          itemStyle: { color: "#16A34A" },
        },
        {
          name: "Larvas en el agua",
          type: "line",
          smooth: true,
          data: serie.map((p) => p.q),
          symbol: "none",
          lineStyle: { color: "#CA8A04", width: 1.8 },
          itemStyle: { color: "#CA8A04" },
        },
      ],
    };
  }, [temp, control]);

  const opcionTermica = useMemo(() => {
    const temps: number[] = [];
    for (let t = 14; t <= 35; t += 0.5) temps.push(Number(t.toFixed(1)));
    const qVals = temps.map((t) => Number(qPaper(t, control).toFixed(2)));
    const r0Vals = temps.map((t) => Number((r0RelativoMordecai(t) * 3.0).toFixed(2)));
    const idxActual = Math.max(0, Math.min(temps.length - 1, Math.round((temp - 14) / 0.5)));

    return {
      animationDuration: 240,
      grid: { top: 38, bottom: 28, left: 44, right: 16 },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 14,
        itemHeight: 8,
        itemGap: 14,
        textStyle: { color: EDITORIAL.inkSecondary, fontSize: 12, fontFamily: "Plus Jakarta Sans" },
        data: ["Ritmo del criadero", "Actividad por calor"],
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: EDITORIAL.white,
        borderColor: EDITORIAL.borderStrong,
        borderWidth: 1,
        padding: [10, 12],
        textStyle: { color: EDITORIAL.ink, fontSize: 12.5, fontFamily: "Plus Jakarta Sans" },
        extraCssText: "box-shadow: 0 8px 24px rgba(17,56,54,0.12); border-radius: 10px;",
        formatter: (params: { axisValue: string; value: number }[]) => {
          const tempTxt = params[0]?.axisValue ?? "";
          const q = params[0]?.value ?? 0;
          const estado = q <= 1 ? "<b style='color:#15803D'>Criadero controlado</b>" : "<b style='color:#DC2626'>El mosquito crece</b>";
          return `<b>Temperatura: ${tempTxt}</b><br/>Ritmo del criadero: <b>${q}</b> (meta &lt; 1,0)<br/>${estado}`;
        },
      },
      xAxis: {
        type: "category",
        data: temps.map((t) => `${t}°C`),
        boundaryGap: false,
        axisLine: { lineStyle: { color: EDITORIAL.borderStrong } },
        axisTick: { show: false },
        axisLabel: { color: EDITORIAL.inkSecondary, fontSize: 11.5, fontFamily: "Plus Jakarta Sans", interval: 6 },
      },
      yAxis: {
        type: "value",
        min: 0,
        splitLine: { lineStyle: { color: "#ECEAE4" } },
        axisLabel: { color: EDITORIAL.inkSecondary, fontSize: 11.5, fontFamily: "Plus Jakarta Sans" },
      },
      series: [
        {
          name: "Ritmo del criadero",
          type: "line",
          smooth: true,
          data: qVals,
          symbol: "none",
          lineStyle: { color: EDITORIAL.petrol, width: 2.6 },
          itemStyle: { color: EDITORIAL.petrol },
          markArea: {
            silent: true,
            itemStyle: { color: "rgba(37, 99, 235, 0.06)" },
            label: {
              show: true,
              position: "insideTopLeft",
              formatter: "Zona cálida (19–30 °C)",
              color: "#1D4ED8",
              fontSize: 10.5,
              fontFamily: "Plus Jakarta Sans",
              distance: 8,
            },
            data: [[{ xAxis: `${TABLA_5_1.T[0]}°C` }, { xAxis: "30°C" }]],
          },
          markLine: {
            silent: true,
            symbol: "none",
            data: [
              {
                yAxis: 1.0,
                lineStyle: { color: "#16A34A", type: "dashed", width: 1.6 },
                label: { formatter: "Meta segura (< 1,0)", color: "#15803D", fontSize: 10.5, fontWeight: 700, position: "insideEndTop" },
              },
              {
                xAxis: idxActual,
                lineStyle: { color: EDITORIAL.pikup, width: 2 },
                label: { formatter: `${temp.toFixed(1)} °C`, color: EDITORIAL.pikup, fontSize: 10.5, fontWeight: 700, position: "end" },
              },
            ],
          },
        },
        {
          name: "Actividad por calor",
          type: "line",
          smooth: true,
          data: r0Vals,
          symbol: "none",
          lineStyle: { color: "#2563EB", width: 1.8, type: "dotted" },
          itemStyle: { color: "#2563EB" },
        },
      ],
    };
  }, [temp, control]);

  const opcionAgua = useMemo(() => {
    const lluvias: number[] = [];
    for (let r = 0; r <= 200; r += 5) lluvias.push(r);
    const serieLluvia = lluvias.map((r) => Number(mosquitosCaldwell(temp, r, humedad, "briere").toFixed(3)));
    const serieGuardada = lluvias.map((r) => Number(mosquitosCaldwell(temp, r, humedad, "inversa").toFixed(3)));
    const idxLluvia = Math.max(0, Math.min(lluvias.length - 1, Math.round(lluvia / 5)));

    return {
      animationDuration: 240,
      grid: { top: 38, bottom: 28, left: 48, right: 16 },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 14,
        itemHeight: 8,
        itemGap: 14,
        textStyle: { color: EDITORIAL.inkSecondary, fontSize: 12, fontFamily: "Plus Jakarta Sans" },
        data: ["Modo lluvia", "Modo agua guardada"],
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: EDITORIAL.white,
        borderColor: EDITORIAL.borderStrong,
        borderWidth: 1,
        padding: [10, 12],
        textStyle: { color: EDITORIAL.ink, fontSize: 12.5, fontFamily: "Plus Jakarta Sans" },
        extraCssText: "box-shadow: 0 8px 24px rgba(17,56,54,0.12); border-radius: 10px;",
      },
      xAxis: {
        type: "category",
        data: lluvias.map((r) => `${r} mm`),
        boundaryGap: false,
        axisLine: { lineStyle: { color: EDITORIAL.borderStrong } },
        axisTick: { show: false },
        axisLabel: { color: EDITORIAL.inkSecondary, fontSize: 11.5, fontFamily: "Plus Jakarta Sans", interval: 7 },
      },
      yAxis: {
        type: "value",
        min: 0,
        splitLine: { lineStyle: { color: "#ECEAE4" } },
        axisLabel: { color: EDITORIAL.inkSecondary, fontSize: 11.5, fontFamily: "Plus Jakarta Sans" },
      },
      series: [
        {
          name: "Modo lluvia",
          type: "line",
          smooth: true,
          data: serieLluvia,
          symbol: "none",
          lineStyle: { color: "#0284C7", width: modoAgua === "lluvia" ? 2.8 : 1.5, opacity: modoAgua === "lluvia" ? 1 : 0.45 },
          areaStyle: modoAgua === "lluvia" ? { color: "rgba(2, 132, 199, 0.14)" } : undefined,
          itemStyle: { color: "#0284C7" },
          markLine: {
            silent: true,
            symbol: "none",
            data: [
              {
                xAxis: idxLluvia,
                lineStyle: { color: EDITORIAL.pikup, width: 2 },
                label: { formatter: `${lluvia} mm`, color: EDITORIAL.pikup, fontSize: 10.5, fontWeight: 700, position: "end" },
              },
            ],
          },
        },
        {
          name: "Modo agua guardada",
          type: "line",
          smooth: true,
          data: serieGuardada,
          symbol: "none",
          lineStyle: { color: EDITORIAL.petrol, width: modoAgua === "almacenada" ? 2.8 : 1.5, type: modoAgua === "almacenada" ? "solid" : "dashed", opacity: modoAgua === "almacenada" ? 1 : 0.55 },
          areaStyle: modoAgua === "almacenada" ? { color: "rgba(20, 61, 58, 0.14)" } : undefined,
          itemStyle: { color: EDITORIAL.petrol },
        },
      ],
    };
  }, [temp, lluvia, humedad, modoAgua]);

  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
        gap: 3,
      }}
    >
      <Box
        sx={{
          p: 2.5,
          borderRadius: 2,
          bgcolor: EDITORIAL.white,
          border: `1px solid ${EDITORIAL.border}`,
        }}
      >
        <Typography className="font-editorial" sx={{ fontSize: "1.1rem", fontWeight: 600, color: EDITORIAL.ink }}>
          ¿Qué pasa en los próximos 90 días?
        </Typography>
        <Typography sx={{ fontSize: "0.84rem", color: EDITORIAL.inkSecondary, mb: 1.5 }}>
          Compara cómo evoluciona el criadero con tu control frente a no intervenir.
        </Typography>
        <ReactEchart echarts={echarts} option={opcionEvolucion} notMerge sx={{ height: "245px !important" }} />
      </Box>

      <Box
        sx={{
          p: 2.5,
          borderRadius: 2,
          bgcolor: EDITORIAL.white,
          border: `1px solid ${EDITORIAL.border}`,
        }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" gap={1.5} mb={0.5} flexWrap="wrap">
          <Box>
            <Typography className="font-editorial" sx={{ fontSize: "1.1rem", fontWeight: 600, color: EDITORIAL.ink }}>
              {vistaDerecha === "agua"
                ? "¿Cómo influyen la lluvia y el agua guardada?"
                : "¿A qué temperatura se dispara el mosquito?"}
            </Typography>
            <Typography sx={{ fontSize: "0.83rem", color: EDITORIAL.inkSecondary }}>
              {vistaDerecha === "agua"
                ? `Curva en vivo a ${temp.toFixed(1)} °C y ${humedad} % de humedad (línea roja: ${lluvia} mm).`
                : "Cuando la curva baja de la línea verde (1,0), el criadero se apaga solo."}
            </Typography>
          </Box>

          <Stack direction="row" sx={{ border: `1px solid ${EDITORIAL.border}`, borderRadius: 1, overflow: "hidden", flexShrink: 0 }}>
            {(
              [
                { id: "agua", label: "Agua y lluvia" },
                { id: "temperatura", label: "Temperatura" },
              ] as const
            ).map((v) => (
              <ButtonBase
                key={v.id}
                onClick={() => setVistaDerecha(v.id)}
                sx={{
                  px: 1.05,
                  py: 0.35,
                  fontSize: "0.74rem",
                  fontWeight: 700,
                  bgcolor: vistaDerecha === v.id ? EDITORIAL.petrol : EDITORIAL.white,
                  color: vistaDerecha === v.id ? "#FFFFFF" : EDITORIAL.inkSecondary,
                }}
              >
                {v.label}
              </ButtonBase>
            ))}
          </Stack>
        </Stack>

        <Box mt={1}>
          <ReactEchart
            echarts={echarts}
            option={vistaDerecha === "agua" ? opcionAgua : opcionTermica}
            notMerge
            sx={{ height: "245px !important" }}
          />
        </Box>
      </Box>
    </Box>
  );
};

export default CurvasBiologicasChart;
