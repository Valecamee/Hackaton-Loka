import { Theme, Components } from "@mui/material/styles";

const Button: Components<Omit<Theme, "components">>["MuiButton"] = {
  defaultProps: {
    disableElevation: true,
  },
  styleOverrides: {
    root: ({ theme }) => ({
      color: theme.palette.neutral.lighter,
      borderRadius: Number(theme.shape.borderRadius) * 4,
      textTransform: "initial",
    }),
    text: ({ theme }) => ({
      color: theme.palette.text.secondary,
      backgroundColor: "transparent !important",
      fontWeight: 500,
    }),
    containedPrimary: ({ theme }) => ({
      color: theme.palette.neutral.lighter,
      backgroundColor: `${theme.palette.primary.main} !important`,
    }),
    containedSecondary: ({ theme }) => ({
      color: theme.palette.text.primary,
      backgroundColor: `${theme.palette.neutral.light} !important`,
    }),
    sizeLarge: ({ theme }) => ({
      padding: theme.spacing(1.25, 3),
      fontSize: theme.typography.body1.fontSize,
    }),
    sizeMedium: ({ theme }) => ({
      padding: theme.spacing(1, 2.75),
      fontSize: theme.typography.body1.fontSize,
    }),
    sizeSmall: ({ theme }) => ({
      padding: theme.spacing(0.75, 2.35),
      fontSize: theme.typography.caption.fontSize,
      fontWeight: 600,
    }),
    startIcon: {
      marginRight: 6,
    },
    endIcon: {
      marginLeft: 6,
    },
  },
};

export default Button;
