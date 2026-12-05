import type { Theme, Components } from "@mui/material/styles";

const AvatarGroup: Components<Omit<Theme, "components">>["MuiAvatarGroup"] = {
  styleOverrides: {
    root: {},
    avatar: ({ theme }) => ({
      border: 3,
      marginLeft: theme.spacing(-2),
      borderStyle: "solid",
      borderColor: theme.palette.common.white,
      fontSize: theme.typography.body2.fontSize,
      "&:nth-of-type(1)": {
        zIndex: 99,
        backgroundColor: theme.palette.neutral.light,
      },
    }),
  },
};

export default AvatarGroup;
