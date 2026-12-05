import { PaletteColorOptions, PaletteOptions } from "@mui/material/styles";
import {
  grey,
  red,
  green,
  blue,
  yellow,
  skyblue,
  purple,
  indigo,
} from "./colors";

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
  primary: {
    light: purple[300],
    main: purple[500],
  },
  secondary: {
    light: indigo[300],
    main: indigo[500],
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
    primary: indigo[500],
    secondary: grey[700],
    disabled: grey[500],
  },
  gradients: {
    primary: {
      main: purple[500],
      state: indigo[300],
    },
    secondary: {
      main: blue[500],
      state: skyblue[500],
    },
  },
};

export default palette;
