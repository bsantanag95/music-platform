import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { DuelCard } from "@/components/duels/DuelCard";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import { LiveMatchCard } from "@/components/live/LiveMatchCard";
import { PLAY_GRID, PlayDuelTile, PlayLeagueTile, PlayTournamentTile, tournamentDisplayTitle } from "@/components/play/PlayTiles";
import { TOURNAMENT_VIEW_HREF, TournamentsShell } from "@/components/play/TournamentsShell";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { resolveSession } from "@/services/auth/sessions";
import { getPlayHub } from "@/services/play/play";

// Portada de Torneos (openspec: split-play-hub-phase1, spec play-hub; antes «Jugar», en `/play`): lo que se vota ahora arriba —un torneo en
// vivo y el duelo del momento— y debajo un estante por tipo con su vista completa. Pública; crear pide sesión.

/** Cruces del torneo en vivo que se votan sin salir de la portada (en el teléfono, los dos primeros); el resto, en su página. */
const FEATURED_MATCHES = 4;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("pageTitle"), description: t("pageDescription") };
}

async function TournamentsPage() {
  const session = await resolveSession();
  const viewerId = session?.user.id ?? null;
  const [t, tBracket, format, hub] = await Promise.all([
    getTranslations("duels.play"),
    getTranslations("laminas.bracket"),
    getFormatter(),
    getPlayHub(viewerId),
  ]);
  const { live, duel } = hub;
  const titles = await Promise.all(hub.tournaments.map((tournament) => tournamentDisplayTitle(tournament)));
  const empty = !live && hub.tournaments.length === 0 && hub.leagues.length === 0 && hub.duels.length === 0;
  const round = live?.current?.round ?? 1;
  const matches = (live?.matches ?? []).filter((match) => match.round === round && match.state === "open").slice(0, FEATURED_MATCHES);

  return (
    <TournamentsShell view={null} signedIn={viewerId !== null}>
      {empty ? <p className="rounded-xl border border-dashed border-ink-border px-4 py-10 text-center font-body text-paper-muted">{t("empty")}</p> : null}

      {live || duel ? (
        <div className={`grid gap-8 ${live && duel ? "lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start" : ""}`} data-play-featured>
          {live?.current ? (
            <section aria-labelledby="play-live" className="flex flex-col gap-4 rounded-xl border border-amber/40 bg-ink-surface p-4 sm:p-5">
              <header className="flex flex-col gap-1">
                <p className="font-data text-xs text-amber">{t("liveNow")}</p>
                <h2 id="play-live" className="text-balance font-display text-2xl font-bold tracking-tight text-paper">
                  {live.title}
                </h2>
                <p className="font-data text-xs text-paper-muted">
                  {tBracket(`stages.${stageKey(live.size / 2 ** (round - 1))}`)} ·{" "}
                  {t("liveCloses", { date: format.dateTime(new Date(live.current.closesAt), { dateStyle: "medium", timeStyle: "short" }) })}
                </p>
              </header>
              <ul className="grid gap-3 sm:grid-cols-2">
                {matches.map((match, index) => (
                  <li key={match.duelId} className={index >= 2 ? "max-sm:hidden" : undefined}>
                    <LiveMatchCard match={match} authenticated={viewerId !== null} />
                  </li>
                ))}
              </ul>
              <Link href={`/live/${live.id}`} className="inline-flex items-center self-start font-display text-sm text-amber underline-offset-4 hover:underline [@media(pointer:coarse)]:min-h-11">
                {t("liveGo")} →
              </Link>
            </section>
          ) : null}
          {duel ? (
            <section
              aria-labelledby="play-duel"
              className={live ? "flex flex-col gap-3" : "grid gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center lg:gap-16"}
            >
              <h2 id="play-duel" className={`font-display font-bold tracking-tight text-paper ${live ? "text-2xl" : "text-balance text-3xl"}`}>
                {t("featuredTitle")}
              </h2>
              <DuelCard initial={duel} authenticated={viewerId !== null} compact />
            </section>
          ) : null}
        </div>
      ) : null}

      {hub.tournaments.length > 0 ? (
        <section aria-labelledby="play-tournaments" className="flex flex-col gap-5">
          <SectionHeading
            id="play-tournaments"
            title={t("tournamentsTitle")}
            description={t("views.brackets.description")}
            seeAll={{ href: TOURNAMENT_VIEW_HREF.brackets, label: t("seeAllItems.brackets") }}
          />
          <ul className={PLAY_GRID}>
            {hub.tournaments.map((tournament, index) => (
              <li key={tournament.id}>
                <PlayTournamentTile tournament={tournament} title={titles[index]!} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hub.duels.length > 0 ? (
        <section aria-labelledby="play-duels" className="flex flex-col gap-5">
          <SectionHeading
            id="play-duels"
            title={t("duelsTitle")}
            description={t("views.duels.description")}
            seeAll={{ href: TOURNAMENT_VIEW_HREF.duels, label: t("seeAllItems.duels") }}
          />
          <ul className={PLAY_GRID}>
            {hub.duels.map((entry) => (
              <li key={entry.id}>
                <PlayDuelTile duel={entry} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {hub.leagues.length > 0 ? (
        <section aria-labelledby="play-leagues" className="flex flex-col gap-5">
          <SectionHeading
            id="play-leagues"
            title={t("leaguesTitle")}
            description={t("views.leagues.description")}
            seeAll={{ href: TOURNAMENT_VIEW_HREF.leagues, label: t("seeAllItems.leagues") }}
          />
          <ul className={PLAY_GRID}>
            {hub.leagues.map((league) => (
              <li key={league.id}>
                <PlayLeagueTile league={league} t={t} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </TournamentsShell>
  );
}

export default withClientMessages("tournaments/page", TournamentsPage);
