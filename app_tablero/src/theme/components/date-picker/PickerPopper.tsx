import type { Theme, Components } from "@mui/material/styles";
import customShadows from "theme/shadows";

const PickerPopper: Components<Omit<Theme, "components">>["MuiPickerPopper"] = {
  styleOverrides: {
    root: {},
    paper: {
      padding: 0,
      boxShadow: customShadows[0],
    },
  },
};

export default PickerPopper;
