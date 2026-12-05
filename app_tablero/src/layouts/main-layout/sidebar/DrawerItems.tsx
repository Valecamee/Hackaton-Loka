import Link from "@mui/material/Link";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import Stack from "@mui/material/Stack";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import ListItem from "./list-items/ListItem";
import CollapseListItem from "./list-items/CollapseListItem";
import sitemap from "routes/sitemap";
import { tablero } from "data/tablero";

// Marca tipográfica: sin degradado ni ícono en círculo.
export const Marca = () => (
  <Box textAlign="left">
    <Typography
      fontWeight={600}
      fontSize="1.0625rem"
      letterSpacing="-0.01em"
      lineHeight={1.2}
      color="text.primary"
    >
      Alerta dengue
    </Typography>
    <Typography variant="caption" color="text.secondary" component="p">
      Colombia · por departamento
    </Typography>
  </Box>
);

const DrawerItems = () => {
  return (
    <>
      <Stack
        pt={4}
        pb={3.5}
        px={3.5}
        justifyContent="flex-start"
        position="sticky"
        top={0}
        borderBottom={1}
        borderColor="divider"
        bgcolor="white"
        zIndex={1000}
      >
        <ButtonBase component={Link} href="/" disableRipple>
          <Marca />
        </ButtonBase>
      </Stack>

      <List component="nav" sx={{ mt: 2.5, mb: 4, p: 0, pl: 3 }}>
        {sitemap.map((route) =>
          route.items ? (
            <CollapseListItem key={route.id} {...route} />
          ) : (
            <ListItem key={route.id} {...route} />
          ),
        )}
      </List>

      <Box
        mt="auto"
        mx={3.5}
        mb={4}
        pt={2.5}
        borderTop={1}
        borderColor="divider"
      >
        <Typography variant="subtitle2" color="text.primary" fontWeight={700}>
          Datos y modelo
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          fontWeight={400}
          component="p"
          mt={0.5}
        >
          Casos de SIVIGILA (INS) hasta la semana {tablero.num_semana} de{" "}
          {tablero.anio}. Clima de NASA POWER, fenómeno de El Niño (ONI) e
          índice Q(T) de Arias et al. (2015).
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          fontWeight={400}
          component="p"
          mt={1}
        >
          Casos: {tablero.modelo_casos} · Alerta 1 sem.:{" "}
          {tablero.modelo_alerta.alerta_1sem} · Alerta 4 sem.:{" "}
          {tablero.modelo_alerta.alerta_4sem}
        </Typography>
      </Box>
    </>
  );
};

export default DrawerItems;
