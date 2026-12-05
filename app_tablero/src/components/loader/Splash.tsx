import { StackOwnProps } from "@mui/material";
import CircularProgress from "@mui/material/CircularProgress";
import Stack from "@mui/material/Stack";

const Splash = (props: StackOwnProps) => {
  return (
    <Stack
      justifyContent="center"
      alignItems="center"
      height="100vh"
      {...props}
    >
      <CircularProgress />
    </Stack>
  );
};

export default Splash;
