import Grid from "@mui/material/Grid";
import Earnings from "./Earnings";
import Sales from "./Sales";
import Spend from "./Spend";
import Tasks from "./Tasks";
import Balance from "./balance";
import Projects from "./Projects";

const Analytics = () => {
  return (
    <Grid container spacing={2.5}>
      <Grid size={{ xs: 12, sm: 6, md: 4, xl: 2 }}>
        <Earnings />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4, xl: 2 }}>
        <Spend />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4, xl: 2 }}>
        <Sales />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4, xl: 2 }}>
        <Balance />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4, xl: 2 }}>
        <Tasks />
      </Grid>
      <Grid size={{ xs: 12, sm: 6, md: 4, xl: 2 }}>
        <Projects />
      </Grid>
    </Grid>
  );
};

export default Analytics;
