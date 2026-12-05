import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import InputAdornment from "@mui/material/InputAdornment";
import LinearProgress, {
  linearProgressClasses,
} from "@mui/material/LinearProgress";
import { DataGrid, GridColDef, useGridApiRef } from "@mui/x-data-grid";
import IconifyIcon from "components/base/IconifyIcon";
import Segmentado from "components/base/Segmentado";
import DataGridFooter from "components/common/DataGridFooter";
import {
  entidades,
  Entidad,
  SEMAFORO,
  CANAL,
  num,
  pct,
  dec,
  OBSERVADO,
} from "data/tablero";

// Una campana en cada fila era ruido. La alerta activa se marca con un punto rojo (forma, no
// solo color) y la cifra en negrita; la barra en gris cuando no hay alerta.
const Probabilidad = ({ p, activa }: { p: number; activa: boolean }) => (
  <Stack
    alignItems="center"
    spacing={1}
    height={1}
    width={1}
    pr={2}
    aria-label={`${pct(p)}, ${activa ? "alerta activada" : "sin alerta"}`}
  >
    <Box
      width={7}
      height={7}
      flexShrink={0}
      borderRadius="50%"
      bgcolor={activa ? "#dc3c3d" : "transparent"}
    />
    <Typography
      variant="body2"
      fontWeight={activa ? 700 : 500}
      color={activa ? "text.primary" : "text.secondary"}
      minWidth={38}
    >
      {pct(p)}
    </Typography>
    <LinearProgress
      variant="determinate"
      value={p * 100}
      sx={{
        width: 1,
        height: 4,
        borderRadius: 2,
        bgcolor: "grey.300",
        [`& .${linearProgressClasses.bar}`]: {
          borderRadius: 2,
          bgcolor: activa ? OBSERVADO : "grey.600",
        },
      }}
    />
  </Stack>
);

const columnas: GridColDef<Entidad>[] = [
  {
    field: "nombre",
    headerName: "Entidad",
    flex: 2,
    minWidth: 190,
    renderCell: ({ row }) => (
      <Stack direction="column" justifyContent="center" height={1} ml={1}>
        <Typography variant="body2" fontWeight={700} lineHeight={1.3}>
          {row.nombre}
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          fontWeight={400}
          lineHeight={1.2}
        >
          {row.tipo === "departamento" ? "Departamento" : "Distrito"}
        </Typography>
      </Stack>
    ),
  },
  {
    field: "casos",
    headerName: "Casos sem.",
    description: "Casos en la última semana publicada",
    type: "number",
    flex: 1,
    minWidth: 120,
    valueFormatter: (v: number | null) => num(v),
  },
  {
    field: "suma4",
    headerName: "Esperados",
    description: "Casos esperados en las próximas 4 semanas",
    type: "number",
    flex: 1,
    minWidth: 120,
    valueFormatter: (v: number | null) => num(v),
  },
  {
    field: "incid4",
    headerName: "Incid. /100k",
    type: "number",
    flex: 1,
    minWidth: 100,
    valueFormatter: (v: number | null) => dec(v),
  },
  {
    field: "sit",
    headerName: "Canal sem.",
    description:
      "Situación de la última semana frente al canal endémico (método del INS)",
    flex: 1.1,
    minWidth: 140,
    // Orden por gravedad, no alfabético.
    sortComparator: (a: string | null, b: string | null) => {
      const g = (z: string | null) =>
        z === "brote"
          ? 3
          : z === "alarma"
            ? 2
            : z === "esperado"
              ? 1
              : z
                ? 0
                : -1;
      return g(a) - g(b);
    },
    renderCell: ({ row }) => (
      <Stack direction="row" alignItems="center" spacing={0.75} height={1}>
        <Box
          width={10}
          height={10}
          flexShrink={0}
          borderRadius={0.5}
          bgcolor={row.sit ? CANAL[row.sit].color : "grey.400"}
        />
        <Typography variant="body2" fontWeight={500}>
          {row.sit ? CANAL[row.sit].corto : "—"}
        </Typography>
      </Stack>
    ),
  },
  {
    field: "p4",
    headerName: "Alerta 4 sem.",
    flex: 1.5,
    minWidth: 180,
    renderCell: ({ row }) => <Probabilidad p={row.p4} activa={row.a4} />,
  },
  {
    field: "semaforo",
    headerName: "Control Q(T)",
    flex: 1.2,
    minWidth: 150,
    sortComparator: (a: string, b: string) => a.localeCompare(b),
    renderCell: ({ row }) => {
      const s = SEMAFORO[row.semaforo];
      return (
        <Stack alignItems="center" spacing={0.75} height={1}>
          <IconifyIcon
            icon={s.icono}
            sx={{ color: s.color }}
            fontSize="h6.fontSize"
          />
          <Typography variant="body2" fontWeight={600}>
            {s.corto}
          </Typography>
        </Stack>
      );
    },
  },
];

