import { Link } from "@/i18n/navigation";

// Filtro de un listado hecho de enlaces (openspec: split-play-hub-phase1): cada opción es una dirección que se comparte y se recarga.

export interface FilterLink {
  href: string;
  label: string;
  current: boolean;
}

export function FilterLinks({ label, options }: { label: string; options: FilterLink[] }) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((option) => (
        <Link
          key={option.label}
          href={option.href}
          scroll={false}
          aria-current={option.current ? "true" : undefined}
          className={`inline-flex min-h-9 items-center rounded-full border px-3.5 font-data text-xs transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber [@media(pointer:coarse)]:min-h-11 ${
            option.current ? "border-amber bg-amber/10 text-paper" : "border-ink-border text-paper-muted hover:border-paper-muted hover:text-paper"
          }`}
        >
          {option.label}
        </Link>
      ))}
    </nav>
  );
}
