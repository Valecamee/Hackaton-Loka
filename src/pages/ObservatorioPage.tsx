import { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import TopBarObservatorio, { type SeccionActiva } from "components/layout/TopBarObservatorio";
import MapaColombia3D from "components/map/MapaColombia3D";
import PanelIzquierdoGIS from "components/map/PanelIzquierdoGIS";
import InspectorDepartamental from "components/inspector/InspectorDepartamental";
import DockRebobinar2025 from "components/rewind/DockRebobinar2025";
import SimuladorCriadero from "components/simulator/SimuladorCriadero";
import SeccionRecomendaciones from "components/recommendations/SeccionRecomendaciones";
import {
  ENTIDAD_INICIAL_ID,
  entidadPorId,
  observatorio,
  rebobinar2025,
} from "data/observatorioData";
import type { EntidadObservatorio, MomentoClave2025 } from "types/observatorio";
import { EDITORIAL, type CapaMapa } from "lib/themeTokens";

const ObservatorioPage = () => {
  const [seccion, setSeccion] = useState<SeccionActiva>("mapa");
  const [capa, setCapa] = useState<CapaMapa>("canal");
  const [seleccion, setSeleccion] = useState<string>(ENTIDAD_INICIAL_ID);
  const [opacidadMapa, setOpacidadMapa] = useState<number>(0.56);
  const [coordsCursor, setCoordsCursor] = useState<{ lat: number; lon: number } | null>(null);

  // Estado de Rebobinar 2025
  const [semanaIdx2025, setSemanaIdx2025] = useState<number>(
    rebobinar2025.momentos_clave[0]?.idx_salto ?? 12,
  );
  const [reproduciendo, setReproduciendo] = useState(false);
  const [velocidad, setVelocidad] = useState<number>(1);
  const [momentoActivo, setMomentoActivo] = useState<MomentoClave2025 | null>(
    rebobinar2025.momentos_clave[0] ?? null,
  );

  // Puente hacia el Simulador del Criadero
  const [simSeed, setSimSeed] = useState<{
    key: number;
    temp: number;
    lluvia: number;
    hum: number;
    etiqueta: string;
  }>(() => {
    const inicial = entidadPorId.get(ENTIDAD_INICIAL_ID)!;
    return {
      key: 0,
      temp: inicial.clima_bio.temp ?? 23.9,
      lluvia: Math.min(200, Math.round(inicial.clima_bio.lluvia_14d ?? 50)),
      hum: Math.round(inicial.clima_bio.humedad ?? 80),
      etiqueta: `${inicial.nombre} (NASA SE ${inicial.clima_bio.semana_clima % 100})`,
    };
  });

  const entidadActual = entidadPorId.get(seleccion) ?? observatorio.entidades[0];
  const frame25Actual = rebobinar2025.frames[semanaIdx2025];

  // Motor de reproducción semanal en Rebobinar 2025
  useEffect(() => {
    if (seccion !== "rebobinar" || !reproduciendo) return;
    const ms = Math.max(150, Math.round(700 / velocidad));
    const timer = window.setInterval(() => {
      setSemanaIdx2025((prev) => {
        if (prev >= rebobinar2025.frames.length - 1) {
          setReproduciendo(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [seccion, reproduciendo, velocidad]);

  // Atajos de teclado para la demo de 6 minutos
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const tag = (ev.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (ev.key === "1") {
        setReproduciendo(false);
        setSeccion("mapa");
      } else if (ev.key === "2") {
        setSeccion("rebobinar");
      } else if (ev.key === "3") {
        setReproduciendo(false);
        setSeccion("simulador");
      } else if (ev.key === "4") {
        setReproduciendo(false);
        setSeccion("recomendaciones");
      } else if (ev.key === " " && seccion === "rebobinar") {
        ev.preventDefault();
        setReproduciendo((v) => !v);
      } else if (ev.key === "ArrowRight" && seccion === "rebobinar") {
        setSemanaIdx2025((w) => Math.min(rebobinar2025.frames.length - 1, w + 1));
      } else if (ev.key === "ArrowLeft" && seccion === "rebobinar") {
        setSemanaIdx2025((w) => Math.max(0, w - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [seccion]);

  const handleCambiarSeccion = useCallback((s: SeccionActiva) => {
    if (s !== "rebobinar") setReproduciendo(false);
    setSeccion(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleCambiarSemanaManual = useCallback((idx: number) => {
    setMomentoActivo(null);
    setSemanaIdx2025(idx);
  }, []);

  const handleSeleccion = useCallback((id: string) => {
    setSeleccion(id);
    setMomentoActivo((prev) => (prev && prev.entidad_id === id ? prev : null));
  }, []);

  const handleSaltarMomento = useCallback((m: MomentoClave2025) => {
    setReproduciendo(false);
    setMomentoActivo(m);
    setSeleccion(m.entidad_id);
    setSemanaIdx2025(m.idx_salto);
  }, []);

  const handleSimularConEntidad = useCallback((e: EntidadObservatorio) => {
    setReproduciendo(false);
    setSimSeed((prev) => ({
      key: prev.key + 1,
      temp: e.clima_bio.temp ?? 23.9,
      lluvia: Math.min(200, Math.round(e.clima_bio.lluvia_14d ?? 50)),
      hum: Math.round(e.clima_bio.humedad ?? 80),
      etiqueta: `${e.nombre} (NASA SE ${e.clima_bio.semana_clima % 100})`,
    }));
    setSeccion("simulador");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const esModoMapa = seccion === "mapa" || seccion === "rebobinar";

  return (
    <Box
      sx={{
        minHeight: "100dvh",
        height: esModoMapa ? { xs: "auto", lg: "100dvh" } : "auto",
        display: "flex",
        flexDirection: "column",
        bgcolor: EDITORIAL.paper,
        overflow: esModoMapa ? { xs: "visible", lg: "hidden" } : "visible",
      }}
    >
      <TopBarObservatorio
        seccion={seccion}
        onCambiarSeccion={handleCambiarSeccion}
        semanaLabel={`SE ${observatorio.num_semana} · ${observatorio.anio} (${observatorio.fecha})`}
        oni2m={observatorio.oni_2m}
        coords={coordsCursor}
      />

      {/* SECCIONES 1 y 2: Visor Geográfico Satelital estilo CAEM (paneles blancos + mapa satelital protagonista) */}
      {esModoMapa ? (
        <Box
          component="main"
          sx={{
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: { xs: "column", lg: "row" },
            overflow: { xs: "visible", lg: "hidden" },
          }}
        >
          <PanelIzquierdoGIS
            modo={seccion === "rebobinar" ? "rebobinar" : "actual"}
            capa={capa}
            onCapa={setCapa}
            opacidad={opacidadMapa}
            onOpacidad={setOpacidadMapa}
            frame25={frame25Actual}
          />

          <Box
            position="relative"
            flex={1}
            minWidth={0}
            minHeight={{ xs: 520, lg: 0 }}
            display="flex"
            flexDirection="column"
          >
            <MapaColombia3D
              modo={seccion === "rebobinar" ? "rebobinar" : "actual"}
              capa={capa}
              seleccion={seleccion}
              onSeleccion={handleSeleccion}
              rebobinar={rebobinar2025}
              semanaIdx2025={semanaIdx2025}
              opacidad={opacidadMapa}
              onOpacidad={setOpacidadMapa}
              onCoordsChange={setCoordsCursor}
              bottomExtra={seccion === "rebobinar" ? 80 : 0}
            />

            {seccion === "rebobinar" && (
              <DockRebobinar2025
                datos={rebobinar2025}
                semanaIdx={semanaIdx2025}
                onCambiarSemana={handleCambiarSemanaManual}
                reproduciendo={reproduciendo}
                onTogglePlay={() => {
                  if (semanaIdx2025 >= rebobinar2025.frames.length - 1) setSemanaIdx2025(0);
                  setReproduciendo((v) => !v);
                }}
                velocidad={velocidad}
                onVelocidad={setVelocidad}
                momentoActivo={momentoActivo}
                onSaltarMomento={handleSaltarMomento}
              />
            )}
          </Box>

          <InspectorDepartamental
            entidad={entidadActual}
            onSeleccion={handleSeleccion}
            onSimularConEntidad={handleSimularConEntidad}
            onVerRecomendaciones={() => handleCambiarSeccion("recomendaciones")}
            modo={seccion === "rebobinar" ? "rebobinar" : "actual"}
            rebobinar={rebobinar2025}
            semanaIdx2025={semanaIdx2025}
          />
        </Box>
      ) : (
        /* SECCIONES 3 y 4: Páginas editoriales luminosas con aire generoso */
        <>
          <Box
            component="main"
            sx={{
              flex: 1,
              width: "100%",
              maxWidth: 1380,
              mx: "auto",
              px: { xs: 2, md: 4 },
              py: { xs: 3, md: 4 },
            }}
          >
            {seccion === "simulador" && (
              <SimuladorCriadero
                key={simSeed.key}
                entidadMapa={entidadActual}
                tempInicial={simSeed.temp}
                lluviaInicial={simSeed.lluvia}
                humedadInicial={simSeed.hum}
                etiquetaOrigen={simSeed.etiqueta}
              />
            )}
            {seccion === "recomendaciones" && (
              <SeccionRecomendaciones
                entidad={entidadActual}
                onSeleccion={handleSeleccion}
                onIrAlMapa={() => handleCambiarSeccion("mapa")}
              />
            )}
          </Box>

          <Box component="footer" sx={{ borderTop: `1px solid ${EDITORIAL.border}`, bgcolor: EDITORIAL.white, mt: 4 }}>
            <Stack
              direction={{ xs: "column", md: "row" }}
              justifyContent="space-between"
              alignItems={{ xs: "flex-start", md: "center" }}
              gap={1}
              sx={{ maxWidth: 1380, mx: "auto", px: { xs: 2, md: 4 }, py: 2 }}
            >
              <Typography sx={{ fontSize: "0.82rem", color: EDITORIAL.inkSecondary }}>
                <b>Pikup</b> · Hackathon Innovando Contra el Dengue 2026 (Loka × WIE ICESI)
              </Typography>
              <Typography sx={{ fontSize: "0.78rem", color: EDITORIAL.inkMuted }}>
                Fuentes: SIVIGILA (INS) 2007–2026 · NASA POWER · DANE · REPS 2022 · Arias (2015) · Mordecai (2017) · Caldwell (2021)
              </Typography>
            </Stack>
          </Box>
        </>
      )}
    </Box>
  );
};

export default ObservatorioPage;
