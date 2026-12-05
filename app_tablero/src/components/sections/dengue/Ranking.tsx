import { useMemo } from "react";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material";
import * as echarts from "echarts/core";
import { BarChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import ReactEchart from "components/base/ReactEchart";
import { tablero, departamentos, OBSERVADO, pct, num } from "data/tablero";

echarts.use([
  BarChart,
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  CanvasRenderer,
]);

const N = 12;

interface RankingProps {
  seleccion: string;
  onSeleccion: (id: string) => void;
}

const Ranking = ({ seleccion, onSeleccion }: RankingProps) => {
  const theme = useTheme();
  // Los N departamentos con mayor probabilidad; el primero queda arriba.
  const top = useMemo(
    () =>
      [...departamentos]
        .sort((a, b) => b.p4 - a.p4)
        .slice(0, N)
        .reverse(),
    [],
  );
  const umbral = tablero.umbral_alerta.alerta_4sem;

  const option = useMemo(() => {
    const texto = theme.palette.text.secondary;
    return {
      animationDuration: 300,
      animationEasing: "cubicOut",
      animationDurationUpdate: 150,
      grid: { top: 28, bottom: 24, left: 8, right: 48, containLabel: true },
      tooltip: {
        trigger: "item",
        transitionDuration: 0,
        backgroundColor: theme.palette.text.primary,
        borderWidth: 0,
        padding: [10, 14],
        textStyle: {
          color: "#fff",
          fontFamily: theme.typography.fontFamily,
          fontSize: 12,
        },
        extraCssText: "border-radius: 10px; box-shadow: none; line-height: 1.6",
        formatter: (p: { dataIndex: number }) => {
          const e = top[p.dataIndex];
          return `<b>${e.nombre}</b><br/>Probabilidad a 4 semanas: <b>${pct(e.p4)}</b><br/>Casos esperados: ${num(e.suma4)}`;
        },
      },
      xAxis: {
        type: "value",
        min: 0,
        max: 1,
        splitLine: { lineStyle: { color: theme.palette.grey[300] } },
        axisLabel: {
          color: texto,
          fontSize: 11,
          formatter: (v: number) => `${v * 100} %`,
        },
      },
      yAxis: {
        type: "category",
        data: top.map((e) => e.nombre),
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: {
          color: theme.palette.text.primary,
          fontSize: 12,
          fontWeight: 500,
          fontFamily: theme.typography.fontFamily,
        },
      },
      series: [
        {
          type: "bar",
          barWidth: 12,
          data: top.map((e) => ({
            value: e.p4,
            itemStyle: {
              color: OBSERVADO,
              borderRadius: [0, 4, 4, 0],
              opacity:
                seleccion === e.id || !top.some((t) => t.id === seleccion)
                  ? 1
                  : 0.55,
            },
          })),
          label: {
            show: true,
            position: "right",
            color: texto,
            fontSize: 11,
            formatter: (p: { value: number }) => pct(p.value),
          },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: theme.palette.text.primary, type: "dashed" },
            label: {
              formatter: `umbral ${pct(umbral)}`,
              color: theme.palette.text.primary,
              fontSize: 11,
              position: "end",
            },
            data: [{ xAxis: umbral }],
          },
        },
      ],
    };
  }, [theme, top, seleccion, umbral]);

  return (
    <Paper sx={{ height: 1 }}>
      <Typography variant="h5">Departamentos con mayor riesgo</Typography>
      <Typography variant="body2" color="text.secondary">
        Probabilidad de superar el umbral en las próximas 4 semanas. Por encima
        de la línea se activa la alerta.
      </Typography>
      <ReactEchart
        echarts={echarts}
        option={option}
        onEvents={{
          click: (p: { dataIndex: number }) => onSeleccion(top[p.dataIndex].id),
        }}
        sx={{ height: "380px !important", width: 1, mt: 1 }}
      />
    </Paper>
  );
};

export default Ranking;
