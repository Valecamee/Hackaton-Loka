import Grid from "@mui/material/Grid";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import IconifyIcon from "components/base/IconifyIcon";
import { tablero, departamentos, num, pct } from "data/tablero";

interface KpiProps {
  titulo: string;
  valor: string;
  detalle: string;
  icono: string;
}

const Kpi = ({ titulo, valor, detalle, icono }: KpiProps) => (
  <Paper sx={{ px: 2.5, py: 1.5, height: 1, minHeight: 100 }}>
    <Stack alignItems="center" spacing={1.75} height={1}>
      <Stack
        alignItems="center"
        justifyContent="center"
        height={52}
        width={52}
        flexShrink={0}
        bgcolor="grey.200"
        borderRadius="50%"
      >
        <IconifyIcon icon={icono} color="primary.main" fontSize="h4.fontSize" />
      </Stack>
      <div>
        <Typography variant="body2" color="text.secondary">
          {titulo}
        </Typography>
        <Typography variant="h4">{valor}</Typography>
        <Typography variant="caption" color="text.secondary" fontWeight={400}>
          {detalle}
        </Typography>
      </div>
    </Stack>
  </Paper>
);

const Kpis = () => {
  const n = departamentos.length;
  const a4 = departamentos.filter((e) => e.a4).length;
  const a1 = departamentos.filter((e) => e.a1).length;
  const casos = departamentos.reduce((s, e) => s + (e.casos ?? 0), 0);
  const conPron = departamentos.filter((e) => e.suma4 !== null);
  const pron4 = conPron.reduce((s, e) => s + (e.suma4 ?? 0), 0);
  const insuf = departamentos.filter(
    (e) => e.semaforo === "control de referencia insuficiente",
  ).length;

  const kpis: KpiProps[] = [
    {
      titulo: "Semana epidemiológica",
      valor: `${tablero.num_semana} de ${tablero.anio}`,
      detalle: `${tablero.fecha} – ${tablero.fecha_fin}`,
      icono: "ic:round-calendar-month",
    },
    {
      titulo: "En alerta, próximas 4 semanas",
      valor: `${a4} de ${n}`,
      detalle: `departamentos con probabilidad ≥ ${pct(tablero.umbral_alerta.alerta_4sem)}`,
      icono: "ic:round-notifications-active",
    },
    {
      titulo: "En alerta, próxima semana",
      valor: `${a1} de ${n}`,
      detalle: `departamentos con probabilidad ≥ ${pct(tablero.umbral_alerta.alerta_1sem)}`,
      icono: "ic:round-warning-amber",
    },
    {
      titulo: "Casos en la última semana",
      valor: num(casos),
      detalle: `suma de los ${n} departamentos, sin distritos`,
      icono: "ic:round-people-alt",
    },
    {
      titulo: "Casos esperados, 4 semanas",
      valor: num(pron4),
      detalle: `${conPron.length} departamentos con pronóstico`,
      icono: "ic:round-trending-up",
    },
    {
      titulo: "Control vectorial insuficiente",
      valor: `${insuf} de ${n}`,
      detalle: "según el índice Q(T) y la temperatura",
      icono: "ic:round-pest-control",
    },
  ];

  return (
    <Grid container spacing={2.5}>
      {kpis.map((k) => (
        <Grid key={k.titulo} size={{ xs: 12, sm: 6, md: 4, xl: 2 }}>
          <Kpi {...k} />
        </Grid>
      ))}
    </Grid>
  );
};

export default Kpis;
