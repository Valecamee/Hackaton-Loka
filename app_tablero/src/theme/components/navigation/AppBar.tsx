import type { Theme, Components } from "@mui/material/styles";

const AppBar: Components<Omit<Theme, "components">>["MuiAppBar"] = {
  styleOverrides: {
    colorPrimary: {
      backgroundColor: "transparent",
      borderRadius: 0,
      boxShadow: "none",
    },
  },
};

export default AppBar;
