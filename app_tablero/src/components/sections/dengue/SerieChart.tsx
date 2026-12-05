import { useMemo } from "react";
import { SxProps, useTheme } from "@mui/material";
import * as echarts from "echarts/core";
import { LineChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import ReactEchart from "components/base/ReactEchart";
import { Entidad, CANAL, Zona, fechaCorta, num } from "data/tablero";
import { tinta } from "theme/colors";

echarts.use([
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  CanvasRenderer,
]);

interface SerieChartProps {
  entidad: Entidad;
  sx?: SxProps;
}

const SerieChart = ({ entidad, sx }: SerieChartProps) => {
  const theme = useTheme();

  const option = useMemo(() => {
    const { serie, pron } = entidad;
    const nObs = serie.length;
    const fechas = [...serie.map((p) => p.f), ...pron.map((p) => p.f)];
    const vacio = (n: number) => Array<number | null>(n).fill(null);
    const tienePron = pron.every((p) => p.y !== null);
    const ultimo = serie[nObs - 1]?.y ?? null;

    const observado = [...serie.map((p) => p.y), ...vacio(pron.length)];
    // El pronóstico arranca en la última semana observada para que la línea sea continua.
    const pronostico = tienePron
      ? [
          ...vacio(nObs - 1),
          { value: ultimo, symbol: "none" },
          ...pron.map((p) => p.y),
        ]
      : vacio(fechas.length);
    const banda = (lo: "lo80" | "lo95", hi: "hi80" | "hi95") => ({
      base: tienePron
        ? [...vacio(nObs - 1), ultimo, ...pron.map((p) => p[lo])]
        : [],
      ancho: tienePron
        ? [
            ...vacio(nObs - 1),
            0,
            ...pron.map((p) => (p[hi] ?? 0) - (p[lo] ?? 0)),
          ]
        : [],
    });
    const b95 = banda("lo95", "hi95");
    const b80 = banda("lo80", "hi80");
    const texto = theme.palette.text.secondary;
    const gris = theme.palette.grey[700];
    const LINEA = tinta[900];

    // Canal endémico al estilo del INS: franjas de color apiladas detrás de los casos. El eje se
    // ajusta a los casos (no al límite superior), así que si el límite queda muy alto la franja roja
    // no alcanza a verse: eso también es información.
    const canales = [...serie.map((p) => p.c), ...pron.map((p) => p.c)];
    const maxDatos = Math.max(
      1,
      ...serie.map((p) => p.y ?? 0),
      ...pron.map((p) => p.hi95 ?? p.y ?? 0),
    );
    const techo = Math.ceil((maxDatos * 1.2) / 10) * 10;
    const tramo = (z: Zona) =>
      canales.map((c) => {
        if (!c) return null;
        const li = Math.min(c.li, techo);
        const me = Math.min(c.me, techo);
        const ls = Math.min(c.ls, techo);
        return z === "debajo"
          ? li
          : z === "esperado"
            ? me - li
            : z === "alarma"
              ? ls - me
              : techo - ls;
      });
    const zonasDeAbajo: Zona[] = ["debajo", "esperado", "alarma", "brote"];
    const canalSeries = zonasDeAbajo.map((z) => ({
      name: CANAL[z].corto,
      type: "line",
      data: tramo(z),
      stack: "canal",
      symbol: "none",
      silent: true,
      lineStyle: { opacity: 0 },
      areaStyle: { color: CANAL[z].color, opacity: 0.55 },
      itemStyle: { color: CANAL[z].color },
      tooltip: { show: false },
      z: 0,
    }));

    const bandaSeries = (
      nombre: string,
      b: { base: (number | null)[]; ancho: (number | null)[] },
      opacidad: number,
    ) => [
      {
        name: `${nombre} base`,
        type: "line",
        data: b.base,
        stack: nombre,
        lineStyle: { opacity: 0 },
        symbol: "none",
        silent: true,
        tooltip: { show: false },
      },
      {
        name: nombre,
        type: "line",
        data: b.ancho,
        stack: nombre,
        lineStyle: { opacity: 0 },
        areaStyle: { color: LINEA, opacity: opacidad },
        itemStyle: { color: LINEA, opacity: opacidad + 0.2 },
        symbol: "none",
        silent: true,
      },
    ];

    return {
      animation: false,
      grid: { top: 44, bottom: 28, left: 44, right: 12 },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 18,
        itemHeight: 10,
        textStyle: { color: texto, fontFamily: theme.typography.fontFamily },
        data: [
          "Observado",
          "Pronóstico",
          "IC 80 %",
          "IC 95 %",
          ...zonasDeAbajo.map((z) => CANAL[z].corto).reverse(),
        ],
      },
      tooltip: {
        trigger: "axis",
        transitionDuration: 0,
        axisPointer: { type: "line", lineStyle: { color: gris } },
        backgroundColor: theme.palette.text.primary,
        borderWidth: 0,
        padding: [10, 14],
        textStyle: {
          color: "#fff",
          fontFamily: theme.typography.fontFamily,
          fontSize: 12,
        },
        extraCssText: "border-radius: 10px; box-shadow: none; line-height: 1.6",
        formatter: (ps: { dataIndex: number }[]) => {
          const i = ps[0].dataIndex;
          const lineas = [`<b>Semana del ${fechaCorta(fechas[i])}</b>`];
          if (i < nObs) {
            lineas.push(`Casos observados: <b>${num(serie[i].y)}</b>`);
          } else {
            const p = pron[i - nObs];
            lineas.push(`Pronóstico (${p.h} sem.): <b>${num(p.y)}</b>`);
            lineas.push(`80 %: ${num(p.lo80)} – ${num(p.hi80)}`);
            lineas.push(`95 %: ${num(p.lo95)} – ${num(p.hi95)}`);
          }
          const c = canales[i];
          if (c)
            lineas.push(
              `Canal: esperado ${num(Math.round(c.li))}–${num(Math.round(c.me))}, límite superior ${num(Math.round(c.ls))}`,
            );
          return lineas.join("<br/>");
        },
      },
      xAxis: {
        type: "category",
        data: fechas,
        boundaryGap: false,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: theme.palette.grey[500] } },
        axisLabel: {
          color: texto,
          fontSize: 11,
          interval: (i: number) => i % 13 === 0,
          formatter: (f: string) => fechaCorta(f),
        },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: techo,
        splitLine: { lineStyle: { color: theme.palette.grey[300] } },
        axisLabel: { color: texto, fontSize: 11 },
      },
      series: [
        ...canalSeries,
        ...bandaSeries("IC 95 %", b95, 0.1),
        ...bandaSeries("IC 80 %", b80, 0.18),
        {
          name: "Observado",
          type: "line",
          data: observado,
          symbol: "circle",
          showSymbol: false,
          symbolSize: 8,
          lineStyle: { color: LINEA, width: 2 },
          itemStyle: { color: LINEA, borderColor: "#fff", borderWidth: 2 },
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: gris, type: "dotted" },
            label: { formatter: "hoy", color: texto, position: "insideEndTop" },
            data: [{ xAxis: nObs - 1 }],
          },
        },
        {
          name: "Pronóstico",
          type: "line",
          data: pronostico,
          symbol: "circle",
          symbolSize: 8,
          showSymbol: true,
          lineStyle: { color: LINEA, width: 2, type: "dashed" },
          itemStyle: { color: LINEA, borderColor: "#fff", borderWidth: 2 },
        },
      ],
    };
  }, [entidad, theme]);

  return <ReactEchart echarts={echarts} option={option} notMerge sx={sx} />;
};

export default SerieChart;
