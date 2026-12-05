import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Autocomplete from "@mui/material/Autocomplete";
import InputAdornment from "@mui/material/InputAdornment";
import IconifyIcon from "components/base/IconifyIcon";
import SerieChart from "./SerieChart";
import {
  tablero,
  entidades,
  Entidad,
  SEMAFORO,
  CANAL,
  Zona,
  num,
  pct,
  dec,
} from "data/tablero";

const ROJO_TEXTO = "#c2302f"; // rojo de estado oscurecido para que el texto pase contraste 4.5:1

interface DetalleProps {
  entidad: Entidad;
  onSeleccion: (id: string) => void;
}

const Alerta = ({
  titulo,
  p,
  activa,
}: {
  titulo: string;
  p: number;
  activa: boolean;
}) => (
  <Box
    flex={1}
    p={1.5}
    borderRadius={3}
    bgcolor={activa ? "#FEEFEE" : "grey.200"}
    sx={{ transition: "background-color 180ms ease" }}
  >
    <Typography variant="caption" color="text.secondary" fontWeight={500}>
      {titulo}
    </Typography>
    <Typography variant="h4" lineHeight={1.25}>
      {pct(p)}
    </Typography>
    <Stack alignItems="center" spacing={0.5}>
      <IconifyIcon
        icon={
          activa
            ? "ic:round-notifications-active"
            : "ic:round-notifications-none"
        }
        sx={{ color: activa ? ROJO_TEXTO : "text.secondary" }}
        fontSize="body1.fontSize"
      />
      <Typography
        variant="caption"
        fontWeight={700}
        color={activa ? ROJO_TEXTO : "text.secondary"}
      >
        {activa ? "Alerta activada" : "Sin alerta"}
      </Typography>
    </Stack>
  </Box>
);

const Dato = ({ titulo, valor }: { titulo: string; valor: string }) => (
  <Box>
    <Typography
      variant="caption"
      color="text.secondary"
      fontWeight={500}
      component="p"
    >
      {titulo}
    </Typography>
    <Typography variant="h6" lineHeight={1.3}>
      {valor}
    </Typography>
  </Box>
);

// Situación frente al canal endémico: marca con el color del INS y el nombre de la zona en tinta.
const Situacion = ({ titulo, z }: { titulo: string; z: Zona | null }) => (
  <Box flex={1} minWidth={0}>
    <Typography variant="caption" color="text.secondary" component="p">
      {titulo}
    </Typography>
    <Stack direction="row" alignItems="center" spacing={0.75} mt={0.25}>
      <Box
        width={12}
        height={12}
        flexShrink={0}
        borderRadius={0.5}
        bgcolor={z ? CANAL[z].color : "grey.400"}
      />
      <Typography variant="body2" fontWeight={600}>
        {z ? CANAL[z].corto : "Sin datos"}
      </Typography>
    </Stack>
  </Box>
);

const opciones = [...entidades].sort(
  (a, b) =>
    a.tipo.localeCompare(b.tipo) || a.nombre.localeCompare(b.nombre, "es"),
);

