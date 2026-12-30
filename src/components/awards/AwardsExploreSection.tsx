import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SectionHeader } from "@/components/discovery/SectionHeader";
import type { HallOfFameClass, LatestCeremony } from "@/services/awards/read";
import { awardsIndexHref, hallOfFameIndexHref } from "./award-links";
import { AwardList } from "./AwardList";
import { HallOfFameTileGrid } from "./HallOfFameTile";

/**
 * Última sección de la portada de Explorar (openspec: redesign-explore-cross-phase2, D7): los premios a la izquierda y los salones de la fama
 * a la derecha, cada parte con su "Ver todos". Con una sola parte, la sección lleva su nombre y ocupa todo el ancho; sin ninguna, no se
 * renderiza. `salon-de-la-fama` es la parte de los salones: a ella llegan los enlaces guardados cuando era una sección aparte.
 */
export function AwardsExploreSection({ ceremonies, halls }: { ceremonies: LatestCeremony[]; halls: HallOfFameClass[] }) {
  const t = useTranslations("awards");
  const hasAwards = ceremonies.length > 0;
  const hasHalls = halls.length > 0;
  if (!hasAwards && !hasHalls) return null;

  const awardsPart = { heading: t("exploreHeading"), description: t("exploreDescription"), seeAll: { href: awardsIndexHref(), label: t("exploreSeeAll") } };
  const hallsPart = {
    heading: t("hall.exploreHeading", { count: halls.length }),
    description: t("hall.exploreDifference"),
    seeAll: { href: hallOfFameIndexHref(), label: t("hall.exploreSeeAll") },
  };

  if (hasAwards && hasHalls) {
    return (
      <section id="premios" aria-labelledby="premios-heading" className="flex w-full flex-col gap-6">
        <SectionHeader heading={t("exploreBothHeading", { count: halls.length })} size="page" headingId="premios-heading" />
        <div className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-2 lg:gap-14">
          <Part {...awardsPart} headingId="premios-lista-heading">
            <AwardList ceremonies={ceremonies} />
          </Part>
          <Part {...hallsPart} id="salon-de-la-fama" headingId="salon-de-la-fama-heading">
            <div className="pt-4">
              <HallOfFameTileGrid halls={halls} compact stacked />
            </div>
          </Part>
        </div>
      </section>
    );
  }

  return (
    <section id="premios" aria-labelledby="premios-heading" className="flex w-full flex-col gap-5">
      <SectionHeader {...(hasAwards ? awardsPart : hallsPart)} size="page" headingId="premios-heading" />
      {hasAwards ? (
        <AwardList ceremonies={ceremonies} columns />
      ) : (
        <div id="salon-de-la-fama" className="scroll-mt-32">
          <HallOfFameTileGrid halls={halls} compact />
        </div>
      )}
    </section>
  );
}

/** Una parte de la sección, con el encabezado de las partes de Lanzamientos: título, "Ver todos" y un filete. */
function Part({
  id,
  headingId,
  heading,
  description,
  seeAll,
  children,
}: {
  id?: string;
  headingId: string;
  heading: string;
  description: string;
  seeAll: { href: string; label: string };
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={headingId} className="flex min-w-0 scroll-mt-32 flex-col">
      <div className="flex flex-col gap-1 border-b border-paper-muted/40 pb-2.5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 id={headingId} className="font-display text-lg text-paper">
            {heading}
          </h3>
          <Link href={seeAll.href} className="shrink-0 font-data text-xs text-paper-muted transition-colors hover:text-amber focus-visible:text-amber">
            {seeAll.label}
          </Link>
        </div>
        <p className="font-body text-sm text-paper-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}
