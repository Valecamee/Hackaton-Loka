import type { Theme, Components } from "@mui/material/styles";

const ButtonBase: Components<Omit<Theme, "components">>["MuiButtonBase"] = {
  defaultProps: {
    // Material ripple fuera: la respuesta al presionar es la escala (ver CssBaseline).
    disableRipple: true,
  },
};

export default ButtonBase;
