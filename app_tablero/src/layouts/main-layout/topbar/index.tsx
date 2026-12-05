import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Toolbar from "@mui/material/Toolbar";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import IconifyIcon from "components/base/IconifyIcon";
import { Marca } from "layouts/main-layout/sidebar/DrawerItems";
import { tablero } from "data/tablero";

interface TopbarProps {
  isClosing: boolean;
  mobileOpen: boolean;
  setMobileOpen: React.Dispatch<React.SetStateAction<boolean>>;
}

const Topbar = ({ isClosing, mobileOpen, setMobileOpen }: TopbarProps) => {
  const handleDrawerToggle = () => {
    if (!isClosing) {
      setMobileOpen(!mobileOpen);
    }
  };

  return (
    <Stack
      minHeight={90}
      py={2}
      alignItems="center"
      justifyContent="space-between"
      bgcolor="transparent"
      zIndex={1200}
      flexWrap="wrap"
      rowGap={1}
    >
      <Stack spacing={{ xs: 1.5, sm: 2 }} alignItems="center">
        <Toolbar sx={{ display: { xs: "block", lg: "none" } }}>
          <IconButton
            size="large"
            edge="start"
            color="inherit"
            aria-label="menú"
            onClick={handleDrawerToggle}
          >
            <IconifyIcon icon="ic:baseline-menu" />
          </IconButton>
        </Toolbar>
        <Box display={{ xs: "none", sm: "block", lg: "none" }}>
          <Marca />
        </Box>
        <div>
          <Typography variant="body2" color="text.secondary">
            Pronóstico para secretarías de salud
          </Typography>
          <Typography
            component="h1"
            variant="h3"
            fontSize={{ xs: "1.35rem", md: "1.75rem" }}
          >
            Alerta temprana de dengue por departamento
          </Typography>
        </div>
      </Stack>

      <Typography
        variant="body2"
        color="text.secondary"
        textAlign={{ xs: "left", md: "right" }}
        lineHeight={1.45}
      >
        Datos hasta la{" "}
        <Box component="b" color="text.primary" fontWeight={600}>
          semana {tablero.num_semana} de {tablero.anio}
        </Box>
        <br />
        {tablero.fecha} – {tablero.fecha_fin}
      </Typography>
    </Stack>
  );
};

export default Topbar;
