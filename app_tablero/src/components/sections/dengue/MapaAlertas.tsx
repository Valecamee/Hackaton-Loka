import { useEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import maplibregl, {
  type ExpressionSpecification,
  type GeoJSONSource,
  type Map as MapaGL,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import IconifyIcon from "components/base/IconifyIcon";
import Segmentado from "components/base/Segmentado";
import departamentosGeo from "data/colombia_departamentos.json";
import mascara from "data/colombia_mascara.json";
import contorno from "data/colombia_contorno.json";
import {
  entidades,
  coordenadasDistritos,
  colorMetrica,
  METRICAS,
  SEMAFORO,
  CANAL,
  ZONAS,
  tablero,
  SIN_DATOS,
  Metrica,
  num,
  pct,
} from "data/tablero";
import { tinta } from "theme/colors";

// Con mouse: arrastrar, rueda y clic derecho para girar. Con el dedo, el mapa pide dos dedos
// para moverse; con uno solo la página sigue desplazándose (si no, el mapa atrapa el scroll).
const punteroFino =
  typeof window !== "undefined" &&
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;
const menosMovimiento =
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const porId = new Map(entidades.map((e) => [e.id, e]));
const nombreMapa = new Map(
  departamentosGeo.features.map((f) => [f.properties.id, f.properties.nombre]),
);

// Distritos y San Andrés se dibujan como punto: sus polígonos casi no se ven a esta escala.
const puntos: Record<string, [number, number]> = {
  ...coordenadasDistritos,
  "88": [-81.7, 12.55],
};

const VISTA: [[number, number], [number, number]] = [
  [-81.8, -4.25],
  [-66.85, 12.65],
];
const INCLINACION = 42;
// Área de los mosaicos descargados (scripts/preparar_relieve.py): fuera de ella no se piden.
const BORDES_RELIEVE: [number, number, number, number] = [-83, -6, -65, 14.5];
const EXAGERACION = 3;

// Ruta absoluta a los mosaicos de elevación (public/relieve): los workers del mapa no
// resuelven rutas relativas, y la app se sirve con base "./".
const urlRelieve = () =>
  new URL("relieve/", document.baseURI).href + "{z}/{x}/{y}.png";

const ROTULOS: { texto: string; lonlat: [number, number]; mar?: boolean }[] = [
  { texto: "Mar Caribe", lonlat: [-76.2, 12.2], mar: true },
  { texto: "Océano Pacífico", lonlat: [-80.1, 3.4], mar: true },
  { texto: "Panamá", lonlat: [-79.6, 8.45] },
  { texto: "Venezuela", lonlat: [-69.2, 9.2] },
  { texto: "Ecuador", lonlat: [-78.3, -1.0] },
  { texto: "Perú", lonlat: [-74.6, -3.7] },
  { texto: "Brasil", lonlat: [-67.6, -1.6] },
];

const colores = (metrica: Metrica): ExpressionSpecification => {
  const pares = departamentosGeo.features.flatMap((f) => [
    f.properties.id,
    colorMetrica(porId.get(f.properties.id), metrica),
  ]);
  return [
    "match",
    ["get", "id"],
    ...pares,
    SIN_DATOS,
  ] as unknown as ExpressionSpecification;
};

const datosPuntos = (metrica: Metrica): GeoJSON.FeatureCollection => ({
  type: "FeatureCollection",
  features: Object.entries(puntos)
    .filter(([id]) => porId.has(id))
    .map(([id, coord]) => ({
      type: "Feature",
      properties: { id, color: colorMetrica(porId.get(id), metrica) },
      geometry: { type: "Point", coordinates: coord },
    })),
});

const filtroId = (id: string | null): ExpressionSpecification => [
  "==",
  ["get", "id"],
  id ?? "",
];

// ---------------------------------------------------------------- tooltip

const Tooltip = ({ id }: { id: string }) => {
  const e = porId.get(id);
  if (!e)
    return (
      <>
        <b>{nombreMapa.get(id) ?? id}</b>
        <br />
        Sin datos en el modelo
      </>
    );
  const fila = (t: string, v: string) => (
    <Stack direction="row" justifyContent="space-between" columnGap={2}>
      <span style={{ opacity: 0.72 }}>{t}</span>
      <b>{v}</b>
    </Stack>
  );
  return (
    <>
      <Box fontWeight={700} fontSize={13} mb={0.5}>
        {e.nombre}
        {e.tipo === "distrito" && (
          <span style={{ fontWeight: 400, opacity: 0.72 }}> · distrito</span>
        )}
      </Box>
      {fila(
        `Canal, semana ${tablero.num_semana}`,
        e.sit ? CANAL[e.sit].corto : "—",
      )}
      {fila("Canal, próximas 4 sem.", e.sit4 ? CANAL[e.sit4].corto : "—")}
      {fila("Casos última semana", num(e.casos))}
      {fila("Esperados en 4 semanas", num(e.suma4))}
      {fila("Prob. alerta 4 semanas", pct(e.p4) + (e.a4 ? " · activa" : ""))}
      {fila("Control Q(T)", SEMAFORO[e.semaforo].corto)}
    </>
  );
};

// ---------------------------------------------------------------- leyenda

const Leyenda = ({ metrica }: { metrica: Metrica }) => {
  const clases = METRICAS[metrica].clases;
  // Canal endémico: las cuatro zonas del INS, con su color y su nombre.
  if (metrica === "sit" || metrica === "sit4")
    return (
      <Stack direction="row" flexWrap="wrap" columnGap={2} rowGap={1}>
        {ZONAS.map((z) => (
          <Stack key={z} direction="row" alignItems="center" spacing={0.75}>
            <Box
              width={12}
              height={12}
              borderRadius={0.5}
              bgcolor={CANAL[z].color}
            />
            <Typography variant="caption" color="text.secondary">
              {CANAL[z].corto}
            </Typography>
          </Stack>
        ))}
      </Stack>
    );
  if (!clases)
    return (
      <Stack direction="row" flexWrap="wrap" columnGap={2.5} rowGap={1}>
        {Object.values(SEMAFORO).map((s) => (
          <Stack
            key={s.corto}
            direction="row"
            alignItems="center"
            spacing={0.75}
          >
            <IconifyIcon icon={s.icono} sx={{ color: s.color }} fontSize={16} />
            <Typography variant="caption" color="text.secondary">
              {s.corto}
            </Typography>
          </Stack>
        ))}
      </Stack>
    );
  // Escala por clases: bloques contiguos con los cortes debajo, como en un atlas.
  const cortes = [
    ...clases.map((c) => c.desde),
    clases[clases.length - 1].hasta,
  ];
  const fmt = (v: number) => `${Math.round(v * 100)}`;
  return (
    <Box flex="1 1 240px" maxWidth={340}>
      <Box display="flex" height={10} borderRadius={0.5} overflow="hidden">
        {clases.map((c) => (
          <Box key={c.etiqueta} flex={1} bgcolor={c.color} />
        ))}
      </Box>
      <Box position="relative" height={16} mt={0.5}>
        {cortes.map((v, i) => (
          <Typography
            key={i}
            variant="caption"
            color="text.secondary"
            position="absolute"
            left={`${(i / clases.length) * 100}%`}
            sx={{
              transform:
                i === 0
                  ? "none"
                  : i === clases.length
                    ? "translateX(-100%)"
                    : "translateX(-50%)",
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap",
            }}
          >
            {fmt(v)}
            {i === clases.length ? " %" : ""}
          </Typography>
        ))}
      </Box>
    </Box>
  );
};

// ---------------------------------------------------------------- controles sobre el mapa

const botonMapa = {
  all: "unset",
  boxSizing: "border-box",
  display: "grid",
  placeItems: "center",
  minWidth: 34,
  height: 34,
  px: 1,
  cursor: "pointer",
  color: "text.primary",
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: "0.02em",
  bgcolor: "common.white",
  touchAction: "manipulation",
  userSelect: "none",
  transition: "transform 140ms var(--ease-out), background-color 140ms ease",
  "&:active": { transform: "scale(0.96)" },
  "@media (hover: hover) and (pointer: fine)": {
    "&:hover": { bgcolor: "grey.200" },
  },
  "&:focus-visible": {
    outline: "2px solid",
    outlineColor: "text.primary",
    outlineOffset: 2,
  },
} as const;

const grupoMapa = {
  display: "flex",
  flexDirection: "column",
  borderRadius: 2,
  overflow: "hidden",
  border: 1,
  borderColor: "divider",
  "& > * + *": { borderTop: 1, borderColor: "divider" },
} as const;

// ---------------------------------------------------------------- mapa

interface MapaAlertasProps {
  metrica: Metrica;
  onMetrica: (m: Metrica) => void;
  seleccion: string;
  onSeleccion: (id: string) => void;
}

const MapaAlertas = ({
  metrica,
  onMetrica,
  seleccion,
  onSeleccion,
}: MapaAlertasProps) => {
  const contenedor = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaGL | null>(null);
  const [listo, setListo] = useState(false);
  const [en3d, setEn3d] = useState(true);
  const [sobre, setSobre] = useState<string | null>(null);
  // El clic llega desde el mapa: se lee siempre la función más reciente.
  const alSeleccionar = useRef(onSeleccion);
  useEffect(() => {
    alSeleccionar.current = onSeleccion;
  }, [onSeleccion]);

  useEffect(() => {
    if (!contenedor.current) return;
    const m = new maplibregl.Map({
      container: contenedor.current,
      bounds: VISTA,
      fitBoundsOptions: { padding: { top: 8, bottom: 8, left: 8, right: 44 } },
      pitch: INCLINACION,
      maxPitch: 70,
      maxBounds: [
        [-92, -14],
        [-56, 22],
      ],
      minZoom: 3.5,
      maxZoom: 9.5,
      attributionControl: false,
      dragRotate: punteroFino,
      touchPitch: false,
      cooperativeGestures: !punteroFino,
      locale: {
        "CooperativeGesturesHandler.WindowsHelpText":
          "Usa Ctrl + rueda para acercar el mapa",
        "CooperativeGesturesHandler.MacHelpText":
          "Usa ⌘ + rueda para acercar el mapa",
        "CooperativeGesturesHandler.MobileHelpText":
          "Usa dos dedos para mover el mapa",
      },
      style: {
        version: 8,
        terrain: { source: "terreno", exaggeration: EXAGERACION },
        sources: {
          relieve: {
            type: "raster-dem",
            tiles: [urlRelieve()],
            encoding: "terrarium",
            tileSize: 256,
            minzoom: 3,
            maxzoom: 7,
            bounds: BORDES_RELIEVE,
          },
          // El terreno 3D usa su propia fuente (MapLibre lo recomienda para no compartir caché).
          terreno: {
            type: "raster-dem",
            tiles: [urlRelieve()],
            encoding: "terrarium",
            tileSize: 256,
            minzoom: 3,
            maxzoom: 7,
            bounds: BORDES_RELIEVE,
          },
          departamentos: {
            type: "geojson",
            data: departamentosGeo as GeoJSON.FeatureCollection,
          },
          mascara: {
            type: "geojson",
            data: mascara as GeoJSON.FeatureCollection,
          },
          contorno: {
            type: "geojson",
            data: contorno as GeoJSON.FeatureCollection,
          },
          puntos: { type: "geojson", data: datosPuntos(metrica) },
        },
        layers: [
          {
            id: "fondo",
            type: "background",
            paint: { "background-color": "#E7EAEA" },
          },
          {
            id: "relleno",
            type: "fill",
            source: "departamentos",
            paint: {
              "fill-color": colores(metrica),
              "fill-color-transition": { duration: 200, delay: 0 },
            },
          },
          // El sombreado va encima del color: oscurece las laderas y deja leer el relieve.
          {
            id: "sombreado",
            type: "hillshade",
            source: "relieve",
            paint: {
              // Luz desde el noroeste, como en la cartografía impresa.
              "hillshade-method": "combined",
              "hillshade-exaggeration": 0.85,
              "hillshade-illumination-direction": 315,
              "hillshade-illumination-altitude": 40,
              "hillshade-shadow-color": "rgba(16, 20, 24, 0.72)",
              "hillshade-highlight-color": "rgba(255, 255, 255, 0.45)",
              "hillshade-accent-color": "rgba(16, 20, 24, 0.3)",
            },
          },
          // Vecinos y mar quedan como contexto: se ve su relieve, pero no compiten.
          {
            id: "mascara",
            type: "fill",
            source: "mascara",
            paint: { "fill-color": "#F6F6F3", "fill-opacity": 0.8 },
          },
          {
            id: "bordes",
            type: "line",
            source: "departamentos",
            paint: {
              "line-color": "#FFFFFF",
              "line-width": [
                "interpolate",
                ["linear"],
                ["zoom"],
                4,
                0.5,
                8,
                1.4,
              ],
              "line-opacity": 0.85,
            },
          },
          {
            id: "pais",
            type: "line",
            source: "contorno",
            paint: {
              "line-color": tinta[900],
              "line-width": 1,
              "line-opacity": 0.55,
            },
          },
          {
            id: "sobre",
            type: "line",
            source: "departamentos",
            filter: filtroId(null),
            paint: { "line-color": tinta[900], "line-width": 1.5 },
          },
          {
            id: "elegido",
            type: "line",
            source: "departamentos",
            filter: filtroId(seleccion),
            paint: { "line-color": tinta[900], "line-width": 2.75 },
          },
          {
            id: "puntos",
            type: "circle",
            source: "puntos",
            paint: {
              "circle-radius": [
                "interpolate",
                ["linear"],
                ["zoom"],
                4,
                5,
                8,
                8,
              ],
              "circle-color": ["get", "color"],
              "circle-stroke-color": "#FFFFFF",
              "circle-stroke-width": 2,
              "circle-pitch-alignment": "viewport",
            },
          },
          {
            id: "puntos-elegido",
            type: "circle",
            source: "puntos",
            filter: filtroId(seleccion),
            paint: {
              "circle-radius": [
                "interpolate",
                ["linear"],
                ["zoom"],
                4,
                8,
                8,
                11,
              ],
              "circle-color": "rgba(0,0,0,0)",
              "circle-stroke-color": tinta[900],
              "circle-stroke-width": 2.5,
              "circle-pitch-alignment": "viewport",
            },
          },
        ],
      },
    });
    m.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution:
          "Relieve: Terrain Tiles (Mapzen, AWS Open Data) · Límites: DANE",
      }),
      "bottom-right",
    );

    ROTULOS.forEach((r) => {
      const el = document.createElement("div");
      el.className = r.mar ? "rotulo-mapa rotulo-mar" : "rotulo-mapa";
      el.textContent = r.texto;
      new maplibregl.Marker({ element: el, pitchAlignment: "viewport" })
        .setLngLat(r.lonlat)
        .addTo(m);
    });

    // Interacción: los puntos van encima de los polígonos, así que se consultan primero.
    const idEn = (p: maplibregl.PointLike) => {
      const f = m.queryRenderedFeatures(p, { layers: ["puntos", "relleno"] });
      return (f[0]?.properties?.id as string | undefined) ?? null;
    };
    let actual: string | null = null;
    m.on("mousemove", (ev) => {
      const id = idEn(ev.point);
      // La posición del tooltip se escribe directo en el estilo: sin re-render por píxel.
      // Cerca del borde derecho o inferior se pone del otro lado del cursor, sin cortarse.
      const t = tip.current;
      if (t) {
        const { clientWidth: an, clientHeight: al } = m.getContainer();
        const x =
          ev.point.x + 14 + t.offsetWidth > an
            ? ev.point.x - 14 - t.offsetWidth
            : ev.point.x + 14;
        const y =
          ev.point.y + 14 + t.offsetHeight > al
            ? ev.point.y - 14 - t.offsetHeight
            : ev.point.y + 14;
        t.style.transform = `translate3d(${Math.max(4, x)}px, ${Math.max(4, y)}px, 0)`;
      }
      if (id === actual) return;
      actual = id;
      m.setFilter("sobre", filtroId(id));
      m.getCanvas().style.cursor = id && porId.has(id) ? "pointer" : "";
      setSobre(punteroFino ? id : null);
    });
    m.on("mouseout", () => {
      actual = null;
      m.setFilter("sobre", filtroId(null));
      setSobre(null);
    });
    m.on("click", (ev) => {
      const id = idEn(ev.point);
      if (id && porId.has(id)) alSeleccionar.current(id);
    });
    m.once("load", () => {
      setListo(true);
      // La atribución arranca plegada (ícono "i"): abierta tapa parte del mapa.
      m.getContainer()
        .querySelector(".maplibregl-ctrl-attrib")
        ?.classList.remove("maplibregl-compact-show");
    });

    const ro = new ResizeObserver(() => m.resize());
    ro.observe(contenedor.current);
    mapa.current = m;
    return () => {
      ro.disconnect();
      m.remove();
      mapa.current = null;
    };
    // El mapa se crea una sola vez; métrica y selección se actualizan en los efectos de abajo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !listo) return;
    m.setPaintProperty("relleno", "fill-color", colores(metrica));
    (m.getSource("puntos") as GeoJSONSource).setData(datosPuntos(metrica));
  }, [metrica, listo]);

  useEffect(() => {
    const m = mapa.current;
    if (!m || !listo) return;
    m.setFilter("elegido", filtroId(seleccion));
    m.setFilter("puntos-elegido", filtroId(seleccion));
  }, [seleccion, listo]);

  const cambiar3d = () => {
    const m = mapa.current;
    if (!m) return;
    const sig = !en3d;
    setEn3d(sig);
    if (sig) m.setTerrain({ source: "terreno", exaggeration: EXAGERACION });
    m.easeTo({
      pitch: sig ? INCLINACION : 0,
      bearing: sig ? m.getBearing() : 0,
      duration: menosMovimiento ? 0 : 450,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
    // Sin terreno en plano: la vista cenital queda exacta y el sombreado sigue mostrando el relieve.
    // Si se vuelve a pulsar a mitad del giro, el movimiento se corta: solo se quita el terreno
    // si de verdad terminó en plano.
    if (!sig)
      m.once("moveend", () => {
        if (m.getPitch() < 1) m.setTerrain(null);
      });
  };

  const recentrar = () => {
    const m = mapa.current;
    if (!m) return;
    m.fitBounds(VISTA, {
      padding: { top: 8, bottom: 8, left: 8, right: 44 },
      pitch: en3d ? INCLINACION : 0,
      bearing: 0,
      duration: menosMovimiento ? 0 : 450,
    });
  };

  const zoom = (d: number) =>
    mapa.current?.easeTo({
      zoom: mapa.current.getZoom() + d,
      duration: menosMovimiento ? 0 : 200,
    });

  return (
    <Paper sx={{ height: 1, display: "flex", flexDirection: "column" }}>
      <Typography variant="h5">Mapa por departamento</Typography>
      <Typography variant="body2" color="text.secondary" mb={2}>
        {METRICAS[metrica].titulo}
      </Typography>
      <Segmentado
        etiqueta="Qué colorear en el mapa"
        valor={metrica}
        onChange={onMetrica}
        opciones={(Object.keys(METRICAS) as Metrica[]).map((m) => ({
          valor: m,
          texto: METRICAS[m].corto,
        }))}
      />

      <Box
        position="relative"
        mt={1.5}
        flexGrow={1}
        minHeight={{ xs: 380, sm: 540 }}
        borderRadius={2}
        overflow="hidden"
        bgcolor="#E7EAEA"
        sx={{ isolation: "isolate" }}
      >
        <Box
          ref={contenedor}
          // maplibregl-map trae position: relative; sin !important el mapa queda con alto 0.
          sx={{ position: "absolute !important", inset: 0 }}
          role="img"
          aria-label={`Mapa de Colombia en relieve: ${METRICAS[metrica].titulo.toLowerCase()}. La tabla de entidades tiene los mismos datos.`}
        />

        <Stack
          position="absolute"
          top={12}
          right={12}
          spacing={1}
          direction="column"
          zIndex={2}
        >
          <Box sx={grupoMapa}>
            <Box
              component="button"
              type="button"
              sx={botonMapa}
              onClick={() => zoom(0.75)}
              aria-label="Acercar"
            >
              <IconifyIcon icon="ic:round-add" fontSize={18} />
            </Box>
            <Box
              component="button"
              type="button"
              sx={botonMapa}
              onClick={() => zoom(-0.75)}
              aria-label="Alejar"
            >
              <IconifyIcon icon="ic:round-remove" fontSize={18} />
            </Box>
          </Box>
          <Box sx={grupoMapa}>
            <Box
              component="button"
              type="button"
              sx={botonMapa}
              onClick={cambiar3d}
              aria-pressed={en3d}
              aria-label={en3d ? "Ver el mapa plano" : "Ver el relieve en 3D"}
            >
              {en3d ? "2D" : "3D"}
            </Box>
            <Box
              component="button"
              type="button"
              sx={botonMapa}
              onClick={recentrar}
              aria-label="Volver a la vista inicial"
            >
              <IconifyIcon icon="ic:round-center-focus-strong" fontSize={18} />
            </Box>
          </Box>
        </Stack>

        <Box
          ref={tip}
          position="absolute"
          top={0}
          left={0}
          zIndex={3}
          px={1.5}
          py={1.25}
          minWidth={230}
          borderRadius={2}
          bgcolor={tinta[900]}
          color="common.white"
          fontSize={12}
          lineHeight={1.65}
          sx={{
            pointerEvents: "none",
            visibility: sobre ? "visible" : "hidden",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {sobre && <Tooltip id={sobre} />}
        </Box>
      </Box>

      <Stack
        direction="row"
        alignItems="flex-end"
        justifyContent="space-between"
        flexWrap="wrap"
        columnGap={3}
        rowGap={1.5}
        mt={2}
      >
        <Leyenda metrica={metrica} />
        <Stack direction="row" alignItems="center" spacing={0.75}>
          <Box
            width={10}
            height={10}
            borderRadius="50%"
            bgcolor="grey.700"
            sx={{ boxShadow: "0 0 0 2px #fff, 0 0 0 3px rgba(0,0,0,0.25)" }}
          />
          <Typography variant="caption" color="text.secondary">
            Distrito o isla
          </Typography>
          <Box
            width={12}
            height={10}
            ml={1.5}
            borderRadius={0.5}
            bgcolor={SIN_DATOS}
          />
          <Typography variant="caption" color="text.secondary">
            Sin datos
          </Typography>
        </Stack>
      </Stack>
      <Typography
        variant="caption"
        color="text.secondary"
        mt={1.25}
        component="p"
      >
        {punteroFino
          ? "Clic en un departamento para ver su detalle. Arrastra para mover, rueda para acercar, clic derecho para girar."
          : "Toca un departamento para ver su detalle. Usa dos dedos para mover el mapa."}{" "}
        El sombreado es el relieve real; en 3D la altura está exagerada ×
        {EXAGERACION}.
        {(metrica === "sit" || metrica === "sit4") &&
          ` Canal endémico por el método de Bortman (como el INS) con los años ${tablero.canal_anios}: con tan pocos años el límite superior queda alto y el canal marca brote con cautela.`}
      </Typography>
    </Paper>
  );
};

export default MapaAlertas;
