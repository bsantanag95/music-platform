import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { LatestCeremony } from "@/services/awards/read";
import { ceremonyHref } from "./award-links";
import { headlineText, Trophy } from "./AwardTile";

/**
 * Premios de la última sección de `/explore` (openspec: redesign-explore-cross-phase2): una fila por premio, de la ceremonia más reciente a la
 * más antigua, con su nombre, el año y el ganador destacado **como texto**. Sin carátulas: un mismo disco puede ganar varias ceremonias y
 * repetiría la misma imagen. `columns` reparte las filas en dos columnas cuando la parte ocupa sola la sección. El hub `/awards` sigue con
 * `AwardTileGrid`.
 */
export function AwardList({ ceremonies, columns = false }: { ceremonies: LatestCeremony[]; columns?: boolean }) {
  const t = useTranslations("awards");
  const locale = useLocale();
  return (
    <ul className={`grid w-full grid-cols-[minmax(0,1fr)] ${columns ? "md:grid-cols-2 md:gap-x-10" : ""}`}>
      {ceremonies.map((ceremony) => {
        const awardName = t.has(`names.${ceremony.awardSlug}`) ? t(`names.${ceremony.awardSlug}`) : ceremony.awardSlug;
        const headline = ceremony.headline;
        const { title, credit } = headlineText(ceremony);
        return (
          <li key={ceremony.awardSlug} className="border-b border-ink-border">
            <Link
              href={ceremonyHref(ceremony.awardSlug, ceremony.year)}
              className="group grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-4 py-3 transition-colors hover:bg-ink-surface/60 focus-visible:bg-ink-surface/60"
            >
              <span className="flex min-w-0 flex-col">
                <span className="line-clamp-2 font-body text-sm leading-snug text-paper-muted">{awardName}</span>
                <span className="font-display text-2xl font-bold tracking-[-0.02em] text-paper tabular-nums transition-colors group-hover:text-amber">
                  {ceremony.year}
                </span>
              </span>
              {headline ? (
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex items-start gap-1 font-data text-xs leading-tight text-amber">
                    <span className="mt-px">
                      <Trophy />
                    </span>
                    <span className="line-clamp-2">{locale === "en" ? headline.category.en : headline.category.es}</span>
                  </span>
                  {title ? <span className="line-clamp-2 font-display text-base leading-snug text-paper">{title}</span> : null}
                  {credit ? <span className="truncate font-body text-sm text-paper-muted">{credit}</span> : null}
                </span>
              ) : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
