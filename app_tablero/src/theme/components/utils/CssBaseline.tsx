import type { Theme, Components } from "@mui/material";
import scrollbar from "theme/styles/scrollbar";
import echart from "theme/styles/echart";

const CssBaseline: Components<Omit<Theme, "components">>["MuiCssBaseline"] = {
  defaultProps: {},
  styleOverrides: (theme) => ({
    "*, *::before, *::after": {
      margin: 0,
      padding: 0,
    },
    ":root": {
      // Curvas fuertes: las de CSS por defecto se sienten blandas.
      "--ease-out": "cubic-bezier(0.23, 1, 0.32, 1)",
      "--ease-in-out": "cubic-bezier(0.77, 0, 0.175, 1)",
    },
    html: {
      scrollBehavior: "smooth",
      // En el celular: sin destello gris al tocar y sin que el pull-to-refresh secuestre el scroll.
      WebkitTapHighlightColor: "transparent",
      overscrollBehaviorY: "none",
    },
    body: {
      fontVariantLigatures: "none",
      fontVariantNumeric: "tabular-nums",
      backgroundColor: theme.palette.grey[200],
      ...scrollbar(theme),
    },

    // Todo lo que se presiona responde al instante (al bajar el dedo, no al soltarlo).
    "button, a, [role='button']": {
      touchAction: "manipulation",
    },
    ".MuiButtonBase-root:not(.MuiListItemButton-root):not(.MuiCheckbox-root)": {
      transition: "transform 160ms var(--ease-out)",
      userSelect: "none",
      "&:active": { transform: "scale(0.97)" },
    },
    ".MuiListItemButton-root": {
      transition: "background-color 150ms ease",
      userSelect: "none",
      "&:active": { backgroundColor: theme.palette.grey[300] },
    },

    // Foco visible solo con teclado.
    ":focus-visible": {
      outline: `2px solid ${theme.palette.primary.main}`,
      outlineOffset: 2,
    },

    // iOS hace zoom en inputs con letra < 16 px y no lo deshace.
    "@media (pointer: coarse)": {
      "input, textarea, select": { fontSize: "16px !important" },
    },

    // Entrada de la página: una sola vez por visita. Cada tarjeta trae su --retraso.
    "@keyframes entra": {
      from: { opacity: 0, transform: "translateY(var(--subida, 8px))" },
      to: { opacity: 1, transform: "translateY(0)" },
    },
    ".entra": {
      animation: "entra 280ms var(--ease-out) both",
      animationDelay: "var(--retraso, 0ms)",
    },

    // Cambio de departamento en el detalle: fundido corto con un poco de desenfoque.
    "@keyframes cambia": {
      from: { opacity: 0, filter: "blur(2px)" },
      to: { opacity: 1, filter: "blur(0)" },
    },
    ".cambia": {
      animation: "cambia 180ms var(--ease-out)",
    },

    // Mapa en relieve (MapLibre): rótulos de contexto como en un atlas impreso.
    ".rotulo-mapa": {
      pointerEvents: "none",
      whiteSpace: "nowrap",
      fontFamily: theme.typography.fontFamily,
      fontSize: 10,
      fontWeight: 600,
      letterSpacing: "0.14em",
      textTransform: "uppercase",
      color: "rgba(27, 28, 26, 0.42)",
    },
    ".rotulo-mar": {
      fontSize: 11,
      fontWeight: 500,
      fontStyle: "italic",
      letterSpacing: "0.04em",
      textTransform: "none",
      color: "rgba(38, 72, 92, 0.5)",
    },
    ".maplibregl-ctrl-attrib": {
      fontFamily: theme.typography.fontFamily,
      fontSize: 10,
    },
    ".maplibregl-cooperative-gesture-screen": {
      fontFamily: theme.typography.fontFamily,
      fontSize: 15,
      fontWeight: 500,
      backgroundColor: "rgba(27, 28, 26, 0.55)",
    },

    // Movimiento reducido: sin desplazamientos ni retrasos; se conservan los fundidos.
    "@media (prefers-reduced-motion: reduce)": {
      html: { scrollBehavior: "auto" },
      ".entra": { animationName: "cambia", animationDelay: "0ms" },
      ".cambia": { filter: "none" },
      ".MuiButtonBase-root:active": { transform: "none !important" },
    },
    ...echart(),
  }),
};

export default CssBaseline;
