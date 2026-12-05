import { rootPaths } from "./paths";

export interface SubMenuItem {
  subheader: string;
  pathName: string;
  path: string;
  icon?: string;
  active?: boolean;
  items?: SubMenuItem[];
}

export interface MenuItem {
  id: number | string;
  subheader: string;
  path?: string;
  icon?: string;
  avatar?: string;
  active?: boolean;
  items?: SubMenuItem[];
}

// Secciones del tablero (enlaces dentro de la misma página).
const sitemap: MenuItem[] = [
  {
    id: 1,
    subheader: "Resumen",
    path: rootPaths.root,
    icon: "ic:round-home",
    active: true,
  },
  { id: 2, subheader: "Mapa y detalle", path: "#mapa", icon: "ic:round-map" },
  {
    id: 3,
    subheader: "Todas las entidades",
    path: "#tabla",
    icon: "ic:round-table-rows",
  },
  {
    id: 4,
    subheader: "Mayor riesgo",
    path: "#ranking",
    icon: "ic:round-bar-chart",
  },
  {
    id: 5,
    subheader: "Desempeño del modelo",
    path: "#desempeno",
    icon: "ic:round-fact-check",
  },
];

export default sitemap;
