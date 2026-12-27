import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { SectionHeading } from "@/components/ui/SectionHeading";

interface SectionHeaderProps {
  heading: string;
  /** Una línea que dice qué reúne la sección (o con qué regla), bajo el título. */
  description?: string;
  /** Enlace "Ver todo" a la derecha. */
  seeAll?: { href: string; label: string };
  /** Controles extra a la derecha (las flechas de un riel desplazable). */
  actions?: ReactNode;
  /** `id` del título, para `aria-labelledby` de la sección. */
  headingId?: string;
  /**
   * `page`: el título de página de 30–40 px (`SectionHeading`), el de la portada de Explorar
   * (redesign-explore-phase1); `section`, el de las secciones de la página de género. Por defecto, el compacto de 20 px del resto de páginas.
   */
  size?: "default" | "page" | "section";
}

/** Encabezado común de las secciones de Explorar: título, descripción opcional y acciones. */
export function SectionHeader({ heading, description, seeAll, actions, headingId, size = "default" }: SectionHeaderProps) {
  if (size === "page") {
    return <SectionHeading id={headingId} title={heading} description={description} seeAll={seeAll} actions={actions} />;
  }
  if (size === "section") {
    return <SectionHeading id={headingId} size="md" title={heading} description={description} seeAll={seeAll} actions={actions} />;
  }
  return (
    // En mobile el enlace "Ver todo" baja a su propia línea: a la derecha apretaba la descripción en columnas de 4 líneas.
    <div className="flex w-full flex-col items-start gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 id={headingId} className="font-display text-xl text-paper">
          {heading}
        </h2>
        {description ? <p className="font-body text-sm text-paper-muted">{description}</p> : null}
      </div>
      {seeAll || actions ? (
        <div className="flex shrink-0 items-center gap-3">
          {seeAll ? (
            <Link
              href={seeAll.href}
              className="group inline-flex items-center gap-1 font-data text-sm text-paper-muted transition-colors hover:text-amber"
            >
              {seeAll.label}
              <span aria-hidden="true" className="transition-transform duration-150 group-hover:translate-x-0.5">
                →
              </span>
            </Link>
          ) : null}
          {actions}
        </div>
      ) : null}
    </div>
  );
}
