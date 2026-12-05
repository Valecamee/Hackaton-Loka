import type { Theme, Components } from "@mui/material/styles";
import { menuClasses } from "@mui/material/Menu";
import customShadows from "theme/shadows";

const Paper: Components<Omit<Theme, "components">>["MuiPaper"] = {
  styleOverrides: {
    root: ({ theme }) => ({
      padding: theme.spacing(3.5),
      backgroundColor: theme.palette.common.white,
      borderRadius: Number(theme.shape.borderRadius) * 5,
      boxShadow: "none",

      [`&.${menuClasses.paper}`]: {
        padding: 0,
        boxShadow: customShadows[0],
        borderRadius: Number(theme.shape.borderRadius) * 2.5,
      },
    }),
  },
};

export default Paper;
