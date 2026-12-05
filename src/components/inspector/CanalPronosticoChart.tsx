import { useMemo } from "react";
import * as echarts from "echarts/core";
import { LineChart, ScatterChart } from "echarts/charts";
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  MarkAreaComponent,
} from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import ReactEchart from "components/base/ReactEchart";
import type {
  DatosRebobinar2025,
  EntidadObservatorio,
  ZonaINS,
} from "types/observatorio";
import {
  CANAL_INS,
  EDITORIAL,
  fmtFechaCorta,
  fmtNum,
  resolverEstado2025,
} from "lib/themeTokens";

echarts.use([
  LineChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  MarkLineComponent,
  MarkAreaComponent,
  CanvasRenderer,
]);

interface CanalPronosticoChartProps {
  entidad: EntidadObservatorio;
  modo: "actual" | "rebobinar";
  rebobinar?: DatosRebobinar2025;
  semanaIdx2025?: number;
  height?: number;
  mostrarCanal?: boolean;
  mostrarBandas?: boolean;
}

const CanalPronosticoChart = ({
  entidad,
  modo,
  rebobinar,
  semanaIdx2025 = 0,
  height = 224,
  mostrarCanal = true,
  mostrarBandas = true,
}: CanalPronosticoChartProps) => {
  const option = useMemo(() => {
    if (modo === "rebobinar" && rebobinar) {
      const frames = rebobinar.frames;
      const eid = entidad.id;
      const fechas = frames.map((f) => `SE ${String(f.num_semana).padStart(2, "0")}`);
      const obsHasta = frames.map((f, i) => (i <= semanaIdx2025 ? f.entidades[eid]?.y ?? null : null));
      const obsFuturo = frames.map((f, i) => (i >= semanaIdx2025 ? f.entidades[eid]?.y ?? null : null));
      const pred4 = frames.map((f, i) => (i <= semanaIdx2025 ? f.entidades[eid]?.p4_eval ?? null : null));
      const umbral = frames.map((f) => f.entidades[eid]?.u ?? null);

      const puntosAlertaTemprana = frames
        .map((f, i) => {
          const st = f.entidades[eid];
          if (i <= semanaIdx2025 && st?.early && st.y !== null) {
            return { value: [i, st.y] };
          }
          return null;
        })
        .filter(Boolean);

      return {
        animation: false,
        grid: { top: 48, bottom: 26, left: 42, right: 14 },
        legend: {
          top: 0,
          left: 0,
          itemWidth: 11,
          itemHeight: 7,
          itemGap: 8,
          textStyle: { color: EDITORIAL.inkSecondary, fontSize: 10.5, fontFamily: "Plus Jakarta Sans" },
          data: ["Casos reales", "Estimado −4s", "Umbral brote", "Alerta temprana"],
        },
        tooltip: {
          trigger: "axis",
          backgroundColor: EDITORIAL.white,
          borderColor: EDITORIAL.borderStrong,
          borderWidth: 1,
          padding: [10, 12],
          textStyle: { color: EDITORIAL.ink, fontSize: 12, fontFamily: "Plus Jakarta Sans" },
          extraCssText: "box-shadow: 0 8px 22px rgba(0,0,0,0.14); border-radius: 10px;",
          formatter: (params: { dataIndex: number }[]) => {
            const idx = params[0]?.dataIndex ?? 0;
            const fr = frames[idx];
            const st = fr?.entidades[eid];
            if (!fr || !st) return "";
            const est = resolverEstado2025(st);
            return [
              `<b>Semana ${fr.num_semana} de 2025</b> <span style="color:#64748B">(${fr.fecha})</span>`,
              `Casos reales: <b>${fmtNum(st.y)}</b>`,
              `Pronóstico 4 sem. antes: <b style="color:#2563EB">${fmtNum(st.p4_eval)}</b>`,
              `Umbral de brote: ${fmtNum(st.u)}`,
              `<span style="color:${est.textColor};font-weight:700">${est.etiquetaBadge}${st.early && st.ventaja > 0 ? ` (+${st.ventaja} sem. de ventaja)` : ""}</span>`,
            ].join("<br/>");
          },
        },
        xAxis: {
          type: "category",
          data: fechas,
          boundaryGap: false,
          axisLine: { lineStyle: { color: EDITORIAL.borderStrong } },
          axisTick: { show: false },
          axisLabel: { color: EDITORIAL.inkSecondary, fontSize: 11, fontFamily: "Plus Jakarta Sans", interval: 9 },
        },
        yAxis: {
          type: "value",
          min: 0,
          splitLine: { lineStyle: { color: "#EFECE6" } },
          axisLabel: { color: EDITORIAL.inkSecondary, fontSize: 11, fontFamily: "Plus Jakarta Sans" },
        },
        series: [
          {
            name: "Umbral brote",
            type: "line",
            data: umbral,
            symbol: "none",
            lineStyle: { color: "#DC2626", width: 1.4, type: "dashed", opacity: 0.72 },
            itemStyle: { color: "#DC2626" },
          },
          {
            name: "Resto 2025",
            type: "line",
            data: obsFuturo,
            symbol: "none",
            lineStyle: { color: "#CBD5E1", width: 1.5, type: "dotted" },
            tooltip: { show: false },
          },
          {
            name: "Estimado −4s",
            type: "line",
            data: pred4,
            symbol: "none",
            lineStyle: { color: "#2563EB", width: 2, type: "dashed" },
            itemStyle: { color: "#2563EB" },
          },
          {
            name: "Casos reales",
            type: "line",
            data: obsHasta,
            symbol: "none",
            lineStyle: { color: EDITORIAL.ink, width: 2.3 },
            itemStyle: { color: EDITORIAL.ink },
            markLine: {
              silent: true,
              symbol: "none",
              lineStyle: { color: EDITORIAL.petrol, width: 1.5 },
              label: {
                formatter: `Sem. ${String(frames[semanaIdx2025]?.num_semana ?? 1).padStart(2, "0")}`,
                color: EDITORIAL.petrol,
                fontSize: 10.5,
                fontWeight: 700,
                fontFamily: "Plus Jakarta Sans",
                position: "insideEndTop",
              },
              data: [{ xAxis: semanaIdx2025 }],
            },
          },
          {
            name: "Alerta temprana",
            type: "scatter",
            data: puntosAlertaTemprana,
            symbolSize: 8.5,
            itemStyle: { color: "#EAB308", borderColor: "#111827", borderWidth: 1.5 },
            z: 6,
          },
        ],
      };
    }

    // MODO ACTUAL: 32 semanas observadas + pronóstico h=1..8 sobre franjas INS/OPS exactas
    const serieReciente = entidad.serie.slice(-32);
    const pron = entidad.pron;
    const nObs = serieReciente.length;
    const fechas = [...serieReciente.map((p) => p.f), ...pron.map((p) => p.f)];
    const vacio = (n: number) => Array<number | null>(n).fill(null);
    const tienePron = pron.every((p) => p.y !== null);
    const ultimo = serieReciente[nObs - 1]?.y ?? null;

    const observado = [...serieReciente.map((p) => p.y), ...vacio(pron.length)];
    const pronostico = tienePron
      ? [...vacio(nObs - 1), { value: ultimo, symbol: "none" }, ...pron.map((p) => p.y)]
      : vacio(fechas.length);

    const umbralSerie = [...serieReciente.map((p) => p.u), ...pron.map(() => entidad.umbral_p90)];

    const canales = [...serieReciente.map((p) => p.c), ...pron.map((p) => p.c)];
    const maxDatos = Math.max(
      10,
      ...serieReciente.map((p) => p.y ?? 0),
      ...pron.map((p) => p.hi95 ?? p.y ?? 0),
      ...canales.map((c) => (c ? Math.min(c.ls * 1.15, (entidad.casos ?? 50) * 3.5 + 40) : 0)),
    );
    const techo = Math.ceil((maxDatos * 1.14) / 10) * 10;

    const tramo = (z: ZonaINS) =>
      canales.map((c) => {
        if (!c) return null;
        const li = Math.min(c.li, techo);
        const me = Math.min(c.me, techo);
        const ls = Math.min(c.ls, techo);
        if (z === "exito") return li;
        if (z === "seguridad") return Math.max(0, me - li);
        if (z === "alarma") return Math.max(0, ls - me);
        return Math.max(0, techo - ls);
      });

    const zonasAbajo: ZonaINS[] = ["exito", "seguridad", "alarma", "epidemia"];
    const canalSeries = zonasAbajo.map((z) => ({
      name: CANAL_INS[z].corto,
      type: "line",
      data: tramo(z),
      stack: "canal",
      symbol: "none",
      silent: true,
      lineStyle: { opacity: 0 },
      areaStyle: { color: CANAL_INS[z].color, opacity: z === "epidemia" ? 0.13 : 0.18 },
      itemStyle: { color: CANAL_INS[z].color },
      tooltip: { show: false },
      z: 0,
    }));

    const banda = (lo: "lo80" | "lo95", hi: "hi80" | "hi95") => ({
      base: tienePron ? [...vacio(nObs - 1), ultimo, ...pron.map((p) => p[lo])] : [],
      ancho: tienePron
        ? [...vacio(nObs - 1), 0, ...pron.map((p) => Math.max(0, (p[hi] ?? 0) - (p[lo] ?? 0)))]
        : [],
    });
    const b95 = banda("lo95", "hi95");
    const b80 = banda("lo80", "hi80");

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
        z: 2,
      },
      {
        name: nombre,
        type: "line",
        data: b.ancho,
        stack: nombre,
        lineStyle: { opacity: 0 },
        areaStyle: { color: EDITORIAL.petrol, opacity: opacidad },
        itemStyle: { color: EDITORIAL.petrol },
        symbol: "none",
        silent: true,
        z: 2,
      },
    ];

    return {
      animation: false,
      grid: { top: 32, bottom: 26, left: 42, right: 14 },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 12,
        itemHeight: 8,
        itemGap: 12,
        textStyle: { color: EDITORIAL.inkSecondary, fontSize: 11, fontFamily: "Plus Jakarta Sans" },
        data: mostrarBandas ? ["Casos reales", "Pronóstico", "Rango probable"] : ["Casos reales", "Pronóstico"],
      },
      tooltip: {
        trigger: "axis",
        backgroundColor: EDITORIAL.white,
        borderColor: EDITORIAL.borderStrong,
        borderWidth: 1,
        padding: [10, 12],
        textStyle: { color: EDITORIAL.ink, fontSize: 12, fontFamily: "Plus Jakarta Sans" },
        extraCssText: "box-shadow: 0 8px 22px rgba(0,0,0,0.14); border-radius: 10px;",
        formatter: (ps: { dataIndex: number }[]) => {
          const i = ps[0]?.dataIndex ?? 0;
          const lineas = [`<b>${fmtFechaCorta(fechas[i])}</b>`];
          if (i < nObs) {
            const pt = serieReciente[i];
            lineas.push(`Semana ${pt.s % 100} · Casos reales: <b>${fmtNum(pt.y)}</b>`);
          } else {
            const p = pron[i - nObs];
            lineas.push(`En +${p.h} sem. · Estimado: <b style="color:#143D3A">${fmtNum(p.y)} casos</b>`);
            lineas.push(`Rango probable: ${fmtNum(p.lo80)} a ${fmtNum(p.hi80)}`);
          }
          const c = canales[i];
          if (c) {
            lineas.push(
              `<span style="color:#4B5563">Esperado: ${fmtNum(c.li)}–${fmtNum(c.me)} · Brote desde ${fmtNum(c.ls)}</span>`,
            );
          }
          return lineas.join("<br/>");
        },
      },
      xAxis: {
        type: "category",
        data: fechas,
        boundaryGap: false,
        axisTick: { show: false },
        axisLine: { lineStyle: { color: EDITORIAL.borderStrong } },
        axisLabel: {
          color: EDITORIAL.inkSecondary,
          fontSize: 11,
          fontFamily: "Plus Jakarta Sans",
          interval: (i: number) =>
            i === 0 || i === Math.floor(nObs / 2) || i === nObs - 1 || i === fechas.length - 1,
          formatter: (f: string) => fmtFechaCorta(f),
        },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: techo,
        splitLine: { lineStyle: { color: "#EFECE6" } },
        axisLabel: { color: EDITORIAL.inkSecondary, fontSize: 11, fontFamily: "Plus Jakarta Sans" },
      },
      series: [
        ...(mostrarCanal ? canalSeries : []),
        ...(mostrarBandas ? bandaSeries("Rango amplio", b95, 0.13) : []),
        ...(mostrarBandas ? bandaSeries("Rango probable", b80, 0.28) : []),
        {
          name: "Umbral brote",
          type: "line",
          data: umbralSerie,
          symbol: "none",
          lineStyle: { color: "#854D0E", width: 1.2, type: "dotted", opacity: 0.75 },
          itemStyle: { color: "#EAB308" },
          z: 3,
        },
        {
          name: "Casos reales",
          type: "line",
          data: observado,
          symbol: "circle",
          showSymbol: false,
          symbolSize: 5.5,
          lineStyle: { color: EDITORIAL.ink, width: 2.3 },
          itemStyle: { color: EDITORIAL.ink, borderColor: "#FFFFFF", borderWidth: 1.5 },
          z: 5,
          markLine: {
            silent: true,
            symbol: "none",
            lineStyle: { color: "#64748B", type: "dashed" },
            label: {
              formatter: "HOY",
              color: EDITORIAL.ink,
              fontSize: 10,
              fontWeight: 700,
              fontFamily: "Plus Jakarta Sans",
              position: "insideEndTop",
            },
            data: [{ xAxis: nObs - 1 }],
          },
        },
        {
          name: "Pronóstico",
          type: "line",
          data: pronostico,
          symbol: "circle",
          symbolSize: 5.5,
          showSymbol: true,
          lineStyle: { color: EDITORIAL.petrol, width: 2.4, type: "dashed" },
          itemStyle: { color: EDITORIAL.petrol, borderColor: "#FFFFFF", borderWidth: 1.5 },
          z: 6,
        },
      ],
    };
  }, [entidad, modo, rebobinar, semanaIdx2025, mostrarCanal, mostrarBandas]);

  return (
    <ReactEchart
      echarts={echarts}
      option={option}
      notMerge
      sx={{ height: `${height}px !important`, width: "100%" }}
    />
  );
};

export default CanalPronosticoChart;