const Detalle = ({ entidad: e, onSeleccion }: DetalleProps) => {
  const s = SEMAFORO[e.semaforo];
  return (
    <Paper sx={{ height: 1, display: "flex", flexDirection: "column" }}>
      <Autocomplete
        options={opciones}
        value={e}
        disableClearable
        autoHighlight
        groupBy={(o) =>
          o.tipo === "departamento" ? "Departamentos" : "Distritos"
        }
        getOptionLabel={(o) => o.nombre}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        onChange={(_, v) => v && onSeleccion(v.id)}
        renderInput={(params) => (
          <TextField
            {...params}
            variant="filled"
            placeholder="Buscar departamento o distrito"
            slotProps={{
              input: {
                ...params.InputProps,
                startAdornment: (
                  <InputAdornment position="start">
                    <IconifyIcon
                      icon="eva:search-fill"
                      color="text.secondary"
                    />
                  </InputAdornment>
                ),
              },
            }}
          />
        )}
      />

      {/* key: al cambiar de entidad, el contenido entra con un fundido corto (ver .cambia) */}
      <Box
        key={e.id}
        className="cambia"
        display="flex"
        flexDirection="column"
        flexGrow={1}
      >
        <Stack mt={2.5} alignItems="baseline" columnGap={1} flexWrap="wrap">
          <Typography variant="h4" sx={{ overflowWrap: "anywhere" }}>
            {e.nombre}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {e.tipo === "departamento" ? "Departamento" : "Distrito"} · {e.id}
          </Typography>
        </Stack>

        <Stack direction="row" spacing={1.5} mt={1.5}>
          <Alerta titulo="Próxima semana" p={e.p1} activa={e.a1} />
          <Alerta titulo="Próximas 4 semanas" p={e.p4} activa={e.a4} />
        </Stack>

        <Box
          display="grid"
          gridTemplateColumns="repeat(2, minmax(0, 1fr))"
          gap={1.5}
          mt={2}
        >
          <Dato
            titulo={`Casos semana ${tablero.num_semana}`}
            valor={num(e.casos)}
          />
          <Dato titulo="Esperados en 4 semanas" valor={num(e.suma4)} />
          <Dato titulo="Incidencia esperada /100k" valor={dec(e.incid4)} />
          <Dato titulo="Camas /100k hab." valor={dec(e.camas)} />
        </Box>

        <Box mt={2} p={1.5} borderRadius={2} border={1} borderColor="grey.300">
          <Typography variant="body2" fontWeight={700}>
            Canal endémico
          </Typography>
          <Stack direction="row" spacing={1.5} mt={1}>
            <Situacion titulo={`Semana ${tablero.num_semana}`} z={e.sit} />
            <Situacion titulo="Próximas 4 semanas" z={e.sit4} />
          </Stack>
          <Typography
            variant="caption"
            color="text.secondary"
            component="p"
            mt={1}
          >
            {e.racha > 0
              ? `Lleva ${e.racha} ${e.racha === 1 ? "semana" : "semanas seguidas"} por encima del límite superior${e.racha > 3 ? ": situación de brote según el INS" : ""}. `
              : ""}
            Método de Bortman con {tablero.canal_anios}.
          </Typography>
        </Box>

        <Stack
          mt={1.5}
          p={1.5}
          spacing={1.25}
          borderRadius={2}
          border={1}
          borderColor="grey.300"
          alignItems="flex-start"
        >
          <IconifyIcon
            icon={s.icono}
            sx={{ color: s.color, flexShrink: 0, mt: 0.25 }}
            fontSize="h5.fontSize"
          />
          <div>
            <Typography variant="body2" fontWeight={700}>
              Control vectorial Q(T): {s.corto}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              fontWeight={400}
              component="p"
            >
              {s.largo}. Temperatura de la semana anterior {dec(e.temp)} °C;
              control necesario φ·Kx = {dec(e.phiKx, 2)} (referencia del paper{" "}
              {dec(tablero.control_ref, 2)}).
            </Typography>
          </div>
        </Stack>

        <Typography variant="subtitle2" fontWeight={700} mt={2.5}>
          Casos semanales y pronóstico
        </Typography>
        {e.suma4 === null ? (
          <Typography
            variant="caption"
            color="text.secondary"
            fontWeight={400}
            component="p"
          >
            Sin casos publicados en la última semana: no se pronostican casos,
            solo la probabilidad de alerta.
          </Typography>
        ) : (
          <Typography
            variant="caption"
            color="text.secondary"
            fontWeight={400}
            component="p"
          >
            52 semanas observadas y las 4 siguientes ({tablero.modelo_casos}),
            sobre el canal endémico
          </Typography>
        )}
        <SerieChart
          entidad={e}
          sx={{ height: "280px !important", width: 1, mt: 1, flexGrow: 1 }}
        />
      </Box>
    </Paper>
  );
};

export default Detalle;
