import { Link } from "@/i18n/navigation";

// Filtro de un listado hecho de enlaces (openspec: split-play-hub-phase1): cada opción es una dirección que se comparte y se recarga.

export interface FilterLink {
  href: string;
  label: string;
  current: boolean;
}

interface FilterLinksProps {
  label: string;
  options: FilterLink[];
  /** En el teléfono, una sola fila que se desplaza; para muchas opciones. */
  scrollable?: boolean;
  /** Muestra el rótulo junto a la fila, para distinguir dos filas seguidas (género y escena). */
  showLabel?: boolean;
}

export function FilterLinks({ label, options, scrollable = false, showLabel = false }: FilterLinksProps) {
  const links = (
    <nav aria-label={label} className={`flex flex-wrap gap-1.5 ${
        scrollable ? "max-sm:-mx-4 max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:px-4 max-sm:py-0.5 max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden" : ""
      }`}>
      {options.map((option) => (
        <Link
          key={option.label}
          href={option.href}
          scroll={false}
          aria-current={option.current ? "true" : undefined}
          className={`inline-flex min-h-9 shrink-0 items-center rounded-full border px-3.5 font-data text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber [@media(pointer:coarse)]:min-h-11 ${
            option.current ? "border-amber bg-amber/10 text-paper" : "border-ink-border text-paper-muted hover:border-paper-muted hover:text-paper"
          }`}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
  if (!showLabel) return links;
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:gap-3">
      <span aria-hidden="true" className="shrink-0 font-data text-xs text-paper-muted sm:w-14 sm:leading-9">
        {label}
      </span>
      <div className="min-w-0 sm:flex-1">{links}</div>
    </div>
  );
}
