import { PaletteColorOptions, PaletteOptions } from "@mui/material/styles";
import { grey, red, green, blue, yellow, skyblue, tinta } from "./colors";

declare module "@mui/material/styles" {
  interface PaletteOptions {
    neutral?: PaletteColorOptions;
    transparent?: {
      success: PaletteColorOptions;
      warning: PaletteColorOptions;
      error: PaletteColorOptions;
    };
    gradients?: {
      primary: PaletteColorOptions;
      secondary?: PaletteColorOptions;
    };
  }
  interface SimplePaletteColorOptions {
    lighter?: string;
    darker?: string;
    state?: string;
  }
  interface Palette {
    neutral: PaletteColor;
    gradients: {
      primary: PaletteColor;
      secondary: PaletteColor;
    };
    transparent: {
      success: PaletteColor;
      warning: PaletteColor;
      error: PaletteColor;
    };
  }
  interface PaletteColor {
    lighter: string;
    darker: string;
    state: string;
  }
}

const palette: PaletteOptions = {
  grey,
  // neutral: {
  //   light: gray[100],
  //   main: gray[500],
  //   dark: gray[900],
  // },
  neutral: {
    lighter: grey[100],
    light: grey[300],
    main: grey[500],
    dark: grey[700],
    darker: grey[900],
  },
  // La interfaz es tinta sobre papel: lo "primario" es el negro, no un morado de marca.
  primary: {
    light: grey[800],
    main: tinta[900],
    dark: "#000000",
    darker: tinta[900],
  },
  secondary: {
    light: grey[700],
    main: grey[900],
  },
  // secondary: {
  //   light: skyblue[300],
  //   main: skyblue[500],
  //   dark: indigo[300],
  // },
  // info: {
  //   lighter: white[100],
  //   light: white[200],
  //   main: white[300],
  //   dark: white[400],
  //   darker: white[500],
  // },
  info: {
    light: skyblue[300],
    main: skyblue[500],
  },
  success: {
    main: green[500],
    dark: green[900],
  },
  warning: {
    light: yellow[300],
    main: yellow[500],
  },
  error: {
    light: red[100],
    main: red[500],
    dark: red[900],
  },
  text: {
    primary: tinta[900],
    secondary: tinta[600],
    disabled: grey[700],
  },
  divider: grey[300],
  gradients: {
    primary: {
      main: tinta[900],
      state: tinta[900],
    },
    secondary: {
      main: blue[500],
      state: skyblue[500],
    },
  },
};

export default palette;
