import { StackOwnProps } from "@mui/material";
import LinearProgress from "@mui/material/LinearProgress";
import Stack from "@mui/material/Stack";
import Box from "@mui/material/Box";

const PageLoader = (props: StackOwnProps) => {
  return (
    <Stack
      justifyContent="center"
      alignItems="center"
      height="100vh"
      {...props}
    >
      <Box width={1 / 2}>
        <LinearProgress />
      </Box>
    </Stack>
  );
};

export default PageLoader;
