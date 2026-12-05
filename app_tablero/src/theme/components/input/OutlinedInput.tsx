import type { Theme, Components } from "@mui/material/styles";

const OutlinedInput: Components<Omit<Theme, "components">>["MuiOutlinedInput"] =
  {
    styleOverrides: {
      root: ({ theme }) => ({
        borderRadius: Number(theme.shape.borderRadius) * 3.25,
      }),
      input: {
        padding: 0,
      },
      sizeSmall: ({ theme }) => ({
        paddingLeft: theme.spacing(1.25),
      }),
    },
  };

export default OutlinedInput;
