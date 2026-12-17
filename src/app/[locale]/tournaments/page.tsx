import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DuelBatch } from "@/components/play/DuelBatch";
import { FeaturedBracketPanel, FeaturedLivePanel } from "@/components/play/FeaturedSlot";
import { PLAY_GRID, PlayDuelTile, PlayLeagueTile, PlayTournamentTile, tournamentDisplayTitle } from "@/components/play/PlayTiles";
import { TOURNAMENT_VIEW_HREF, TournamentsShell, createOptions } from "@/components/play/TournamentsShell";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { resolveSession } from "@/services/auth/sessions";
import { getPlayHub } from "@/services/play/play";

// Portada de Torneos (openspec: split-play-hub-phase1 y redesign-tournaments-home-phase1, spec play-hub; antes «Jugar», en `/play`): arriba,
// una tanda de duelos para votar y un cuadro —o un torneo en vivo, mientras se vota—; debajo, un estante por tipo con lo que no se
// destacó, y los formatos que todavía no tienen nada. Pública; crear pide sesión.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("pageTitle"), description: t("pageDescription") };
}

async function TournamentsPage() {
  const session = await resolveSession();
  const viewerId = session?.user.id ?? null;
  const signedIn = viewerId !== null;
  const [t, hub] = await Promise.all([getTranslations("duels.play"), getPlayHub(viewerId)]);
  const titles = await Promise.all(hub.tournaments.map((tournament) => tournamentDisplayTitle(tournament)));
  const { live, bracket, batch } = hub;
  // Con todo votado o descartado, la tanda muestra su final; sin ningún duelo, no está.
  const anyDuel = batch.length > 0 || hub.duels.length > 0;
  const slot = live?.current ? (
    <FeaturedLivePanel live={{ ...live, current: live.current }} />
  ) : bracket ? (
    <FeaturedBracketPanel bracket={bracket} signedIn={signedIn} />
  ) : null;
  const anyLeague = hub.leagues.length > 0;
  const empty = !anyDuel && !slot && !hub.anyLive && !anyLeague && hub.tournaments.length === 0;
  const missing = empty ? "empty" : hub.anyLive ? (anyLeague ? null : "leagues") : anyLeague ? "live" : "both";

  return (
    <TournamentsShell view={null} signedIn={signedIn}>
      {anyDuel || slot ? (
        <div
          role="group"
          aria-label={t("featuredLabel")}
          data-play-featured
          className={`grid gap-10 ${anyDuel && slot ? "lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start" : ""}`}
        >
          {anyDuel ? <DuelBatch duels={batch} authenticated={signedIn} hasMore={hub.duels.length > 0} /> : null}
          {slot}
        </div>
      ) : null}

      {hub.tournaments.length > 0 ? (
        <section aria-labelledby="play-tournaments" className="flex flex-col gap-5">
          <SectionHeading
            size="md"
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
            size="md"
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
            size="md"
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

      {missing ? (
        <section aria-labelledby="play-formats" data-play-formats className="flex flex-col gap-4">
          <h2 id="play-formats" className="text-balance font-display text-2xl font-bold leading-tight tracking-tight text-paper">
            {t(`formats.${missing}`)}
          </h2>
          {empty ? <p className="font-body text-paper-muted">{t("empty")}</p> : null}
          <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
            {createOptions(t, signedIn).map((option) => (
              <li key={option.key} className="border-t border-ink-border py-3">
                <Link href={option.href} className="group flex flex-col gap-1">
                  <span className="font-display text-base font-semibold text-paper transition-colors group-hover:text-amber">
                    {option.title}
                    <span aria-hidden="true" className="text-amber"> +</span>
                  </span>
                  <span className="font-body text-sm text-paper-muted">{option.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </TournamentsShell>
  );
}

export default withClientMessages("tournaments/page", TournamentsPage);
