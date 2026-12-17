import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getFormatter, getLocale, getTranslations } from "next-intl/server";
import { LeagueSeasonButton } from "@/components/leagues/LeagueSeasonButton";
import { ListenLinksEditor } from "@/components/listen/ListenLinksEditor";
import { ShareAction } from "@/components/share/ShareAction";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { isValidUuid } from "@/lib/validation";
import { resolveSession } from "@/services/auth/sessions";
import { getLeaguePage, type LeagueDivisionView, type LeagueMatchView } from "@/services/leagues/leagues";
import { buildShareMetadata } from "@/services/share/metadata";

// Página de una liga (openspec: add-tournaments-phase5, spec league-page): la jornada en curso con sus duelos para votar, la tabla de
// cada división con sus zonas de ascenso y descenso, y el calendario con los resultados. Pública; votar se hace en cada duelo.

interface LeaguePageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ temporada?: string }>;
}

/** Parámetro de la temporada que se mira (por defecto, la última). */
const SEASON_PARAM = "temporada";

const loadSession = cache(() => resolveSession());

export async function generateMetadata({ params }: LeaguePageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidUuid(id)) return {};
  return buildShareMetadata("league", id, await getLocale(), { withTitle: true });
}

function parseSeason(value: string | undefined): number | undefined {
  if (!value || !/^\d{1,4}$/.test(value)) return undefined;
  return Number(value);
}

type LeagueT = Awaited<ReturnType<typeof getTranslations<"duels.leagues">>>;

