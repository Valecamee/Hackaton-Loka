import type {} from "@mui/x-data-grid/themeAugmentation";
import type {} from "@mui/x-date-pickers/themeAugmentation";
import { createTheme } from "@mui/material";
import palette from "./palette";
import typography from "./typography";
import customShadows from "./shadows";

import Button from "./components/button/Button";
import ButtonBase from "./components/button/ButtonBase";
import IconButton from "./components/button/IconButton";
import Toolbar from "./components/button/Toolbar";

import Stack from "./components/layout/Stack";
import Paper from "./components/surface/Paper";

import AppBar from "./components/navigation/AppBar";
import Drawer from "./components/navigation/Drawer";
import Link from "./components/navigation/Link";

import List from "./components/list/List";
import ListItemButton from "./components/list/ListItemButton";
import ListItemIcon from "./components/list/ListItemIcon";
import ListItemText from "./components/list/ListItemText";
import Collapse from "./components/list/Collapse";
import MenuItem from "./components/list/MenuItem";

import Checkbox from "./components/input/Checkbox";
import InputBase from "./components/input/InputBase";
import FilledInput from "./components/input/FilledInput";
import FormControlLabel from "./components/input/FormControlLabel";
import InputAdornment from "./components/input/InputAdornment";
import OutlinedInput from "./components/input/OutlinedInput";
import InputLabel from "./components/input/InputLabel";
import Select from "./components/input/Select";

import Card from "./components/card/Card";
import CardMedia from "./components/card/CardMedia";
import CardContent from "./components/card/CardContent";

import Avatar from "./components/data-display/Avatar";
import AvatarGroup from "./components/data-display/AvatarGroup";
import Chip from "./components/data-display/Chip";
import Badge from "./components/data-display/Badge";
import Divider from "./components/data-display/Divider";
import PaginationItem from "./components/pagination/PaginationItem";

import DataGrid from "./components/data-grid/DataGrid";
import DateCalendar from "./components/date-picker/DateCalendar";
import YearCalendar from "./components/date-picker/YearCalendar";
import MonthCalendar from "./components/date-picker/MonthCalendar";
import PickerPopper from "./components/date-picker/PickerPopper";

import CssBaseline from "./components/utils/CssBaseline";

export const theme = createTheme({
  palette,
  typography,
  customShadows,
  mixins: {
    toolbar: {
      minHeight: 130,
    },
  },
  breakpoints: {
    values: {
      xs: 0,
      sm: 600,
      md: 900,
      lg: 1420,
      xl: 1780,
    },
  },
  components: {
    MuiButton: Button,
    MuiButtonBase: ButtonBase,
    MuiIconButton: IconButton,
    MuiToolbar: Toolbar,

    MuiStack: Stack,
    MuiPaper: Paper,

    MuiAppBar: AppBar,
    MuiDrawer: Drawer,
    MuiLink: Link,

    MuiCollapse: Collapse,
    MuiList: List,
    MuiListItemButton: ListItemButton,
    MuiListItemIcon: ListItemIcon,
    MuiListItemText: ListItemText,
    MuiMenuItem: MenuItem,
    MuiInputLabel: InputLabel,

    MuiCheckbox: Checkbox,
    MuiInputBase: InputBase,
    MuiFilledInput: FilledInput,
    MuiFormControlLabel: FormControlLabel,
    MuiInputAdornment: InputAdornment,
    MuiOutlinedInput: OutlinedInput,
    MuiSelect: Select,

    MuiCard: Card,
    MuiCardMedia: CardMedia,
    MuiCardContent: CardContent,

    MuiAvatar: Avatar,
    MuiAvatarGroup: AvatarGroup,
    MuiChip: Chip,
    MuiBadge: Badge,
    MuiDivider: Divider,

    MuiPaginationItem: PaginationItem,

    MuiDataGrid: DataGrid,

    MuiDateCalendar: DateCalendar,
    MuiMonthCalendar: MonthCalendar,
    MuiYearCalendar: YearCalendar,
    MuiPickerPopper: PickerPopper,

    MuiCssBaseline: CssBaseline,
  },
});
