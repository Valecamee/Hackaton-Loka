import { useMemo } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import { useTheme } from "@mui/material";
import * as echarts from "echarts/core";
import { ScatterChart } from "echarts/charts";
import { GeoComponent, TooltipComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import ReactEchart from "components/base/ReactEchart";
import IconifyIcon from "components/base/IconifyIcon";
import geojson from "data/colombia_departamentos.json";
import {
  entidades,
  coordenadasDistritos,
  colorMetrica,
  METRICAS,
  SEMAFORO,
  SIN_DATOS,
  Metrica,
  Entidad,
  num,
  pct,
  dec,
} from "data/tablero";

echarts.use([ScatterChart, GeoComponent, TooltipComponent, CanvasRenderer]);
// eslint-disable-next-line @typescript-eslint/no-explicit-any
echarts.registerMap("colombia", geojson as any);

const porId = new Map(entidades.map((e) => [e.id, e]));
const idsMapa: string[] = geojson.features.map((f) => f.properties.id);
const nombreMapa = new Map(
  geojson.features.map((f) => [f.properties.id, f.properties.nombre]),
);

// Entidades que se dibujan como punto: los distritos y San Andrés (sus islas casi no se ven).
const puntos: Record<string, [number, number]> = {
  ...coordenadasDistritos,
  "88": [-81.7, 12.55],
};

const textoTooltip = (id: string) => {
  const e = porId.get(id);
  if (!e) return `<b>${nombreMapa.get(id) ?? id}</b><br/>Sin datos en el modelo`;
  const s = SEMAFORO[e.semaforo];
  return [
    `<b>${e.nombre}</b>${e.tipo === "distrito" ? " (distrito)" : ""}`,
    `Casos última semana: <b>${num(e.casos)}</b>`,
    `Esperados en 4 semanas: <b>${num(e.suma4)}</b>`,
    `Alerta próxima semana: <b>${pct(e.p1)}</b>${e.a1 ? " · activada" : ""}`,
    `Alerta próximas 4 semanas: <b>${pct(e.p4)}</b>${e.a4 ? " · activada" : ""}`,
    `Incidencia a 4 sem.: <b>${dec(e.incid4)}</b> por 100.000`,
    `Control Q(T): <b>${s.corto}</b>`,
  ].join("<br/>");
};

interface MapaAlertasProps {
  metrica: Metrica;
  onMetrica: (m: Metrica) => void;
  seleccion: string;
  onSeleccion: (id: string) => void;
}

const Leyenda = ({ metrica }: { metrica: Metrica }) => {
  const item = (color: string, texto: string, icono?: string, redondo = false) => (
    <Stack key={texto} alignItems="center" spacing={0.75}>
      {icono ? (
        <IconifyIcon icon={icono} sx={{ color }} fontSize="h6.fontSize" />
      ) : (
        <Box
          width={14}
          height={14}
          borderRadius={redondo ? "50%" : 1}
          bgcolor={color}
          border={redondo ? "2px solid white" : undefined}
          boxShadow={redondo ? "0 0 0 1px #A3AED0" : undefined}
        />
      )}
      <Typography variant="caption" color="text.secondary" fontWeight={500}>
        {texto}
      </Typography>
    </Stack>
  );
  const clases = METRICAS[metrica].clases;
  return (
    <Stack direction="row" flexWrap="wrap" columnGap={2} rowGap={0.75}>
      {clases
        ? clases.map((c) => item(c.color, c.etiqueta))
        : Object.values(SEMAFORO).map((s) => item(s.color, s.corto, s.icono))}
      {item(SIN_DATOS, "Sin datos")}
      {item("#A3AED0", "Distrito o isla (punto)", undefined, true)}
    </Stack>
  );
};

const MapaAlertas = ({ metrica, onMetrica, seleccion, onSeleccion }: MapaAlertasProps) => {
  const theme = useTheme();

  const option = useMemo(() => {
    const borde = theme.palette.text.primary;
    const regiones = idsMapa.map((id) => {
      const color = colorMetrica(porId.get(id), metrica);
      const sel = id === seleccion;
      return {
        name: id,
        itemStyle: {
          areaColor: color,
          borderColor: sel ? borde : "#fff",
          borderWidth: sel ? 2.5 : 1,
        },
        emphasis: {
          itemStyle: { areaColor: color, borderColor: borde, borderWidth: 2 },
          label: { show: false },
        },
      };
    });

    const datosPuntos = Object.entries(puntos)
      .filter(([id]) => porId.has(id))
      .map(([id, coord]) => ({
        name: id,
        value: coord,
        itemStyle: {
          color: colorMetrica(porId.get(id) as Entidad, metrica),
          borderColor: id === seleccion ? borde : "#fff",
          borderWidth: id === seleccion ? 3 : 2,
          shadowColor: "rgba(43,54,116,0.35)",
          shadowBlur: 4,
        },
      }));

    return {
      tooltip: {
        trigger: "item",
        backgroundColor: theme.palette.text.primary,
        borderWidth: 0,
        padding: [10, 14],
        textStyle: {
          color: "#fff",
          fontFamily: theme.typography.fontFamily,
          fontSize: 12,
        },
        extraCssText: "border-radius: 10px; box-shadow: none; line-height: 1.6",
        formatter: (p: { name: string }) => textoTooltip(p.name),
      },
      geo: {
        map: "colombia",
        nameProperty: "id",
        roam: true,
        scaleLimit: { min: 1, max: 6 },
        aspectScale: 1,
        layoutCenter: ["50%", "50%"],
        layoutSize: "100%",
        selectedMode: false,
        label: { show: false },
        tooltip: { show: true },
        itemStyle: { borderColor: "#fff", borderWidth: 1, areaColor: SIN_DATOS },
        regions: regiones,
      },
      series: [
        {
          type: "scatter",
          coordinateSystem: "geo",
          symbolSize: 13,
          data: datosPuntos,
          emphasis: { scale: 1.4 },
          zlevel: 1,
        },
      ],
    };
  }, [metrica, seleccion, theme]);

  return (
    <Paper sx={{ height: 1 }}>
      <Stack
        direction={{ xs: "column", sm: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", sm: "center" }}
        spacing={1.5}
      >
        <div>
          <Typography variant="h5">Mapa por departamento</Typography>
          <Typography variant="body2" color="text.secondary">
            {METRICAS[metrica].titulo}
          </Typography>
        </div>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={metrica}
          onChange={(_, v: Metrica | null) => v && onMetrica(v)}
          sx={{ flexWrap: "wrap" }}
        >
          {(Object.keys(METRICAS) as Metrica[]).map((m) => (
            <ToggleButton
              key={m}
              value={m}
              sx={{ textTransform: "none", px: 1.5, fontSize: "0.8125rem" }}
            >
              {METRICAS[m].corto}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Stack>

      <ReactEchart
        echarts={echarts}
        option={option}
        onEvents={{
          click: (p: { name: string }) => porId.has(p.name) && onSeleccion(p.name),
        }}
        sx={{ height: "520px !important", width: 1, mt: 1 }}
      />

      <Leyenda metrica={metrica} />
      <Typography variant="caption" color="text.secondary" fontWeight={400} mt={1} component="p">
        Haz clic en un departamento o punto para ver su detalle. Rueda del mouse para acercar.
      </Typography>
    </Paper>
  );
};

export default MapaAlertas;
