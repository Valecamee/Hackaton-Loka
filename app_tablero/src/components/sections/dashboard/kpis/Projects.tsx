import Stack from "@mui/material/Stack";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import IconifyIcon from "components/base/IconifyIcon";

const Projects = () => {
  return (
    <Stack
      component={Paper}
      alignItems="center"
      spacing={2.25}
      height={100}
      p={2.5}
    >
      <Stack
        height={56}
        width={56}
        alignItems="center"
        justifyContent="center"
        bgcolor="grey.200"
        borderRadius="50%"
      >
        <IconifyIcon
          icon="ic:baseline-file-copy"
          fontSize="h3.fontSize"
          color="primary.main"
        />
      </Stack>
      <div>
        <Typography variant="body2" color="text.secondary" noWrap>
          Total Projects
        </Typography>
        <Typography mt={0.25} variant="h3">
          2935
        </Typography>
      </div>
    </Stack>
  );
};

export default Projects;
