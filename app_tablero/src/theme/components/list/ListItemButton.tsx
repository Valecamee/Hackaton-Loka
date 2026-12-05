import type { Theme, Components } from "@mui/material/styles";

const ListItemButton: Components<
  Omit<Theme, "components">
>["MuiListItemButton"] = {
  styleOverrides: {
    root: ({ theme }) => ({
      color: theme.palette.text.secondary,
      padding: theme.spacing(0.875, 1.25),
      borderRadius: Number(theme.shape.borderRadius) * 1.25,
      "@media (hover: hover) and (pointer: fine)": {
        "&:hover": { backgroundColor: theme.palette.grey[200] },
      },
    }),
  },
};

export default ListItemButton;
