import type { Theme, Components } from "@mui/material/styles";
import { boxClasses, inputBaseClasses } from "@mui/material";

const Select: Components<Omit<Theme, "components">>["MuiSelect"] = {
  styleOverrides: {
    root: ({ theme }) => ({
      padding: theme.spacing(0, 1.25),
      borderRadius: Number(theme.shape.borderRadius) * 4.5,
      [`&.${inputBaseClasses.root}`]: {
        border: "none",
        [`& .${boxClasses.root}`]: {
          minWidth: 20,
        },
      },
    }),
    select: ({ theme }) => ({
      padding: theme.spacing(1),
      paddingRight: "0 !important",
      backgroundColor: "transparent !important",
      fontSize: theme.typography.body2.fontSize,
      color: theme.palette.text.secondary,
      fontWeight: 600,
      border: "none",
    }),
    icon: ({ theme }) => ({
      color: theme.palette.text.secondary,
    }),
  },
};

export default Select;
