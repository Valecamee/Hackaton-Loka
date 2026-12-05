import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ButtonBase from "@mui/material/ButtonBase";
import { EDITORIAL } from "lib/themeTokens";

export type SeccionActiva = "mapa" | "rebobinar" | "simulador" | "recomendaciones";

interface TopBarObservatorioProps {
  seccion: SeccionActiva;
  onCambiarSeccion: (s: SeccionActiva) => void;
  semanaLabel: string;
  oni2m: number;
  coords?: { lat: number; lon: number } | null;
}

const SECCIONES: { id: SeccionActiva; titulo: string }[] = [
  { id: "mapa", titulo: "Mapa de Colombia" },
  { id: "rebobinar", titulo: "Rebobinar 2025" },
  { id: "simulador", titulo: "Simulador del Criadero" },
  { id: "recomendaciones", titulo: "Recomendaciones" },
];

export const LogoPikup = ({ size = 32 }: { size?: number }) => (
  <Box component="svg" viewBox="0 0 32 32" width={size} height={size} flexShrink={0} aria-hidden>
    <rect width="32" height="32" rx="8" fill={EDITORIAL.pikup} />
    <path
      d="M16 6.5c0 0-6.5 7.6-6.5 12.1a6.5 6.5 0 0 0 13 0C22.5 14.1 16 6.5 16 6.5z"
      fill="#fff"
    />
    <circle cx="16" cy="19" r="2.1" fill={EDITORIAL.pikup} />
  </Box>
);

const TopBarObservatorio = ({
  seccion,
  onCambiarSeccion,
  semanaLabel,
  oni2m,
  coords,
}: TopBarObservatorioProps) => {
  return (
    <Box component="header" sx={{ position: "sticky", top: 0, zIndex: 50, flexShrink: 0 }}>
      {/* Franja institucional sólida en verde petróleo profundo (referencia CAEM) */}
      <Box
        sx={{
          position: "relative",
          bgcolor: EDITORIAL.petrol,
          color: "#FFFFFF",
          overflow: "hidden",
          borderBottom: "1px solid rgba(255, 255, 255, 0.1)",
        }}
      >
        {/* Silueta montañosa / andina muy sutil de fondo como en CAEM */}
        <Box
          component="svg"
          viewBox="0 0 1440 72"
          preserveAspectRatio="none"
          aria-hidden
          sx={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            opacity: 0.14,
            pointerEvents: "none",
          }}
        >
          <path
            d="M0 72 L0 48 L120 30 L240 52 L390 22 L530 46 L680 18 L820 44 L980 20 L1140 42 L1310 24 L1440 46 L1440 72 Z"
            fill="#071E1C"
          />
          <path
            d="M0 72 L0 58 L190 42 L340 60 L510 36 L710 56 L920 34 L1120 55 L1320 38 L1440 54 L1440 72 Z"
            fill="#2B6770"
          />
        </Box>

        <Box
          sx={{
            position: "relative",
            zIndex: 1,
            maxWidth: 1680,
            mx: "auto",
            px: { xs: 2, md: 3 },
            minHeight: 60,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2.5,
            flexWrap: "wrap",
          }}
        >
          {/* Marca Pikup */}
          <ButtonBase
            onClick={() => onCambiarSeccion("mapa")}
            disableRipple
            sx={{ display: "flex", alignItems: "center", gap: 1.35, py: 0.75, textAlign: "left" }}
          >
            <LogoPikup size={32} />
            <Box>
              <Typography
                className="font-editorial"
                sx={{ fontSize: "1.22rem", fontWeight: 700, color: "#FFFFFF", lineHeight: 1.05 }}
              >
                Pikup
              </Typography>
              <Typography sx={{ fontSize: "0.73rem", color: "rgba(255, 255, 255, 0.78)", lineHeight: 1.2 }}>
                Sistema Nacional de Alerta de Dengue · Colombia
              </Typography>
            </Box>
          </ButtonBase>

          {/* Menú limpio y espaciado de 4 secciones */}
          <Box
            component="nav"
            aria-label="Secciones principales"
            sx={{
              display: "flex",
              alignItems: "stretch",
              gap: { xs: 1.5, md: 3.25 },
              alignSelf: "stretch",
              overflowX: "auto",
            }}
          >
            {SECCIONES.map((item) => {
              const activa = seccion === item.id;
              return (
                <ButtonBase
                  key={item.id}
                  onClick={() => onCambiarSeccion(item.id)}
                  aria-current={activa ? "page" : undefined}
                  disableRipple
                  sx={{
                    py: 2,
                    px: 0.35,
                    fontSize: "0.9rem",
                    fontWeight: activa ? 700 : 500,
                    color: activa ? "#FFFFFF" : "rgba(255, 255, 255, 0.78)",
                    whiteSpace: "nowrap",
                    borderBottom: "3px solid",
                    borderColor: activa ? "#EAB308" : "transparent",
                    transition: "color 140ms ease, border-color 140ms ease",
                    "&:hover": { color: "#FFFFFF" },
                  }}
                >
                  {item.titulo}
                </ButtonBase>
              );
            })}
          </Box>

          {/* Contexto epidemiológico discreto */}
          <Stack
            direction="row"
            alignItems="center"
            spacing={1.25}
            flexShrink={0}
            sx={{ display: { xs: "none", xl: "flex" } }}
          >
            <Typography className="num-tabular" sx={{ fontSize: "0.8rem", color: "rgba(255,255,255,0.88)", whiteSpace: "nowrap" }}>
              {semanaLabel}
            </Typography>
            <Box sx={{ width: "1px", height: 14, bgcolor: "rgba(255,255,255,0.28)" }} />
            <Typography className="num-tabular" sx={{ fontSize: "0.8rem", color: "#FDE047", fontWeight: 600, whiteSpace: "nowrap" }}>
              Clima Pacífico {oni2m >= 0 ? `+${oni2m.toFixed(1)}` : oni2m.toFixed(1)} °C
            </Typography>
          </Stack>
        </Box>
      </Box>

      {/* Sub-barra blanca de guía interactiva y coordenadas (estilo CAEM) */}
      {(seccion === "mapa" || seccion === "rebobinar") && (
        <Box
          sx={{
            bgcolor: EDITORIAL.white,
            borderBottom: `1px solid ${EDITORIAL.border}`,
            px: { xs: 2, md: 3 },
            py: 0.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 2,
          }}
        >
          <Typography sx={{ fontSize: "0.76rem", color: EDITORIAL.inkSecondary }}>
            {seccion === "mapa"
              ? "Haz clic en cualquier departamento para explorar su pronóstico a 8 semanas · Estándar INS / OPS"
              : "Reproduce 2025 semana a semana y compara las alertas tempranas con los brotes reales"}
          </Typography>
          <Typography className="num-tabular" sx={{ fontSize: "0.76rem", color: EDITORIAL.ink, fontWeight: 600, whiteSpace: "nowrap" }}>
            {coords
              ? `Lat: ${coords.lat.toFixed(4)}°  |  Lon: ${coords.lon.toFixed(4)}°`
              : "Lat: 4.5709°  |  Lon: -74.2973°"}
          </Typography>
        </Box>
      )}
    </Box>
  );
};

export default TopBarObservatorio;
