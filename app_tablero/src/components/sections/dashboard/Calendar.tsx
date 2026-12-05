import { useState } from "react";
import dayjs, { Dayjs } from "dayjs";
import { DateCalendar } from "@mui/x-date-pickers/DateCalendar";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { PickersCalendarHeaderProps } from "@mui/x-date-pickers";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import Select, { SelectChangeEvent, selectClasses } from "@mui/material/Select";
import { inputBaseClasses } from "@mui/material/InputBase";
import { boxClasses } from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import MenuItem from "@mui/material/MenuItem";
import FormControl from "@mui/material/FormControl";
import IconifyIcon from "components/base/IconifyIcon";

interface CalendarHeaderProps {
  currentMonth: Dayjs;
  onMonthChange: (month: Dayjs) => void;
  onYearChange: (year: Dayjs) => void;
}

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const years = Array.from({ length: 100 }, (_, i) => dayjs().year() - 50 + i);

const CalendarHeader = ({
  currentMonth,
  onMonthChange,
  onYearChange,
}: CalendarHeaderProps) => {
  const handleMonthChange = (event: SelectChangeEvent<number>) => {
    const month = event.target.value as number;
    onMonthChange(dayjs(currentMonth).month(month));
  };

  const handleYearChange = (event: SelectChangeEvent<number>) => {
    const year = event.target.value as number;
    onYearChange(dayjs(currentMonth).year(year));
  };

  return (
    <Stack pb={1} spacing={2} justifyContent="center">
      <FormControl
        variant="filled"
        sx={{
          [`& .${inputBaseClasses.root}`]: {
            "&:focus-within": {
              borderColor: "transparent !important",
              boxShadow: "none",
            },
          },
        }}
      >
        <Select
          value={currentMonth.month()}
          onChange={handleMonthChange}
          IconComponent={() => (
            <IconifyIcon
              icon="ic:round-keyboard-arrow-down"
              fontSize="h3.fontSize"
            />
          )}
          sx={(theme) => ({
            [`& .${inputBaseClasses.root}`]: {
              bgcolor: `${theme.palette.neutral.light} !important`,
              [`& .${boxClasses.root}`]: {
                color: "primary.main",
              },
            },
            [`& .${selectClasses.select}`]: {
              color: `${theme.palette.primary.main} !important`,
            },
          })}
        >
          {months.map((month, index) => (
            <MenuItem key={index} value={index}>
              {month}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      <FormControl
        variant="filled"
        sx={{
          [`& .${inputBaseClasses.root}`]: {
            bgcolor: "transparent !important",
            "&:focus-within": {
              borderColor: "transparent !important",
              boxShadow: "none",
            },
          },
        }}
      >
        <Select
          value={currentMonth.year()}
          onChange={handleYearChange}
          sx={(theme) => ({
            [`& .${selectClasses.select}`]: {
              color: `${theme.palette.text.primary} !important`,
            },
          })}
          IconComponent={() => (
            <IconifyIcon
              icon="ic:round-keyboard-arrow-down"
              fontSize="h3.fontSize"
            />
          )}
        >
          {years.map((year) => (
            <MenuItem key={year} value={year}>
              {year}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    </Stack>
  );
};

const Calendar = () => {
  const [currentDate, setCurrentDate] = useState<Dayjs>(dayjs());

  const handleMonthChange = (month: Dayjs) => {
    setCurrentDate(month);
  };

  const handleYearChange = (year: Dayjs) => {
    setCurrentDate(year);
  };

  return (
    <Paper sx={{ p: 2, height: 350 }}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <DateCalendar
          sx={{ width: 1 }}
          slots={{
            calendarHeader: (props: PickersCalendarHeaderProps) => (
              <CalendarHeader
                currentMonth={props.currentMonth}
                onMonthChange={handleMonthChange}
                onYearChange={handleYearChange}
              />
            ),
          }}
          dayOfWeekFormatter={(date: Dayjs) => {
            const dayMap: { [key: string]: string } = {
              Su: "Su",
              Mo: "Mo",
              Tu: "Tu",
              We: "We",
              Th: "Th",
              Fr: "Fr",
              Sa: "St",
            };
            return dayMap[date.format("dd")] || date.format("dd");
          }}
          value={currentDate}
          onChange={(date) => setCurrentDate(date as Dayjs)}
          showDaysOutsideCurrentMonth
          fixedWeekNumber={6}
        />
      </LocalizationProvider>
    </Paper>
  );
};

export default Calendar;
