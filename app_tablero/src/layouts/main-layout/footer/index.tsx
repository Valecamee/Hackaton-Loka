import Typography from "@mui/material/Typography";
import Link from "@mui/material/Link";

const Footer = () => {
  return (
    <Typography
      mt={0.5}
      px={1}
      py={3}
      color="text.secondary"
      variant="body2"
      sx={{ textAlign: { xs: "center", md: "right" } }}
      letterSpacing={0.5}
      fontWeight={500}
    >
      Hackathon Loka × WIE ICESI · Innovando contra el dengue · Plantilla{" "}
      <Link
        href="https://github.com/themewagon/horizon"
        target="_blank"
        rel="noreferrer"
        fontWeight={600}
      >
        Horizon (ThemeWagon, MIT)
      </Link>
    </Typography>
  );
};

export default Footer;
