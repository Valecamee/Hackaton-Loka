import { createTheme } from "@mui/material/styles";
import { EDITORIAL } from "../lib/themeTokens";

export const observatorioTheme = createTheme({
  palette: {
    mode: "light",
    background: {
      default: EDITORIAL.paper,
      paper: EDITORIAL.white,
    },
    primary: {
      main: EDITORIAL.petrol,
    },
    secondary: {
      main: EDITORIAL.pikup,
    },
    error: {
      main: "#DC2626",
    },
    warning: {
      main: "#EAB308",
    },
    success: {
      main: "#16A34A",
    },
    text: {
      primary: EDITORIAL.ink,
      secondary: EDITORIAL.inkSecondary,
    },
    divider: EDITORIAL.border,
  },
  typography: {
    fontFamily: '"Plus Jakarta Sans", system-ui, -apple-system, sans-serif',
    h1: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600, letterSpacing: "-0.02em" },
    h2: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600, letterSpacing: "-0.02em" },
    h3: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600, letterSpacing: "-0.015em" },
    h4: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600 },
    h5: { fontFamily: '"Fraunces", Georgia, serif', fontWeight: 600 },
    h6: { fontFamily: '"Plus Jakarta Sans", sans-serif', fontWeight: 700 },
    button: { textTransform: "none", fontWeight: 600 },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: {
        root: { backgroundImage: "none", boxShadow: "none" },
      },
    },
    MuiTooltip: {
      styleOverrides: {
        tooltip: {
          backgroundColor: EDITORIAL.ink,
          color: EDITORIAL.white,
          fontSize: 12.5,
        },
      },
    },
  },
});
