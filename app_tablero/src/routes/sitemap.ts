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

// Una sola página: todo el tablero vive en el inicio.
const sitemap: MenuItem[] = [
  {
    id: 1,
    subheader: "Resumen",
    path: rootPaths.root,
    icon: "ic:round-home",
    active: true,
  },
];

export default sitemap;
