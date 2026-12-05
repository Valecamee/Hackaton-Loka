import type { Theme, Components } from "@mui/material/styles";

const Avatar: Components<Omit<Theme, "components">>["MuiAvatar"] = {
  styleOverrides: {
    root: ({ theme }) => ({
      color: theme.palette.common.white,
      backgroundColor: theme.palette.primary.main,
    }),
  },
};

export default Avatar;
