import type { Theme, Components } from "@mui/material/styles";

const Card: Components<Omit<Theme, "components">>["MuiCard"] = {
  styleOverrides: {
    root: ({ theme }) => ({
      padding: theme.spacing(2),
    }),
  },
};

export default Card;
