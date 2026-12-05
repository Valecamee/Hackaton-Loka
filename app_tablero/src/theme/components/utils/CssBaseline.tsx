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
    html: {
      scrollBehavior: "smooth",
    },
    body: {
      fontVariantLigatures: "none",
      backgroundColor: theme.palette.grey[200],
      ...scrollbar(theme),
    },
    ...echart(),
  }),
};

export default CssBaseline;
