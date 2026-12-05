import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { tablero, dec, pct } from "data/tablero";

// En pantallas angostas la tabla se desliza sola, sin ensanchar la página.
const desliza = {
  overflowX: "auto",
  overscrollBehaviorX: "contain",
  mx: -1,
  px: 1,
};

const celda = {
  py: 0.75,
  px: 1,
  fontSize: "0.8125rem",
  borderColor: "grey.300",
};
const cab = { ...celda, color: "text.secondary", fontWeight: 500 };

const nombreTarea = {
  alerta_1sem: "Próxima semana",
  alerta_4sem: "Próximas 4 semanas",
};

const Desempeno = () => (
  <Paper sx={{ height: 1 }}>
    <Typography variant="h5">
      ¿Qué tan bien le fue al modelo en 2025?
    </Typography>
    <Typography variant="body2" color="text.secondary">
      2025 es el año de prueba: el modelo no lo vio al entrenar ni al elegirse.
      Se compara con la regla simple de repetir la última semana (persistencia).
    </Typography>

    <Typography variant="subtitle2" mt={2}>
      Casos ({tablero.modelo_casos}): error absoluto medio por entidad y semana
    </Typography>
    <Box sx={desliza}>
      <Table size="small" sx={{ minWidth: 460 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={cab}>Horizonte</TableCell>
            <TableCell sx={cab} align="right">
              Modelo
            </TableCell>
            <TableCell sx={cab} align="right">
              Persistencia
            </TableCell>
            <TableCell sx={cab} align="right">
              Mejora
            </TableCell>
            <TableCell sx={cab} align="right">
              Cobertura 80 %
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {tablero.desempeno_casos.map((d) => (
            <TableRow key={d.h}>
              <TableCell sx={celda}>{d.h} sem.</TableCell>
              <TableCell sx={{ ...celda, fontWeight: 700 }} align="right">
                {dec(d.MAE)}
              </TableCell>
              <TableCell sx={celda} align="right">
                {dec(d.MAE_pers)}
              </TableCell>
              <TableCell sx={celda} align="right">
                {dec(d.mejora)} %
              </TableCell>
              <TableCell sx={celda} align="right">
                {dec(d.cob80)} %
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>

    <Typography variant="subtitle2" mt={2}>
      Alertas
    </Typography>
    <Box sx={desliza}>
      <Table size="small" sx={{ minWidth: 460 }}>
        <TableHead>
          <TableRow>
            <TableCell sx={cab}>Alerta</TableCell>
            <TableCell sx={cab}>Modelo</TableCell>
            <TableCell sx={cab} align="right">
              Sensibilidad
            </TableCell>
            <TableCell sx={cab} align="right">
              Precisión
            </TableCell>
            <TableCell sx={cab} align="right">
              AUC-PR
            </TableCell>
            <TableCell sx={cab} align="right">
              Inicios detectados
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {tablero.desempeno_alerta.map((d) => (
            <TableRow key={d.tarea + d.modelo}>
              <TableCell sx={celda}>{nombreTarea[d.tarea]}</TableCell>
              <TableCell sx={{ ...celda, fontWeight: d.elegido ? 700 : 400 }}>
                {d.elegido ? d.modelo : "Persistencia"}
              </TableCell>
              <TableCell sx={celda} align="right">
                {pct(d.sensibilidad)}
              </TableCell>
              <TableCell sx={celda} align="right">
                {pct(d.precision)}
              </TableCell>
              <TableCell sx={celda} align="right">
                {dec(d.AUC_PR, 2)}
              </TableCell>
              <TableCell sx={celda} align="right">
                {pct(d.sens_inicios)} de {d.inicios}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
    <Typography
      variant="caption"
      color="text.secondary"
      fontWeight={400}
      component="p"
      mt={1}
    >
      “Inicios detectados”: semanas en que una entidad pasa de no estar en
      alerta a estarlo, que la persistencia por construcción nunca anticipa.
    </Typography>
  </Paper>
);

export default Desempeno;
