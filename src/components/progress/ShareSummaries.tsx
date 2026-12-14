import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { DiscographyEntry } from "@/services/laminas/discography";

// «Para compartir» en Progreso (openspec: split-play-hub-phase2, spec progress-hub): el año en discos y las discografías valoradas, que antes
// cerraban la página de Láminas. Va al pie de la pestaña Discografías y no depende de sus filtros.

const ITEM =
  "rounded border border-ink-border bg-ink-surface transition-colors hover:border-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";

interface ShareSummariesProps {
  username: string;
  years: number[];
  currentYear: number;
  discographies: DiscographyEntry[];
}

export async function ShareSummaries({ username, years, currentYear, discographies }: ShareSummariesProps) {
  if (years.length === 0 && discographies.length === 0) return null;
  const t = await getTranslations("laminas");
  const profile = `/users/${encodeURIComponent(username)}`;
  return (
    <section aria-labelledby="progress-share" className="mt-10 flex flex-col gap-6 border-t border-ink-border pt-8">
      <h2 id="progress-share" className="font-display text-xl text-paper">
        {t("shareSummaries")}
      </h2>
      {years.length > 0 ? (
        <div className="flex flex-col gap-3">
          <header className="flex flex-col gap-1">
            <h3 className="font-display text-base text-paper">{t("year.sectionTitle")}</h3>
            <p className="font-body text-sm text-paper-muted">{t("year.sectionDescription")}</p>
          </header>
          <ul className="flex flex-wrap gap-2">
            {years.map((year) => (
              <li key={year}>
                <Link href={`${profile}/year/${year}`} className={`flex min-h-11 items-center px-4 font-display text-sm text-paper ${ITEM}`}>
                  {year === currentYear ? t("year.inProgressShort", { year }) : year}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {discographies.length > 0 ? (
        <div className="flex flex-col gap-3">
          <header className="flex flex-col gap-1">
            <h3 className="font-display text-base text-paper">{t("discography.sectionTitle")}</h3>
            <p className="font-body text-sm text-paper-muted">{t("discography.sectionDescription")}</p>
          </header>
          <ul className="grid gap-3 sm:grid-cols-2">
            {discographies.map((entry) => (
              <li key={entry.artistId} className="min-w-0">
                <Link href={`${profile}/artist/${entry.artistId}`} className={`flex flex-col gap-0.5 p-3 ${ITEM}`}>
                  <span className="truncate font-display text-sm text-paper">{entry.artistName}</span>
                  <span className="font-data text-xs text-paper-muted">{t("discography.rated", { count: entry.discCount })}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
