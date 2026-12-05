import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Divider from "@mui/material/Divider";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import Autocomplete from "@mui/material/Autocomplete";
import IconifyIcon from "components/base/IconifyIcon";
import SerieChart from "./SerieChart";
import { tablero, entidades, Entidad, SEMAFORO, num, pct, dec } from "data/tablero";

interface DetalleProps {
  entidad: Entidad;
  onSeleccion: (id: string) => void;
}

const Alerta = ({ titulo, p, activa }: { titulo: string; p: number; activa: boolean }) => (
  <Box flex={1} p={1.5} borderRadius={3} bgcolor="grey.200">
    <Typography variant="caption" color="text.secondary" fontWeight={500}>
      {titulo}
    </Typography>
    <Typography variant="h4">{pct(p)}</Typography>
    <Stack alignItems="center" spacing={0.5}>
      <IconifyIcon
        icon={activa ? "ic:round-notifications-active" : "ic:round-notifications-none"}
        sx={{ color: activa ? "#dc3c3d" : "text.secondary" }}
        fontSize="body1.fontSize"
      />
      <Typography variant="caption" fontWeight={700} color={activa ? "#c2302f" : "text.secondary"}>
        {activa ? "Alerta activada" : "Sin alerta"}
      </Typography>
    </Stack>
  </Box>
);

const Dato = ({ titulo, valor }: { titulo: string; valor: string }) => (
  <Stack justifyContent="space-between" py={0.5}>
    <Typography variant="body2" color="text.secondary">
      {titulo}
    </Typography>
    <Typography variant="body2" fontWeight={700}>
      {valor}
    </Typography>
  </Stack>
);

const opciones = [...entidades].sort(
  (a, b) => a.tipo.localeCompare(b.tipo) || a.nombre.localeCompare(b.nombre, "es"),
);

const Detalle = ({ entidad: e, onSeleccion }: DetalleProps) => {
  const s = SEMAFORO[e.semaforo];
  return (
    <Paper sx={{ height: 1 }}>
      <Autocomplete
        options={opciones}
        value={e}
        disableClearable
        groupBy={(o) => (o.tipo === "departamento" ? "Departamentos" : "Distritos")}
        getOptionLabel={(o) => o.nombre}
        isOptionEqualToValue={(a, b) => a.id === b.id}
        onChange={(_, v) => v && onSeleccion(v.id)}
        renderInput={(params) => (
          <TextField {...params} variant="filled" placeholder="Buscar departamento o distrito" />
        )}
      />

      <Stack mt={2} alignItems="baseline" spacing={1}>
        <Typography variant="h4">{e.nombre}</Typography>
        <Typography variant="body2" color="text.secondary">
          {e.tipo === "departamento" ? "Departamento" : "Distrito"} · código {e.id}
        </Typography>
      </Stack>

      <Stack direction="row" spacing={1.5} mt={1.5}>
        <Alerta titulo="Alerta próxima semana" p={e.p1} activa={e.a1} />
        <Alerta titulo="Alerta próximas 4 semanas" p={e.p4} activa={e.a4} />
      </Stack>

      <Box mt={1.5}>
        <Dato titulo={`Casos semana ${tablero.num_semana}`} valor={num(e.casos)} />
        <Dato titulo="Casos esperados, próximas 4 semanas" valor={num(e.suma4)} />
        <Dato titulo="Incidencia esperada (por 100.000 hab.)" valor={dec(e.incid4)} />
        <Dato titulo="Camas por 100.000 hab." valor={dec(e.camas)} />
      </Box>

      {e.suma4 === null && (
        <Typography variant="caption" color="text.secondary" fontWeight={400} component="p" mt={0.5}>
          Sin casos publicados en la última semana: no se pronostican casos, solo la probabilidad de
          alerta.
        </Typography>
      )}

      <Divider sx={{ my: 1.5 }} />

      <Typography variant="body2" color="text.secondary" fontWeight={500}>
        Control vectorial según Q(T)
      </Typography>
      <Stack alignItems="center" spacing={0.75} mt={0.5}>
        <IconifyIcon icon={s.icono} sx={{ color: s.color }} fontSize="h5.fontSize" />
        <Typography variant="body1" fontWeight={700}>
          {s.corto}
        </Typography>
      </Stack>
      <Typography variant="caption" color="text.secondary" fontWeight={400} component="p">
        {s.largo}. Temperatura de la semana anterior: {dec(e.temp)} °C · control necesario φ·Kx ={" "}
        {dec(e.phiKx, 2)} (referencia del paper: {dec(tablero.control_ref, 2)}).
      </Typography>
    </Paper>
  );
};

export const SerieDetalle = ({ entidad }: { entidad: Entidad }) => (
  <Paper sx={{ height: 1 }}>
    <Typography variant="h5">Casos semanales y pronóstico · {entidad.nombre}</Typography>
    <Typography variant="body2" color="text.secondary">
      Últimas 52 semanas observadas y las 4 siguientes según el modelo ({tablero.modelo_casos})
    </Typography>
    <SerieChart entidad={entidad} sx={{ height: "360px !important", width: 1, mt: 2 }} />
  </Paper>
);

export default Detalle;
