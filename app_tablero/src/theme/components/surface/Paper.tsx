import type { Theme, Components } from "@mui/material/styles";
import { menuClasses } from "@mui/material/Menu";
import customShadows from "theme/shadows";

const Paper: Components<Omit<Theme, "components">>["MuiPaper"] = {
  styleOverrides: {
    root: ({ theme }) => ({
      padding: theme.spacing(3),
      [theme.breakpoints.down("sm")]: { padding: theme.spacing(2.25) },
      backgroundColor: theme.palette.common.white,
      borderRadius: Number(theme.shape.borderRadius) * 3,
      // Un filo de 1 px en vez de sombra: la tarjeta se separa del papel sin flotar.
      boxShadow: `0 0 0 1px ${theme.palette.grey[300]}`,

      [`&.${menuClasses.paper}`]: {
        padding: 0,
        boxShadow: customShadows[0],
        borderRadius: Number(theme.shape.borderRadius) * 2.5,
      },
    }),
  },
};

export default Paper;
