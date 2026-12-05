import type { Theme, Components } from "@mui/material/styles";
import { dividerClasses } from "@mui/material";

const Divider: Components<Omit<Theme, "components">>["MuiDivider"] = {
  styleOverrides: {
    root: ({ theme }) => ({
      height: 2,
      alignItems: "center",
      backgroundColor: "transparent",
      borderColor: theme.palette.grey[200],

      [`&.${dividerClasses.withChildren}`]: {
        height: "0 !important",
        color: theme.palette.text.secondary,
        backgroundColor: "transparent",
        fontWeight: 500,

        "&::before": {
          backgroundColor: theme.palette.grey[200],
        },
        "&::after": {
          backgroundColor: theme.palette.grey[200],
        },
      },
    }),
  },
};

export default Divider;
