import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import {
  pickersInputBaseClasses,
  pickersOutlinedInputClasses,
  pickersSectionListClasses,
} from "@mui/x-date-pickers";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { iconButtonClasses } from "@mui/material";
import dayjs from "dayjs";

const DateSelect = () => {
  return (
    <LocalizationProvider dateAdapter={AdapterDayjs}>
      <DatePicker
        views={["month", "year"]}
        defaultValue={dayjs("Jan-2024")}
        format="MMM YYYY"
        sx={(theme) => ({
          boxShadow: 0,
          flexShrink: 0,
          [`& .${pickersInputBaseClasses.root}`]: {
            px: 1,
            color: "neutral.darker",
            background: `${theme.palette.neutral.light} !important`,

            "& .MuiPickersInputBase-sectionsContainer": {
              py: 0.5,
              width: "auto",
              minWidth: 60,
            },
          },
          [`& .${pickersOutlinedInputClasses.root}`]: {
            [`& .${pickersOutlinedInputClasses.notchedOutline}`]: {
              borderWidth: 0,
            },
            [`&:hover .${pickersOutlinedInputClasses.notchedOutline}`]: {
              borderWidth: 0,
            },
            [`&.Mui-focused .${pickersOutlinedInputClasses.notchedOutline}`]: {
              borderWidth: 0,
            },
          },
          [`& .${pickersSectionListClasses.sectionContent}`]: {
            color: "neutral.darker",
            fontSize: "caption.fontSize",
            lineHeight: 2,
            fontWeight: 500,
          },
          [`& .${iconButtonClasses.edgeEnd}`]: {
            color: "neutral.darker",
            background: "transparent !important",
            margin: 0,

            "& > svg": {
              fontSize: "subtitle1.fontSize",
            },
          },
        })}
      />
    </LocalizationProvider>
  );
};

export default DateSelect;
