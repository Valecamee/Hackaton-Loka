import type { Theme, Components } from "@mui/material/styles";
import {
  dayCalendarClasses,
  pickersDayClasses,
  pickersSlideTransitionClasses,
} from "@mui/x-date-pickers";

const DateCalendar: Components<Omit<Theme, "components">>["MuiDateCalendar"] = {
  styleOverrides: {
    root: ({ theme }) => ({
      [`& .${dayCalendarClasses.header}`]: {
        display: "grid",
        gridTemplateColumns: "repeat(7, 1fr)",
        placeItems: "center",
        gap: 0,

        [`& .${dayCalendarClasses.weekDayLabel}`]: {
          color: theme.palette.text.primary,
          fontSize: theme.typography.body2.fontSize,
          fontWeight: 700,
        },
      },
      [`& .${pickersSlideTransitionClasses.root}`]: {
        [`& .${dayCalendarClasses.monthContainer}`]: {
          [`& .${dayCalendarClasses.weekContainer}`]: {
            width: "100%",
            display: "grid",
            gridTemplateColumns: "repeat(7, 1fr)",
            placeItems: "center",
            gap: 0,

            [`& .${pickersDayClasses.root}`]: {
              margin: 0,
            },
            [`& .${pickersDayClasses.today}`]: {
              border: "none",
              color: theme.palette.text.primary,
              backgroundColor: theme.palette.grey[200],
            },
            [`& .${pickersDayClasses.today}.Mui-selected`]: {
              color: theme.palette.common.white,
              backgroundColor: theme.palette.primary.main,
            },
          },
        },
      },
    }),
  },
};

export default DateCalendar;
