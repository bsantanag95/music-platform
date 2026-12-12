import { Link } from "@/i18n/navigation";

// Anterior / siguiente de un listado con `?page=`. Los textos llegan resueltos: lo usan listados de varias secciones.

interface PageNavProps {
  page: number;
  pages: number;
  hrefFor: (page: number) => string;
  labels: { previous: string; next: string; position: string };
}

const LINK = "inline-flex items-center text-amber underline underline-offset-4 [@media(pointer:coarse)]:min-h-11";

export function PageNav({ page, pages, hrefFor, labels }: PageNavProps) {
  if (pages <= 1) return null;
  return (
    <nav aria-label={labels.position} className="flex items-center justify-between gap-4 font-data text-xs">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} rel="prev" className={LINK}>
          {labels.previous}
        </Link>
      ) : (
        <span />
      )}
      <span className="text-paper-muted">{labels.position}</span>
      {page < pages ? (
        <Link href={hrefFor(page + 1)} rel="next" className={LINK}>
          {labels.next}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
