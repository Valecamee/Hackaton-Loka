import { useEffect, useMemo, useRef, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Slider from "@mui/material/Slider";
import Typography from "@mui/material/Typography";
import ButtonBase from "@mui/material/ButtonBase";
import Tooltip from "@mui/material/Tooltip";
import maplibregl, {
  type ExpressionSpecification,
  type GeoJSONSource,
  type Map as MapaGL,
  type Marker,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import IconifyIcon from "components/base/IconifyIcon";
import departamentosGeo from "data/colombia_departamentos.json";
import contorno from "data/colombia_contorno.json";
import { entidadPorId, observatorio } from "data/observatorioData";
import type { DatosRebobinar2025, Frame2025 } from "types/observatorio";
import {
  CANAL_INS,
  COORDENADAS_PUNTOS,
  EDITORIAL,
  colorEntidadMapa,
  fmtDec,
  fmtNum,
  fmtPct,
  llevaRayadoEntidad,
  resolverEstado2025,
  type CapaMapa,
} from "lib/themeTokens";

const VISTA: [[number, number], [number, number]] = [
  [-80.2, -4.3],
  [-66.8, 12.6],
];
const INCLINACION = 34;
const BORDES_RELIEVE: [number, number, number, number] = [-83, -6, -65, 14.5];
const EXAGERACION = 2.4;

const urlRelieve = () => new URL("relieve/", document.baseURI).href + "{z}/{x}/{y}.png";
const ESRI_SATELITE =
  "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";

const ROTULOS: { texto: string; lonlat: [number, number]; mar?: boolean }[] = [
  { texto: "Mar Caribe", lonlat: [-76.2, 12.1], mar: true },
  { texto: "Océano Pacífico", lonlat: [-80.1, 3.3], mar: true },
  { texto: "Panamá", lonlat: [-79.5, 8.4] },
  { texto: "Venezuela", lonlat: [-68.9, 9.0] },
  { texto: "Ecuador", lonlat: [-78.3, -1.1] },
  { texto: "Perú", lonlat: [-74.6, -3.7] },
  { texto: "Brasil", lonlat: [-67.5, -1.6] },
];

const nombreMapa = new Map(
  departamentosGeo.features.map((f) => [f.properties.id, f.properties.nombre]),
);

// Calcula el centro visual de cada departamento desde el GeoJSON para el pin estilo "Santiago"
const CENTROIDES_DEPTO: Record<string, [number, number]> = (() => {
  const out: Record<string, [number, number]> = { ...COORDENADAS_PUNTOS };
  for (const feat of departamentosGeo.features) {
    const id = feat.properties.id;
    if (out[id]) continue;
    const geom = feat.geometry;
    let bestRing: number[][] = [];
    if (geom.type === "Polygon") {
      bestRing = geom.coordinates[0] as number[][];
    } else if (geom.type === "MultiPolygon") {
      for (const poly of geom.coordinates as number[][][][]) {
        if (poly[0].length > bestRing.length) bestRing = poly[0];
      }
    }
    if (bestRing.length > 0) {
      let sx = 0;
      let sy = 0;
      for (const pt of bestRing) {
        sx += pt[0];
        sy += pt[1];
      }
      out[id] = [sx / bestRing.length, sy / bestRing.length];
    }
  }
  return out;
})();

const filtroId = (id: string | null): ExpressionSpecification =>
  ["==", ["get", "id"], id ?? ""] as unknown as ExpressionSpecification;

const filtroIds = (ids: string[]): ExpressionSpecification =>
  (ids.length > 0
    ? ["in", ["get", "id"], ["literal", ids]]
    : ["==", ["get", "id"], "__ninguno__"]) as unknown as ExpressionSpecification;

/** Crea patrón diagonal blanco fino sobre canvas para zonas en alerta/epidemia (referencia mapas Sudamérica). */
function crearPatronRayado(): { width: number; height: number; data: Uint8Array } {
  const size = 16;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-4, size + 4);
  ctx.lineTo(size + 4, -4);
  ctx.moveTo(-4, 4);
  ctx.lineTo(4, -4);
  ctx.moveTo(size - 4, size + 4);
  ctx.lineTo(size + 4, size - 4);
  ctx.stroke();
  const img = ctx.getImageData(0, 0, size, size);
  return { width: size, height: size, data: new Uint8Array(img.data.buffer) };
}

interface MapaColombia3DProps {
  modo: "actual" | "rebobinar";
  capa: CapaMapa;
  seleccion: string;
  onSeleccion: (id: string) => void;
  rebobinar: DatosRebobinar2025;
  semanaIdx2025: number;
  opacidad: number;
  onOpacidad: (v: number) => void;
  onCoordsChange?: (c: { lat: number; lon: number } | null) => void;
  bottomExtra?: number;
}

const MapaColombia3D = ({
  modo,
  capa,
  seleccion,
  onSeleccion,
  rebobinar,
  semanaIdx2025,
  opacidad,
  onOpacidad,
  onCoordsChange,
  bottomExtra = 0,
}: MapaColombia3DProps) => {
  const contenedor = useRef<HTMLDivElement>(null);
  const tip = useRef<HTMLDivElement>(null);
  const mapa = useRef<MapaGL | null>(null);
  const pinRef = useRef<Marker | null>(null);
  const [listo, setListo] = useState(false);
  const [en3d, setEn3d] = useState(true);
  const [usaSatelite, setUsaSatelite] = useState(true);
  const [rayadoActivo, setRayadoActivo] = useState(true);
  const [sobre, setSobre] = useState<string | null>(null);

  const alSeleccionar = useRef(onSeleccion);
  useEffect(() => {
    alSeleccionar.current = onSeleccion;
  }, [onSeleccion]);

  const alMoverCoords = useRef(onCoordsChange);
  useEffect(() => {
    alMoverCoords.current = onCoordsChange;
  }, [onCoordsChange]);

  const frame25: Frame2025 | null = modo === "rebobinar" ? rebobinar.frames[semanaIdx2025] : null;

  const { expresionColor, puntosGeo, idsRayado, idsEarly } = useMemo(() => {
    const hatchList: string[] = [];
    const earlyList: string[] = [];

    const colorDe = (id: string): string => {
      if (modo === "rebobinar" && frame25) {
        const st = frame25.entidades[id];
        if (!st) return EDITORIAL.sinDatos;
        const res = resolverEstado2025(st);
        if (st.early) earlyList.push(id);
        if (res.rayado) hatchList.push(id);
        return res.fillMapa;
      }
      const ent = entidadPorId.get(id);
      if (llevaRayadoEntidad(ent, capa)) hatchList.push(id);
      return colorEntidadMapa(ent, capa);
    };

    const pares = departamentosGeo.features.flatMap((f) => [
      f.properties.id,
      colorDe(f.properties.id),
    ]);

    const expr = [
      "match",
      ["get", "id"],
      ...pares,
      EDITORIAL.sinDatos,
    ] as unknown as ExpressionSpecification;

    const pts: GeoJSON.FeatureCollection = {
      type: "FeatureCollection",
      features: Object.entries(COORDENADAS_PUNTOS)
        .filter(([id]) => entidadPorId.has(id))
        .map(([id, coord]) => {
          const isEarly = modo === "rebobinar" && !!frame25?.entidades[id]?.early;
          return {
            type: "Feature",
            properties: { id, color: colorDe(id), early: isEarly ? 1 : 0 },
            geometry: { type: "Point", coordinates: coord },
          };
        }),
    };

    return { expresionColor: expr, puntosGeo: pts, idsRayado: hatchList, idsEarly: earlyList };
  }, [modo, capa, frame25]);

  // Inicializar mapa MapLibre satelital + DEM 3D
  useEffect(() => {
    if (!contenedor.current) return;
    const m = new maplibregl.Map({
      container: contenedor.current,
      bounds: VISTA,
      fitBoundsOptions: { padding: { top: 36, bottom: 72 + bottomExtra, left: 28, right: 28 } },
      pitch: INCLINACION,
      maxPitch: 64,
      maxBounds: [
        [-92, -14],
        [-56, 22],
      ],
      minZoom: 3.4,
      maxZoom: 11,
      attributionControl: false,
      style: {
        version: 8,
        terrain: { source: "terreno", exaggeration: EXAGERACION },
        sources: {
          satelite: {
            type: "raster",
            tiles: [ESRI_SATELITE],
            tileSize: 256,
            maxzoom: 16,
            attribution: "Imágenes satelitales: Esri World Imagery",
          },
          relieve: {
            type: "raster-dem",
            tiles: [urlRelieve()],
            encoding: "terrarium",
            tileSize: 256,
            minzoom: 3,
            maxzoom: 7,
            bounds: BORDES_RELIEVE,
          },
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
          contorno: {
            type: "geojson",
            data: contorno as GeoJSON.FeatureCollection,
          },
          puntos: {
            type: "geojson",
            data: puntosGeo,
          },
        },
        layers: [
          {
            id: "fondo",
            type: "background",
            paint: { "background-color": "#0F2A3E" },
          },
          // Relieve local offline siempre debajo como respaldo automático si no hay internet
          {
            id: "sombreado-base",
            type: "hillshade",
            source: "relieve",
            paint: {
              "hillshade-method": "combined",
              "hillshade-exaggeration": 0.7,
              "hillshade-illumination-direction": 315,
              "hillshade-shadow-color": "rgba(7, 20, 32, 0.72)",
              "hillshade-highlight-color": "rgba(226, 232, 240, 0.35)",
            },
          },
          // Imagen satelital real de la Tierra (Esri World Imagery)
          {
            id: "satelite-capa",
            type: "raster",
            source: "satelite",
            paint: {
              "raster-opacity": 0.96,
              "raster-contrast": 0.08,
              "raster-saturation": 0.06,
            },
          },
          // Sombreado sutil encima del satélite para esculpir las 3 cordilleras
          {
            id: "sombreado-relieve",
            type: "hillshade",
            source: "relieve",
            paint: {
              "hillshade-method": "combined",
              "hillshade-exaggeration": 0.42,
              "hillshade-illumination-direction": 315,
              "hillshade-shadow-color": "rgba(0, 0, 0, 0.38)",
              "hillshade-highlight-color": "rgba(255, 255, 255, 0.18)",
            },
          },
          // Relleno semi-translúcido INS / OPS sobre el satélite
          {
            id: "relleno",
            type: "fill",
            source: "departamentos",
            paint: {
              "fill-color": expresionColor,
              "fill-opacity": opacidad,
              "fill-color-transition": { duration: 180, delay: 0 },
            },
          },
          // Brillo blanco exterior del contorno nacional (referencia mapas Sudamérica)
          {
            id: "pais-glow",
            type: "line",
            source: "contorno",
            paint: {
              "line-color": "#FFFFFF",
              "line-width": 7.5,
              "line-blur": 5,
              "line-opacity": 0.48,
            },
          },
          {
            id: "pais",
            type: "line",
            source: "contorno",
            paint: {
              "line-color": "#FFFFFF",
              "line-width": 1.85,
              "line-opacity": 0.96,
            },
          },
          // Fronteras departamentales blancas nítidas
          {
            id: "bordes",
            type: "line",
            source: "departamentos",
            paint: {
              "line-color": "rgba(255, 255, 255, 0.85)",
              "line-width": ["interpolate", ["linear"], ["zoom"], 4, 0.85, 8, 1.5],
            },
          },
          // Borde amarillo brillante para alerta temprana en Rebobinar 2025
          {
            id: "early-halo",
            type: "line",
            source: "departamentos",
            filter: filtroIds([]),
            paint: {
              "line-color": "#FEF08A",
              "line-width": 2.8,
              "line-opacity": 0.95,
            },
          },
          {
            id: "sobre",
            type: "line",
            source: "departamentos",
            filter: filtroId(null),
            paint: { "line-color": "#FFFFFF", "line-width": 2.2 },
          },
          // Brillo blanco destacado en el departamento seleccionado
          {
            id: "elegido-glow",
            type: "line",
            source: "departamentos",
            filter: filtroId(seleccion),
            paint: {
              "line-color": "#FFFFFF",
              "line-width": 8.5,
              "line-blur": 5.5,
              "line-opacity": 0.72,
            },
          },
          {
            id: "elegido",
            type: "line",
            source: "departamentos",
            filter: filtroId(seleccion),
            paint: { "line-color": "#FFFFFF", "line-width": 2.8 },
          },
          {
            id: "puntos-early",
            type: "circle",
            source: "puntos",
            filter: ["==", ["get", "early"], 1],
            paint: {
              "circle-radius": 11,
              "circle-color": "rgba(234, 179, 8, 0.35)",
              "circle-stroke-color": "#FEF08A",
              "circle-stroke-width": 2,
              "circle-pitch-alignment": "viewport",
            },
          },
          {
            id: "puntos",
            type: "circle",
            source: "puntos",
            paint: {
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 5.5, 8, 8.2],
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
              "circle-radius": ["interpolate", ["linear"], ["zoom"], 4, 9.5, 8, 12.5],
              "circle-color": "rgba(0,0,0,0)",
              "circle-stroke-color": "#FFFFFF",
              "circle-stroke-width": 2.6,
              "circle-pitch-alignment": "viewport",
            },
          },
        ],
      },
    });

    m.addControl(
      new maplibregl.AttributionControl({
        compact: true,
        customAttribution: "Satélite: Esri World Imagery · Relieve: Mapzen DEM · Límites: DANE · INS/SIVIGILA",
      }),
      "top-right",
    );

    ROTULOS.forEach((r) => {
      const el = document.createElement("div");
      el.className = r.mar ? "rotulo-mapa rotulo-mar" : "rotulo-mapa";
      el.textContent = r.texto;
      new maplibregl.Marker({ element: el, pitchAlignment: "viewport" }).setLngLat(r.lonlat).addTo(m);
    });

    const idEn = (pt: maplibregl.PointLike) => {
      const f = m.queryRenderedFeatures(pt, { layers: ["puntos", "relleno"] });
      return (f[0]?.properties?.id as string | undefined) ?? null;
    };

    let actual: string | null = null;
    m.on("mousemove", (ev) => {
      alMoverCoords.current?.({ lat: ev.lngLat.lat, lon: ev.lngLat.lng });
      const id = idEn(ev.point);
      const t = tip.current;
      if (t) {
        const { clientWidth: an, clientHeight: al } = m.getContainer();
        const x = ev.point.x + 16 + t.offsetWidth > an ? ev.point.x - 16 - t.offsetWidth : ev.point.x + 16;
        const y = ev.point.y + 16 + t.offsetHeight > al ? ev.point.y - 16 - t.offsetHeight : ev.point.y + 16;
        t.style.transform = `translate3d(${Math.max(8, x)}px, ${Math.max(8, y)}px, 0)`;
      }
      if (id === actual) return;
      actual = id;
      m.setFilter("sobre", filtroId(id));
      m.getCanvas().style.cursor = id && entidadPorId.has(id) ? "pointer" : "";
      setSobre(id);
    });

    m.on("mouseout", () => {
      actual = null;
      m.setFilter("sobre", filtroId(null));
      setSobre(null);
    });

    m.on("click", (ev) => {
      const id = idEn(ev.point);
      if (id && entidadPorId.has(id)) alSeleccionar.current(id);
    });

    m.once("load", () => {
      // Registrar patrón de rayado diagonal blanco fino (referencia mapas Sudamérica/México)
      if (!m.hasImage("hatch-diagonal")) {
        m.addImage("hatch-diagonal", crearPatronRayado(), { pixelRatio: 2 });
      }
      if (!m.getLayer("rayado-alerta")) {
        m.addLayer(
          {
            id: "rayado-alerta",
            type: "fill",
            source: "departamentos",
            filter: filtroIds([]),
            paint: {
              "fill-pattern": "hatch-diagonal",
              "fill-opacity": 0.9,
            },
          },
          "pais-glow",
        );
      }
      setListo(true);
      m.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show");
    });

    const ro = new ResizeObserver(() => m.resize());
    ro.observe(contenedor.current);
    mapa.current = m;
    return () => {
      ro.disconnect();
      pinRef.current?.remove();
      pinRef.current = null;
      m.remove();
      mapa.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Actualizar colores, opacidad, rayado y satélite
  useEffect(() => {
    const m = mapa.current;
    if (!m || !listo) return;
    m.setPaintProperty("relleno", "fill-color", expresionColor);
    m.setPaintProperty("relleno", "fill-opacity", opacidad);
    m.setFilter("early-halo", filtroIds(modo === "rebobinar" ? idsEarly : []));
    if (m.getLayer("rayado-alerta")) {
      m.setFilter("rayado-alerta", filtroIds(rayadoActivo ? idsRayado : []));
      m.setPaintProperty("rayado-alerta", "fill-opacity", opacidad > 0.08 ? Math.min(0.95, opacidad + 0.35) : 0);
    }
    if (m.getLayer("satelite-capa")) {
      m.setLayoutProperty("satelite-capa", "visibility", usaSatelite ? "visible" : "none");
    }
    const src = m.getSource("puntos") as GeoJSONSource | undefined;
    src?.setData(puntosGeo);
  }, [expresionColor, puntosGeo, idsRayado, idsEarly, opacidad, rayadoActivo, usaSatelite, modo, listo]);

  // Actualizar borde seleccionado y pin estilo "Santiago" sobre el departamento activo
  useEffect(() => {
    const m = mapa.current;
    if (!m || !listo) return;
    m.setFilter("elegido", filtroId(seleccion));
    m.setFilter("elegido-glow", filtroId(seleccion));
    m.setFilter("puntos-elegido", filtroId(seleccion));

    pinRef.current?.remove();
    const ent = entidadPorId.get(seleccion);
    const coord = CENTROIDES_DEPTO[seleccion];
    if (!ent || !coord) return;

    let pinColor: string = EDITORIAL.petrol;
    let subtitulo = "";
    if (modo === "rebobinar" && frame25) {
      const st = frame25.entidades[seleccion];
      if (st) {
        const res = resolverEstado2025(st);
        pinColor = res.color;
        subtitulo = st.early && st.ventaja > 0
          ? `SE ${frame25.num_semana} · Alerta +${st.ventaja} sem.`
          : `SE ${frame25.num_semana} · ${fmtNum(st.y)} casos · ${res.etiquetaBadge}`;
      }
    } else {
      pinColor = colorEntidadMapa(ent, capa);
      subtitulo = `${fmtNum(ent.casos)} casos · ${fmtNum(ent.elevacion_m)} m · ${coord[1].toFixed(2)}°N`;
    }

    const wrap = document.createElement("div");
    wrap.className = "pin-seleccion";
    wrap.style.setProperty("--pin-color", pinColor);
    wrap.innerHTML = `
      <div class="pin-card">
        <div class="pin-title">${ent.nombre}</div>
        <div class="pin-meta">${subtitulo}</div>
      </div>
      <div class="pin-stem"></div>
      <div class="pin-target"></div>
    `;

    pinRef.current = new maplibregl.Marker({ element: wrap, anchor: "bottom", pitchAlignment: "viewport" })
      .setLngLat(coord)
      .addTo(m);
  }, [seleccion, modo, capa, frame25, listo]);

  const toggle3d = () => {
    const m = mapa.current;
    if (!m) return;
    const sig = !en3d;
    setEn3d(sig);
    if (sig) m.setTerrain({ source: "terreno", exaggeration: EXAGERACION });
    m.easeTo({ pitch: sig ? INCLINACION : 0, bearing: sig ? m.getBearing() : 0, duration: 420 });
    if (!sig) {
      m.once("moveend", () => {
        if (m.getPitch() < 1) m.setTerrain(null);
      });
    }
  };

  const recentrar = () => {
    const m = mapa.current;
    if (!m) return;
    m.fitBounds(VISTA, {
      padding: { top: 36, bottom: 72 + bottomExtra, left: 28, right: 28 },
      pitch: en3d ? INCLINACION : 0,
      bearing: 0,
      duration: 420,
    });
  };

  const hacerZoom = (delta: number) => {
    const m = mapa.current;
    if (!m) return;
    m.easeTo({ zoom: m.getZoom() + delta, duration: 180 });
  };

  const entidadSobre = sobre ? entidadPorId.get(sobre) : undefined;
  const stSobre25 = sobre && frame25 ? frame25.entidades[sobre] : undefined;
  const estadoSobre25 = stSobre25 ? resolverEstado2025(stSobre25) : null;

  const btnDockSx = {
    height: 34,
    px: 1.1,
    borderRadius: 99,
    display: "inline-flex",
    alignItems: "center",
    gap: 0.55,
    fontSize: "0.78rem",
    fontWeight: 600,
    color: EDITORIAL.ink,
    transition: "background-color 140ms ease, color 140ms ease",
    "&:hover": { bgcolor: EDITORIAL.petrolSoft, color: EDITORIAL.petrol },
  } as const;

  return (
    <Box position="relative" width="100%" height="100%" minHeight={{ xs: 480, md: 0 }} overflow="hidden" bgcolor="#0F2A3E">
      {/* Lienzo MapLibre Satelital + 3D DEM */}
      <Box ref={contenedor} sx={{ position: "absolute !important", inset: 0 }} />

      {/* Barra de herramientas blanca flotante inferior (referencia dock CAEM) — solo en Mapa Vivo */}
      {modo === "actual" && (
        <Stack
          direction="row"
          alignItems="center"
          spacing={0.5}
          sx={{
            position: "absolute",
            bottom: 18,
            left: "50%",
            transform: "translateX(-50%)",
            zIndex: 18,
            bgcolor: "rgba(255, 255, 255, 0.96)",
            backdropFilter: "blur(10px)",
            border: `1px solid ${EDITORIAL.borderStrong}`,
            borderRadius: 99,
            px: 1.4,
            py: 0.55,
            boxShadow: "0 10px 28px rgba(0, 0, 0, 0.24)",
            maxWidth: "calc(100% - 24px)",
            overflowX: "auto",
          }}
        >
          <Tooltip title="Acercar">
            <ButtonBase aria-label="Acercar" onClick={() => hacerZoom(0.75)} sx={btnDockSx}>
              <IconifyIcon icon="ic:round-add" fontSize={19} />
            </ButtonBase>
          </Tooltip>
          <Tooltip title="Alejar">
            <ButtonBase aria-label="Alejar" onClick={() => hacerZoom(-0.75)} sx={btnDockSx}>
              <IconifyIcon icon="ic:round-remove" fontSize={19} />
            </ButtonBase>
          </Tooltip>
          <Tooltip title="Recentrar Colombia">
            <ButtonBase aria-label="Recentrar Colombia" onClick={recentrar} sx={btnDockSx}>
              <IconifyIcon icon="ic:round-home" fontSize={18} />
            </ButtonBase>
          </Tooltip>

          <Box sx={{ width: "1px", height: 18, bgcolor: EDITORIAL.border, mx: 0.4 }} />

          <ButtonBase
            onClick={toggle3d}
            sx={{
              ...btnDockSx,
              bgcolor: en3d ? EDITORIAL.petrolSoft : "transparent",
              color: en3d ? EDITORIAL.petrol : EDITORIAL.inkSecondary,
            }}
          >
            <IconifyIcon icon="ic:round-terrain" fontSize={17} />
            {en3d ? "3D" : "2D"}
          </ButtonBase>

          <ButtonBase
            onClick={() => setUsaSatelite((v) => !v)}
            sx={{
              ...btnDockSx,
              bgcolor: usaSatelite ? EDITORIAL.petrolSoft : "transparent",
              color: usaSatelite ? EDITORIAL.petrol : EDITORIAL.inkSecondary,
            }}
          >
            <IconifyIcon icon="ic:round-satellite-alt" fontSize={16} />
            {usaSatelite ? "Satélite" : "Relieve"}
          </ButtonBase>

          <ButtonBase
            onClick={() => setRayadoActivo((v) => !v)}
            sx={{
              ...btnDockSx,
              bgcolor: rayadoActivo ? EDITORIAL.petrolSoft : "transparent",
              color: rayadoActivo ? EDITORIAL.petrol : EDITORIAL.inkSecondary,
            }}
          >
            <IconifyIcon icon="ic:round-texture" fontSize={16} />
            Rayado
          </ButtonBase>

          <Box sx={{ width: "1px", height: 18, bgcolor: EDITORIAL.border, mx: 0.4 }} />

          {/* Control rápido de transparencia dentro del dock blanco */}
          <Stack direction="row" alignItems="center" spacing={1} pl={0.5} pr={1} minWidth={148}>
            <Typography sx={{ fontSize: "0.74rem", fontWeight: 600, color: EDITORIAL.inkSecondary, whiteSpace: "nowrap" }}>
              Capa {Math.round(opacidad * 100)}%
            </Typography>
            <Slider
              size="small"
              min={0.15}
              max={0.9}
              step={0.05}
              value={opacidad}
              onChange={(_, v) => onOpacidad(v as number)}
              aria-label="Transparencia de la capa epidemiológica"
              sx={{
                color: EDITORIAL.petrol,
                width: 74,
                "& .MuiSlider-thumb": { width: 13, height: 13, bgcolor: EDITORIAL.petrol },
                "& .MuiSlider-rail": { bgcolor: "#D1D5DB" },
              }}
            />
          </Stack>
        </Stack>
      )}

      {/* Controles compactos arriba-izquierda en Rebobinar 2025 */}
      {modo === "rebobinar" && (
        <Stack
          direction="row"
          spacing={0.5}
          sx={{
            position: "absolute",
            top: 14,
            left: 14,
            zIndex: 15,
            bgcolor: "rgba(255, 255, 255, 0.94)",
            borderRadius: 99,
            border: `1px solid ${EDITORIAL.borderStrong}`,
            px: 1,
            py: 0.4,
            boxShadow: "0 6px 18px rgba(0,0,0,0.18)",
          }}
        >
          <ButtonBase aria-label="Acercar" onClick={() => hacerZoom(0.75)} sx={btnDockSx}>
            <IconifyIcon icon="ic:round-add" fontSize={18} />
          </ButtonBase>
          <ButtonBase aria-label="Alejar" onClick={() => hacerZoom(-0.75)} sx={btnDockSx}>
            <IconifyIcon icon="ic:round-remove" fontSize={18} />
          </ButtonBase>
          <ButtonBase aria-label="Recentrar" onClick={recentrar} sx={btnDockSx}>
            <IconifyIcon icon="ic:round-home" fontSize={17} />
          </ButtonBase>
          <ButtonBase onClick={toggle3d} sx={btnDockSx}>
            {en3d ? "3D" : "2D"}
          </ButtonBase>
          <ButtonBase onClick={() => setUsaSatelite((v) => !v)} sx={btnDockSx}>
            {usaSatelite ? "Satélite" : "Relieve"}
          </ButtonBase>
        </Stack>
      )}

      {/* Tooltip blanco limpio al pasar el cursor */}
      <Box
        ref={tip}
        sx={{
          position: "absolute",
          top: 0,
          left: 0,
          zIndex: 25,
          px: 1.6,
          py: 1.2,
          minWidth: 226,
          borderRadius: 1.75,
          bgcolor: EDITORIAL.white,
          border: `1px solid ${EDITORIAL.borderStrong}`,
          boxShadow: "0 10px 28px rgba(0, 0, 0, 0.22)",
          pointerEvents: "none",
          visibility: sobre ? "visible" : "hidden",
        }}
      >
        {sobre && (
          entidadSobre ? (
            <Stack spacing={0.35}>
              <Typography className="font-editorial" sx={{ fontSize: "0.94rem", fontWeight: 700, color: EDITORIAL.ink }}>
                {entidadSobre.nombre}
                {entidadSobre.tipo === "distrito" && (
                  <Box component="span" sx={{ fontSize: "0.76rem", color: EDITORIAL.inkSecondary, fontWeight: 400 }}>
                    {" "}
                    · distrito
                  </Box>
                )}
              </Typography>
              {modo === "rebobinar" && stSobre25 && estadoSobre25 ? (
                <>
                  <Stack direction="row" justifyContent="space-between" gap={2}>
                    <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>Semana {frame25?.num_semana}</Typography>
                    <Typography className="num-tabular" sx={{ fontSize: "0.82rem", fontWeight: 700, color: EDITORIAL.ink }}>
                      {fmtNum(stSobre25.y)} casos
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" gap={2}>
                    <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>Umbral de brote</Typography>
                    <Typography className="num-tabular" sx={{ fontSize: "0.82rem", color: EDITORIAL.inkSecondary }}>
                      {fmtNum(stSobre25.u)}
                    </Typography>
                  </Stack>
                  <Typography sx={{ fontSize: "0.8rem", fontWeight: 700, color: estadoSobre25.textColor, pt: 0.2 }}>
                    {estadoSobre25.etiquetaBadge}
                    {stSobre25.early && stSobre25.ventaja > 0 ? ` (+${stSobre25.ventaja} sem. antes)` : ""}
                  </Typography>
                </>
              ) : (
                <>
                  <Stack direction="row" justifyContent="space-between" gap={2}>
                    <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>Estado INS</Typography>
                    <Typography
                      sx={{
                        fontSize: "0.82rem",
                        fontWeight: 700,
                        color: entidadSobre.sit ? CANAL_INS[entidadSobre.sit].textColor : EDITORIAL.inkMuted,
                      }}
                    >
                      {entidadSobre.sit ? CANAL_INS[entidadSobre.sit].corto : "Sin reporte"}
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" gap={2}>
                    <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>
                      Semana {observatorio.num_semana}
                    </Typography>
                    <Typography className="num-tabular" sx={{ fontSize: "0.82rem", fontWeight: 700, color: EDITORIAL.ink }}>
                      {fmtNum(entidadSobre.casos)} casos
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" gap={2}>
                    <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>En 8 semanas</Typography>
                    <Typography className="num-tabular" sx={{ fontSize: "0.82rem", fontWeight: 700, color: EDITORIAL.petrol }}>
                      {fmtNum(entidadSobre.pron[7]?.y)} casos
                    </Typography>
                  </Stack>
                  <Stack direction="row" justifyContent="space-between" gap={2}>
                    <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>Riesgo · Clima</Typography>
                    <Typography className="num-tabular" sx={{ fontSize: "0.8rem", color: EDITORIAL.ink }}>
                      {fmtPct(entidadSobre.prob_alerta_8)} · {fmtDec(entidadSobre.clima_bio.temp)} °C
                    </Typography>
                  </Stack>
                </>
              )}
            </Stack>
          ) : (
            <Typography sx={{ fontSize: "0.8rem", color: EDITORIAL.inkSecondary }}>
              <b>{nombreMapa.get(sobre) ?? sobre}</b> · Sin transmisión endémica en el modelo
            </Typography>
          )
        )}
      </Box>
    </Box>
  );
};

export default MapaColombia3D;
