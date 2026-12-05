import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import { tablero, departamentos, num, pct } from "data/tablero";

interface Cifra {
  titulo: string;
  valor: string;
  de?: string; // "de 32": se escribe pequeño junto a la cifra
  detalle: string;
}

// Una sola franja de cifras: sin íconos decorativos ni tarjetas sueltas. La primera es la que
// importa (cuántos departamentos entran en alerta) y lleva más peso; las demás la acompañan.
const Kpis = () => {
  const n = departamentos.length;
  const a4 = departamentos.filter((e) => e.a4).length;
  const sobre = departamentos.filter((e) => e.sit === "brote").length;
  const casos = departamentos.reduce((s, e) => s + (e.casos ?? 0), 0);
  const conPron = departamentos.filter((e) => e.suma4 !== null);
  const pron4 = conPron.reduce((s, e) => s + (e.suma4 ?? 0), 0);
  const insuf = departamentos.filter(
    (e) => e.semaforo === "control de referencia insuficiente",
  ).length;

  const cifras: Cifra[] = [
    {
      titulo: "En alerta, próximas 4 semanas",
      valor: `${a4}`,
      de: `de ${n} departamentos`,
      detalle: `probabilidad ≥ ${pct(tablero.umbral_alerta.alerta_4sem)}`,
    },
    {
      titulo: `Sobre el límite del canal, sem. ${tablero.num_semana}`,
      valor: `${sobre}`,
      de: `de ${n}`,
      detalle: "canal endémico, método del INS",
    },
    {
      titulo: `Casos, semana ${tablero.num_semana}`,
      valor: num(casos),
      detalle: `${n} departamentos, sin distritos`,
    },
    {
      titulo: "Casos esperados, 4 semanas",
      valor: num(pron4),
      detalle: `${conPron.length} departamentos con pronóstico`,
    },
    {
      titulo: "Control vectorial insuficiente",
      valor: `${insuf}`,
      de: `de ${n}`,
      detalle: "según Q(T) y la temperatura",
    },
  ];

  return (
    <Paper sx={{ p: 0, overflow: "hidden" }}>
      <Box
        component="dl"
        display="grid"
        gridTemplateColumns={{
          xs: "repeat(2, minmax(0, 1fr))",
          md: "1.4fr repeat(4, minmax(0, 1fr))",
        }}
        // Las líneas entre celdas son el fondo que asoma por el espacio de 1 px.
        gap="1px"
        bgcolor="grey.300"
      >
        {cifras.map((c, i) => (
          <Box
            key={c.titulo}
            bgcolor="common.white"
            px={{ xs: 2, sm: 2.5 }}
            py={{ xs: 1.75, sm: 2.25 }}
            gridColumn={{ xs: i === 0 ? "1 / -1" : "auto", md: "auto" }}
          >
            <Typography component="dt" variant="caption" color="text.secondary">
              {c.titulo}
            </Typography>
            <Box component="dd" mt={0.5}>
              <Typography
                component="span"
                fontWeight={600}
                letterSpacing="-0.025em"
                lineHeight={1.1}
                fontSize={
                  i === 0
                    ? { xs: "2.25rem", sm: "2.5rem" }
                    : { xs: "1.5rem", sm: "1.75rem" }
                }
                sx={{ fontVariantNumeric: "tabular-nums" }}
              >
                {c.valor}
              </Typography>
              {c.de && (
                <Typography
                  component="span"
                  variant="body2"
                  color="text.secondary"
                  ml={0.75}
                >
                  {c.de}
                </Typography>
              )}
              <Typography
                variant="caption"
                color="text.secondary"
                component="p"
                mt={0.25}
              >
                {c.detalle}
              </Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Paper>
  );
};

export default Kpis;
