// Etiqueta al pasar el cursor por una carátula de tier list (openspec: add-tier-list-titles, spec tier-laminas «Nombre al pasar el
// cursor»): título y una segunda línea, al instante, también con foco de teclado. El elemento que la contiene lleva `group/tile` y
// `relative`. Es decorativa (`aria-hidden`): el nombre ya está en la etiqueta accesible del enlace o del botón. Va con `hidden` y no con
// opacidad: una etiqueta invisible pero presente ensancharía la página en el borde derecho de la pantalla.

export const HOVER_LABEL_GROUP = "group/tile relative";

export function CoverHoverLabel({ title, detail }: { title: string; detail?: string | null }) {
  return (
    <span
      aria-hidden="true"
      data-hover-label=""
      className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-1.5 hidden w-max max-w-48 -translate-x-1/2 flex-col rounded border border-ink-border bg-ink px-2 py-1 text-left shadow-lg group-hover/tile:flex group-focus-visible/tile:flex"
    >
      <span className="line-clamp-2 font-body text-xs leading-snug text-paper">{title}</span>
      {detail ? <span className="truncate font-data text-[0.625rem] text-paper-muted">{detail}</span> : null}
    </span>
  );
}