async function LeaguePage({ params, searchParams }: LeaguePageProps) {
  const { id } = await params;
  if (!isValidUuid(id)) notFound();
  const season = parseSeason((await searchParams)[SEASON_PARAM]);
  const session = await loadSession();
  const viewerId = session?.user.id ?? null;
  const page = await getLeaguePage(id, viewerId, season);
  if (!page) notFound();

  const [t, tCommon, tPlay, format] = await Promise.all([
    getTranslations("duels.leagues"),
    getTranslations("common"),
    getTranslations("duels.play"),
    getFormatter(),
  ]);
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  const latest = page.seasons[0] === page.season.number;
  const finished = page.season.status === "finished";
  const totalMatchdays = Math.max(...page.divisions.map((d) => d.matchdays.length));
  const multi = page.divisions.length > 1;
  const divisionName = (level: number) => (multi ? t(`division.${level as 1 | 2 | 3 | 4}`) : t("table"));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col gap-8 px-4 py-8 sm:py-10">
      <Breadcrumbs
        items={[{ label: tCommon("home"), href: "/" }, { label: tPlay("pageTitle"), href: "/tournaments" }, { label: tPlay("tabs.leagues"), href: "/leagues" }, { label: page.title }]}
        action={<ShareAction kind="league" refId={page.id} />}
      />
      <header className="flex flex-col gap-2">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">
          {t(`kind.${page.entityType}`)} · {t(`cadence.${page.cadence}`)}
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">{page.title}</h1>
        <p className="font-data text-sm text-paper-muted">
          {t("season", { number: page.season.number })}
          {" · "}
          {finished
            ? t("seasonFinished")
            : page.currentMatchday
              ? t("matchdayOf", { number: page.currentMatchday.number, total: totalMatchdays, closes: when(page.currentMatchday.closesAt) })
              : t("seasonStarts", { date: when(page.season.startsAt) })}
        </p>
        {page.seasons.length > 1 ? (
          <nav aria-label={t("seasonsLabel")} className="flex flex-wrap gap-2 font-data text-xs">
            {page.seasons.map((number) => (
              <Link
                key={number}
                href={`/leagues/${page.id}?${SEASON_PARAM}=${number}`}
                aria-current={number === page.season.number ? "page" : undefined}
                className={`rounded border px-2.5 py-1 [@media(pointer:coarse)]:min-h-11 ${number === page.season.number ? "border-amber text-amber" : "border-ink-border text-paper-muted hover:border-amber"}`}
              >
                {t("season", { number })}
              </Link>
            ))}
          </nav>
        ) : null}
        {finished && latest && viewerId !== null && viewerId === page.ownerId ? <LeagueSeasonButton leagueId={page.id} next={page.season.number + 1} /> : null}
      </header>

      {viewerId !== null && viewerId === page.ownerId ? <ListenLinksEditor container="league" id={page.id} /> : null}

      {page.currentMatchday ? (
        <section aria-labelledby="league-matchday" className="flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 id="league-matchday" className="font-display text-2xl font-bold tracking-tight text-paper">
              {t("matchdayTitle", { number: page.currentMatchday.number })}
            </h2>
            <p className="font-body text-sm text-paper-muted">{t("matchdayHint", { closes: when(page.currentMatchday.closesAt) })}</p>
          </div>
          {page.divisions.map((division) => {
            const day = division.matchdays.find((m) => m.number === page.currentMatchday!.number);
            if (!day) return null;
            return (
              <div key={division.level} className="flex flex-col gap-2">
                {multi ? <h3 className="font-data text-xs uppercase tracking-wider text-paper-muted">{divisionName(division.level)}</h3> : null}
                <ul className="grid gap-3 sm:grid-cols-2" data-league-matchday>
                  {day.matches.map((match) => (
                    <li key={match.duelId}>
                      <MatchTile match={match} t={t} />
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </section>
      ) : null}

      <section aria-labelledby="league-tables" className="flex flex-col gap-5">
        <div className="flex flex-col gap-1">
          <h2 id="league-tables" className="font-display text-2xl font-bold tracking-tight text-paper">{t("tablesTitle")}</h2>
          <p className="font-body text-sm text-paper-muted">{t("pointsRule")}</p>
        </div>
        {page.divisions.map((division) => (
          <DivisionTable key={division.level} division={division} caption={divisionName(division.level)} t={t} />
        ))}
        {multi ? <p className="font-data text-xs text-paper-muted">{t("zonesHint", { count: page.promotionSpots })}</p> : null}
      </section>

      <section aria-labelledby="league-calendar" className="flex flex-col gap-4">
        <h2 id="league-calendar" className="font-display text-2xl font-bold tracking-tight text-paper">{t("calendarTitle")}</h2>
        {page.divisions.map((division) => (
          <div key={division.level} className="flex flex-col gap-2">
            {multi ? <h3 className="font-data text-xs uppercase tracking-wider text-paper-muted">{divisionName(division.level)}</h3> : null}
            {division.matchdays.map((day) => (
              <details key={day.number} className="rounded border border-ink-border bg-ink-surface" open={day.number === page.currentMatchday?.number}>
                <summary className="cursor-pointer px-4 py-2 font-display text-sm text-paper [@media(pointer:coarse)]:min-h-11">
                  {t("matchdayTitle", { number: day.number })}
                  <span className="font-data text-xs text-paper-muted"> · {when(day.opensAt)} – {when(day.closesAt)}</span>
                </summary>
                <ul className="flex flex-col divide-y divide-ink-border border-t border-ink-border">
                  {day.matches.map((match) => (
                    <li key={match.duelId} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 font-body text-sm">
                      <Link href={`/duels/${match.duelId}`} className="min-w-0 text-paper hover:text-amber">
                        {match.a.name} <span className="text-paper-muted">vs</span> {match.b.name}
                      </Link>
                      <span className="font-data text-xs text-paper-muted">
                        {match.closed && match.points && match.percent
                          ? t("result", { a: match.points.a, b: match.points.b, pa: match.percent.a, pb: match.percent.b })
                          : t("votes", { count: match.totalVotes })}
                      </span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        ))}
      </section>
    </main>
  );
}

function MatchTile({ match, t }: { match: LeagueMatchView; t: LeagueT }) {
  return (
    <Link
      href={`/duels/${match.duelId}`}
      data-league-match
      className="flex h-full flex-col gap-2 rounded-xl border border-ink-border bg-ink-surface p-4 transition-colors hover:border-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber"
    >
      <span className="flex flex-col gap-1.5">
        {[match.a, match.b].map((side, index) => (
          <span key={side.id} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ backgroundColor: side.color }} />
            <span className="min-w-0 truncate font-display text-base font-semibold text-paper">{side.name}</span>
            {index === 0 ? <span className="sr-only"> vs </span> : null}
          </span>
        ))}
      </span>
      <span className="mt-auto flex items-center justify-between gap-2 font-data text-xs text-paper-muted">
        <span>{t("votes", { count: match.totalVotes })}</span>
        <span className={match.viewerSide ? "" : "text-amber"}>{match.viewerSide ? t("voted") : t("vote")}</span>
      </span>
    </Link>
  );
}

function DivisionTable({ division, caption, t }: { division: LeagueDivisionView; caption: string; t: LeagueT }) {
  const cell = "px-2 py-2 text-right font-data tabular-nums";
  return (
    <div className="overflow-x-auto rounded border border-ink-border">
      <table className="w-full min-w-[32rem] border-collapse text-sm" data-league-table={division.level}>
        <caption className="px-3 py-2 text-left font-display text-base font-semibold text-paper">{caption}</caption>
        <thead className="border-y border-ink-border font-data text-xs text-paper-muted">
          <tr>
            <th scope="col" className="w-10 px-2 py-2 text-right">#</th>
            <th scope="col" className="px-2 py-2 text-left">{t("columns.entry")}</th>
            <th scope="col" className={cell}><abbr title={t("columns.playedLong")}>{t("columns.played")}</abbr></th>
            <th scope="col" className={cell}><abbr title={t("columns.wonLong")}>{t("columns.won")}</abbr></th>
            <th scope="col" className={cell}><abbr title={t("columns.drawnLong")}>{t("columns.drawn")}</abbr></th>
            <th scope="col" className={cell}><abbr title={t("columns.lostLong")}>{t("columns.lost")}</abbr></th>
            <th scope="col" className={cell}><abbr title={t("columns.diffLong")}>{t("columns.diff")}</abbr></th>
            <th scope="col" className={cell}><abbr title={t("columns.pointsLong")}>{t("columns.points")}</abbr></th>
          </tr>
        </thead>
        <tbody>
          {division.table.map((row) => (
            <tr
              key={row.entry.id}
              data-zone={row.zone ?? undefined}
              className={`border-b border-ink-border last:border-b-0 ${row.zone === "promotion" ? "border-l-4 border-l-amber" : row.zone === "relegation" ? "border-l-4 border-l-danger" : "border-l-4 border-l-transparent"}`}
            >
              <td className="px-2 py-2 text-right font-data tabular-nums text-paper-muted">{row.rank}</td>
              <th scope="row" className="px-2 py-2 text-left font-normal">
                <Link href={row.entry.href} className="font-display text-paper hover:text-amber">{row.entry.name}</Link>
                {row.entry.artistName ? <span className="block font-data text-xs text-paper-muted">{row.entry.artistName}</span> : null}
                {row.zone ? <span className="sr-only"> · {t(`zone.${row.zone}`)}</span> : null}
              </th>
              <td className={cell}>{row.played}</td>
              <td className={cell}>{row.won}</td>
              <td className={cell}>{row.drawn}</td>
              <td className={cell}>{row.lost}</td>
              <td className={cell}>{row.diff > 0 ? `+${row.diff}` : row.diff}</td>
              <td className={`${cell} font-semibold text-paper`}>{row.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default withClientMessages("leagues/[id]/page", LeaguePage);
