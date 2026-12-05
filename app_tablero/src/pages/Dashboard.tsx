import { useState, type CSSProperties } from "react";
import Grid from "@mui/material/Grid";
import Kpis from "components/sections/dengue/Kpis";
import MapaAlertas from "components/sections/dengue/MapaAlertas";
import Detalle from "components/sections/dengue/Detalle";
import Ranking from "components/sections/dengue/Ranking";
import TablaEntidades from "components/sections/dengue/TablaEntidades";
import Desempeno from "components/sections/dengue/Desempeno";
import { entidades, departamentos, Metrica } from "data/tablero";

// Al abrir, se muestra el departamento con mayor probabilidad de alerta a 4 semanas.
const inicial = [...departamentos].sort((a, b) => b.p4 - a.p4)[0].id;

const entrada = (retraso: number) => ({
  className: "entra",
  style: { "--retraso": `${retraso}ms`, "--subida": "6px" } as CSSProperties,
});

const ancla = { scrollMarginTop: 16 };

const Dashboard = () => {
  const [seleccion, setSeleccion] = useState(inicial);
  const [metrica, setMetrica] = useState<Metrica>("p4");
  const entidad = entidades.find((e) => e.id === seleccion)!;

  return (
    <Grid container spacing={2.5}>
      {/* Entrada única por bloque, en orden de lectura; las pausas se acortan (50, 30 ms). */}
      <Grid size={{ xs: 12 }} {...entrada(0)}>
        <Kpis />
      </Grid>

      <Grid id="mapa" size={{ xs: 12, md: 7 }} sx={ancla} {...entrada(50)}>
        <MapaAlertas
          metrica={metrica}
          onMetrica={setMetrica}
          seleccion={seleccion}
          onSeleccion={setSeleccion}
        />
      </Grid>
      <Grid id="detalle" size={{ xs: 12, md: 5 }} sx={ancla} {...entrada(80)}>
        <Detalle entidad={entidad} onSeleccion={setSeleccion} />
      </Grid>

      <Grid id="tabla" size={{ xs: 12 }} sx={ancla}>
        <TablaEntidades seleccion={seleccion} onSeleccion={setSeleccion} />
      </Grid>

      <Grid id="ranking" size={{ xs: 12, md: 5 }} sx={ancla}>
        <Ranking seleccion={seleccion} onSeleccion={setSeleccion} />
      </Grid>
      <Grid id="desempeno" size={{ xs: 12, md: 7 }} sx={ancla}>
        <Desempeno />
      </Grid>
    </Grid>
  );
};

export default Dashboard;
