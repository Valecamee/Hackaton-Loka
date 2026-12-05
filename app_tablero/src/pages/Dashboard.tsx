import { useState } from "react";
import Grid from "@mui/material/Grid";
import Kpis from "components/sections/dengue/Kpis";
import MapaAlertas from "components/sections/dengue/MapaAlertas";
import Detalle, { SerieDetalle } from "components/sections/dengue/Detalle";
import Ranking from "components/sections/dengue/Ranking";
import TablaEntidades from "components/sections/dengue/TablaEntidades";
import Desempeno from "components/sections/dengue/Desempeno";
import { entidades, departamentos, Metrica } from "data/tablero";

// Al abrir, se muestra el departamento con mayor probabilidad de alerta a 4 semanas.
const inicial = [...departamentos].sort((a, b) => b.p4 - a.p4)[0].id;

const Dashboard = () => {
  const [seleccion, setSeleccion] = useState(inicial);
  const [metrica, setMetrica] = useState<Metrica>("p4");
  const entidad = entidades.find((e) => e.id === seleccion)!;

  return (
    <Grid container spacing={2.5}>
      <Grid size={{ xs: 12 }}>
        <Kpis />
      </Grid>
      <Grid id="mapa" size={{ xs: 12, md: 7 }} sx={{ scrollMarginTop: 16 }}>
        <MapaAlertas
          metrica={metrica}
          onMetrica={setMetrica}
          seleccion={seleccion}
          onSeleccion={setSeleccion}
        />
      </Grid>
      <Grid size={{ xs: 12, md: 5 }}>
        <Detalle entidad={entidad} onSeleccion={setSeleccion} />
      </Grid>
      <Grid size={{ xs: 12, md: 7 }}>
        <SerieDetalle entidad={entidad} />
      </Grid>
      <Grid id="ranking" size={{ xs: 12, md: 5 }} sx={{ scrollMarginTop: 16 }}>
        <Ranking seleccion={seleccion} onSeleccion={setSeleccion} />
      </Grid>
      <Grid id="tabla" size={{ xs: 12 }} sx={{ scrollMarginTop: 16 }}>
        <TablaEntidades seleccion={seleccion} onSeleccion={setSeleccion} />
      </Grid>
      <Grid id="desempeno" size={{ xs: 12 }} sx={{ scrollMarginTop: 16 }}>
        <Desempeno />
      </Grid>
    </Grid>
  );
};

export default Dashboard;
