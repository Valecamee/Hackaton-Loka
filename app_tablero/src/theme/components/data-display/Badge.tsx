import type { Theme, Components } from "@mui/material/styles";

const Badge: Components<Omit<Theme, "components">>["MuiBadge"] = {
  styleOverrides: {
    root: {},
    badge: {
      top: 9,
      right: 8,
    },
  },
};

export default Badge;
