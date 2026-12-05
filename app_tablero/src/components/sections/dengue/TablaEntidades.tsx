import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import InputAdornment from "@mui/material/InputAdornment";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import LinearProgress, { linearProgressClasses } from "@mui/material/LinearProgress";
import { DataGrid, GridColDef, useGridApiRef } from "@mui/x-data-grid";
import IconifyIcon from "components/base/IconifyIcon";
import DataGridFooter from "components/common/DataGridFooter";
import { entidades, Entidad, SEMAFORO, num, pct, dec, OBSERVADO } from "data/tablero";

const Probabilidad = ({ p, activa }: { p: number; activa: boolean }) => (
  <Stack alignItems="center" spacing={1} height={1} width={1} pr={2}>
    <IconifyIcon
      icon={activa ? "ic:round-notifications-active" : "ic:round-notifications-none"}
      sx={{ color: activa ? "#dc3c3d" : "grey.700", flexShrink: 0 }}
      fontSize="body1.fontSize"
      aria-label={activa ? "Alerta activada" : "Sin alerta"}
    />
    <Typography variant="body2" fontWeight={700} minWidth={38}>
      {pct(p)}
    </Typography>
    <LinearProgress
      variant="determinate"
      value={p * 100}
      sx={{
        width: 1,
        height: 6,
        borderRadius: 10,
        bgcolor: "neutral.light",
        [`& .${linearProgressClasses.bar}`]: { borderRadius: 10, bgcolor: OBSERVADO },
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
        <Typography variant="caption" color="text.secondary" fontWeight={400} lineHeight={1.2}>
          {row.tipo === "departamento" ? "Departamento" : "Distrito"}
        </Typography>
      </Stack>
    ),
  },
  {
    field: "casos",
    headerName: "Casos últ. sem.",
    type: "number",
    flex: 1,
    minWidth: 110,
    valueFormatter: (v: number | null) => num(v),
  },
  {
    field: "suma4",
    headerName: "Esperados 4 sem.",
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
    field: "p1",
    headerName: "Alerta 1 sem.",
    flex: 1.5,
    minWidth: 180,
    renderCell: ({ row }) => <Probabilidad p={row.p1} activa={row.a1} />,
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
          <IconifyIcon icon={s.icono} sx={{ color: s.color }} fontSize="h6.fontSize" />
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

  const filas = entidades.filter((e) => filtro === "todas" || e.tipo === filtro);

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
            Ordena por cualquier columna; haz clic en una fila para ver su detalle.
          </Typography>
        </div>
        <Stack spacing={1.5} alignItems="center" flexWrap="wrap">
          <ToggleButtonGroup
            size="small"
            exclusive
            value={filtro}
            onChange={(_, v: Filtro | null) => v && setFiltro(v)}
          >
            <ToggleButton value="departamento" sx={{ textTransform: "none" }}>
              Departamentos
            </ToggleButton>
            <ToggleButton value="distrito" sx={{ textTransform: "none" }}>
              Distritos
            </ToggleButton>
            <ToggleButton value="todas" sx={{ textTransform: "none" }}>
              Todas
            </ToggleButton>
          </ToggleButtonGroup>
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
            "& .MuiDataGrid-row.Mui-selected": { bgcolor: "grey.200" },
            "& .MuiDataGrid-row:hover": { bgcolor: "grey.100" },
          }}
        />
      </Box>
    </Paper>
  );
};

export default TablaEntidades;
