import { useLayoutEffect, useRef, useState } from "react";
import Box from "@mui/material/Box";

interface Opcion<T extends string> {
  valor: T;
  texto: string;
}

interface SegmentadoProps<T extends string> {
  opciones: Opcion<T>[];
  valor: T;
  onChange: (v: T) => void;
  etiqueta: string; // nombre accesible del grupo
}

const boton = {
  all: "unset",
  boxSizing: "border-box",
  cursor: "pointer",
  px: 1.5,
  py: 0.75,
  borderRadius: 2.5,
  fontSize: "0.8125rem",
  fontWeight: 600,
  whiteSpace: "nowrap",
  textAlign: "center",
  flex: "1 0 auto",
  touchAction: "manipulation",
  userSelect: "none",
  transition: "transform 160ms var(--ease-out)",
  "&:active": { transform: "scale(0.97)" },
  "&:focus-visible": {
    outline: "2px solid",
    outlineColor: "primary.main",
    outlineOffset: 2,
  },
} as const;

// Control segmentado. La pastilla activa es una copia de los botones con otros colores,
// recortada con clip-path sobre la opción elegida: al cambiar, el recorte se desliza y el
// color del texto cambia exactamente en el borde, sin dos estados superpuestos.
const Segmentado = <T extends string>({
  opciones,
  valor,
  onChange,
  etiqueta,
}: SegmentadoProps<T>) => {
  const fila = useRef<HTMLDivElement>(null);
  const [recorte, setRecorte] = useState("inset(0 100% 0 0 round 10px)");
  const [listo, setListo] = useState(false);

  useLayoutEffect(() => {
    const medir = () => {
      const cont = fila.current;
      const activo = cont?.querySelector<HTMLElement>(
        `[data-valor="${valor}"]`,
      );
      if (!cont || !activo) return;
      const izq = activo.offsetLeft;
      const der = cont.offsetWidth - izq - activo.offsetWidth;
      const arr = activo.offsetTop;
      const aba = cont.offsetHeight - arr - activo.offsetHeight;
      setRecorte(`inset(${arr}px ${der}px ${aba}px ${izq}px round 10px)`);
    };
    medir();
    // Se vuelve a medir si cambia el contenedor o cualquier botón (por ejemplo, cuando
    // carga la fuente y los botones pasan a otra fila sin que el contenedor cambie).
    const ro = new ResizeObserver(medir);
    fila.current
      ?.querySelectorAll<HTMLElement>("[role='radio']")
      .forEach((b) => ro.observe(b));
    if (fila.current) ro.observe(fila.current);
    let vivo = true;
    document.fonts?.ready.then(() => vivo && medir());
    // Sin transición en la primera medida: la pastilla aparece ya en su sitio.
    const id = requestAnimationFrame(() => setListo(true));
    return () => {
      vivo = false;
      ro.disconnect();
      cancelAnimationFrame(id);
    };
  }, [valor]);

  const lista = (activa: boolean) =>
    opciones.map((o) => (
      <Box
        key={o.valor}
        component="button"
        type="button"
        data-valor={o.valor}
        role={activa ? undefined : "radio"}
        aria-checked={activa ? undefined : o.valor === valor}
        tabIndex={activa ? -1 : o.valor === valor ? 0 : -1}
        onClick={activa ? undefined : () => onChange(o.valor)}
        onKeyDown={
          activa
            ? undefined
            : (ev: React.KeyboardEvent) => {
                const i = opciones.findIndex((x) => x.valor === valor);
                const paso =
                  ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0;
                if (!paso) return;
                ev.preventDefault();
                const sig =
                  opciones[(i + paso + opciones.length) % opciones.length]
                    .valor;
                onChange(sig);
                fila.current
                  ?.querySelector<HTMLElement>(
                    `[role="radio"][data-valor="${sig}"]`,
                  )
                  ?.focus();
              }
        }
        sx={{
          ...boton,
          color: activa ? "common.white" : "text.secondary",
          "@media (hover: hover) and (pointer: fine)": activa
            ? {}
            : { "&:hover": { color: "text.primary" } },
        }}
      >
        {o.texto}
      </Box>
    ));

  return (
    <Box
      ref={fila}
      role="radiogroup"
      aria-label={etiqueta}
      position="relative"
      display="flex"
      flexWrap="wrap"
      gap={0.5}
      p={0.5}
      borderRadius={3}
      bgcolor="grey.200"
    >
      {lista(false)}
      <Box
        aria-hidden
        position="absolute"
        display="flex"
        flexWrap="wrap"
        gap={0.5}
        p={0.5}
        sx={{
          inset: 0,
          pointerEvents: "none",
          bgcolor: "text.primary",
          borderRadius: 3,
          clipPath: recorte,
          transition: listo ? "clip-path 220ms var(--ease-out)" : "none",
          "@media (prefers-reduced-motion: reduce)": { transition: "none" },
        }}
      >
        {lista(true)}
      </Box>
    </Box>
  );
};

export default Segmentado;