type Filtro = "departamento" | "distrito" | "todas";

interface TablaProps {
  seleccion: string;
  onSeleccion: (id: string) => void;
}

const TablaEntidades = ({ seleccion, onSeleccion }: TablaProps) => {
  const apiRef = useGridApiRef();
  const [busqueda, setBusqueda] = useState("");
  const [filtro, setFiltro] = useState<Filtro>("departamento");

  useEffect(() => {
    apiRef.current?.setQuickFilterValues(busqueda.split(/\s+/).filter(Boolean));
  }, [busqueda, apiRef]);

  const filas = entidades.filter(
    (e) => filtro === "todas" || e.tipo === filtro,
  );

  return (
    <Paper sx={{ px: 0 }}>
      <Stack
        px={3.5}
        spacing={1.5}
        direction={{ xs: "column", md: "row" }}
        justifyContent="space-between"
        alignItems={{ xs: "flex-start", md: "center" }}
      >
        <div>
          <Typography variant="h5">Todas las entidades</Typography>
          <Typography variant="body2" color="text.secondary">
            Ordena por cualquier columna; haz clic en una fila para ver su
            detalle.
          </Typography>
        </div>
        <Stack spacing={1.5} alignItems="center" flexWrap="wrap">
          <Segmentado
            etiqueta="Qué entidades mostrar"
            valor={filtro}
            onChange={setFiltro}
            opciones={[
              { valor: "departamento", texto: "Departamentos" },
              { valor: "distrito", texto: "Distritos" },
              { valor: "todas", texto: "Todas" },
            ]}
          />
          <TextField
            variant="filled"
            size="small"
            placeholder="Buscar"
            value={busqueda}
            onChange={(ev) => setBusqueda(ev.target.value)}
            sx={{ width: 200 }}
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <IconifyIcon icon="eva:search-fill" />
                  </InputAdornment>
                ),
              },
            }}
          />
        </Stack>
      </Stack>

      <Box mt={1} height={640}>
        <DataGrid
          apiRef={apiRef}
          rows={filas}
          columns={columnas}
          rowHeight={52}
          columnHeaderHeight={48}
          disableColumnMenu
          disableColumnSelector
          rowSelectionModel={{ type: "include", ids: new Set([seleccion]) }}
          onRowClick={(p) => onSeleccion(String(p.id))}
          initialState={{
            pagination: { paginationModel: { pageSize: 10 } },
            sorting: { sortModel: [{ field: "p4", sort: "desc" }] },
          }}
          pageSizeOptions={[10]}
          slots={{ pagination: DataGridFooter }}
          sx={{
            "& .MuiDataGrid-row": { cursor: "pointer" },
            "& .MuiDataGrid-cell, & .MuiDataGrid-columnHeader": { px: 1.5 },
            "& .MuiDataGrid-row.Mui-selected, & .MuiDataGrid-row.Mui-selected:hover":
              {
                bgcolor: "grey.200",
                boxShadow: (t) => `inset 2px 0 0 ${t.palette.text.primary}`,
              },
            "& .MuiDataGrid-row:active": { bgcolor: "grey.300" },
            "@media (hover: hover) and (pointer: fine)": {
              "& .MuiDataGrid-row:hover": { bgcolor: "grey.100" },
            },
          }}
        />
      </Box>
    </Paper>
  );
};

export default TablaEntidades;
