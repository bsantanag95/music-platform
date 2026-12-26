import { useTranslations } from "next-intl";
import { SideThumb } from "@/components/play/SideThumb";
import { Link } from "@/i18n/navigation";
import type { TournamentPage } from "@/services/tournaments/tournaments";

// Lo que dicen las partidas de «El que gana sigue» (openspec: add-winner-stays-format, design D7): con quién terminan y las rachas más largas, sin
// decir de quién son. No hay cuadro de la comunidad: dependería sobre todo del orden. Debajo, quiénes participan, por nombre.

export function WinnerStaysCommunity({ page }: { page: Pick<TournamentPage, "winnerStays" | "minPlays" | "plays" | "entries" | "entityType"> }) {
  const t = useTranslations("laminas.winnerStays");
  const { winnerStays: result, entries, entityType } = page;
  const top = result?.champions[0]?.count ?? 0;
  return (
    <>
      <section className="flex flex-col gap-3" aria-labelledby="comunidad">
        <h2 id="comunidad" className="font-display text-xl text-paper">
          {t("community.ends")}
        </h2>
        {!result ? (
          <p className="font-body text-sm text-paper-muted">{t("community.missing", { count: Math.max(page.minPlays - page.plays, 0) })}</p>
        ) : result.champions.length === 0 ? (
          <p className="font-body text-sm text-paper-muted">{t("community.none")}</p>
        ) : (
          <ol className="flex flex-col gap-1.5">
            {result.champions.map(({ side, count }) => (
              <li key={side.id} className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-1 sm:grid-cols-[2.75rem_13rem_minmax(0,1fr)_5rem]">
                <SideThumb side={side} entityType={entityType} className="size-11 rounded max-sm:row-span-2" />
                <Link href={side.href} className="truncate font-display text-base font-medium text-paper hover:text-amber">
                  {side.name}
                </Link>
                <span aria-hidden="true" className="max-sm:col-span-2 max-sm:col-start-2 max-sm:row-start-2">
                  <span className={`block h-3 rounded-sm ${count === top ? "bg-amber" : "bg-paper-muted/50"}`} style={{ width: `${(count / top) * 100}%` }} />
                </span>
                <span className="text-right font-data text-xs text-paper-muted">{t("community.count", { count, total: result.finished })}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {result && result.runs.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="rachas">
          <h2 id="rachas" className="font-display text-xl text-paper">
            {t("community.runs")}
          </h2>
          <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {result.runs.map(({ side, run }) => (
              <li key={side.id} className="flex min-w-0 items-center gap-3 rounded bg-ink-surface pr-3">
                <SideThumb side={side} entityType={entityType} className="size-14 rounded-l" />
                <span className="flex min-w-0 flex-col">
                  <Link href={side.href} className="truncate font-display text-[15px] font-medium text-paper hover:text-amber">
                    {side.name}
                  </Link>
                  <span className="font-data text-xs text-paper-muted">{t("community.run", { count: run })}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="font-data text-xs text-paper-muted">{t("community.hint")}</p>
        </section>
      ) : null}

      <section className="flex flex-col gap-3" aria-labelledby="participantes">
        <h2 id="participantes" className="font-display text-xl text-paper">
          {t("entrants")}
        </h2>
        <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {[...entries]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((entry) => (
              <li key={entry.id} className="flex min-w-0 items-baseline gap-2 font-display text-sm text-paper">
                <Link href={entry.href} className="min-w-0 truncate hover:text-amber">
                  {entry.name}
                </Link>
                {entry.artistName ? <span className="truncate font-data text-xs text-paper-muted">{entry.artistName}</span> : null}
              </li>
            ))}
        </ul>
      </section>
    </>
  );
}
