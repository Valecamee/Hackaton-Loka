import { fontFamily } from "theme/typography";
import Link from "@mui/material/Link";
import Box from "@mui/material/Box";
import List from "@mui/material/List";
import Stack from "@mui/material/Stack";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import ListItem from "./list-items/ListItem";
import CollapseListItem from "./list-items/CollapseListItem";
import IconifyIcon from "components/base/IconifyIcon";
import sitemap from "routes/sitemap";
import { tablero } from "data/tablero";

export const Marca = ({ tam = 44 }: { tam?: number }) => (
  <Stack
    alignItems="center"
    justifyContent="center"
    height={tam}
    width={tam}
    flexShrink={0}
    borderRadius="50%"
    sx={(theme) => ({
      background: `linear-gradient(135deg, ${theme.palette.gradients.primary.state} 0%, ${theme.palette.gradients.primary.main} 100%)`,
    })}
  >
    <IconifyIcon icon="ic:round-pest-control" color="common.white" fontSize={tam * 0.55} />
  </Stack>
);

const DrawerItems = () => {
  return (
    <>
      <Stack
        pt={5}
        pb={4.5}
        px={4.5}
        justifyContent="flex-start"
        position="sticky"
        top={0}
        borderBottom={1}
        borderColor="grey.200"
        bgcolor="white"
        zIndex={1000}
      >
        <ButtonBase component={Link} href="/" disableRipple>
          <Box mr={1.75}>
            <Marca />
          </Box>
          <Typography
            variant="h4"
            textTransform="uppercase"
            letterSpacing={1}
            fontFamily={fontFamily.poppins}
            lineHeight={1.1}
            textAlign="left"
          >
            Alerta
            <br />
            Dengue
          </Typography>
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

      <Box mt="auto" mx={3} mb={5} p={2.5} borderRadius={4} bgcolor="grey.200">
        <Typography variant="subtitle2" color="text.primary" fontWeight={700}>
          Datos y modelo
        </Typography>
        <Typography variant="caption" color="text.secondary" fontWeight={400} component="p" mt={0.5}>
          Casos de SIVIGILA (INS) hasta la semana {tablero.num_semana} de {tablero.anio}. Clima de
          NASA POWER, fenómeno de El Niño (ONI) e índice Q(T) de Arias et al. (2015).
        </Typography>
        <Typography variant="caption" color="text.secondary" fontWeight={400} component="p" mt={1}>
          Casos: {tablero.modelo_casos} · Alerta 1 sem.: {tablero.modelo_alerta.alerta_1sem} ·
          Alerta 4 sem.: {tablero.modelo_alerta.alerta_4sem}
        </Typography>
      </Box>
    </>
  );
};

export default DrawerItems;
