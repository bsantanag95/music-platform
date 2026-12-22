import { getFormatter, getTranslations } from "next-intl/server";
import { FollowedBracketTile, OfficialTournamentTile, PlayDuelTile, PlayLiveTile, tournamentDisplayTitle } from "@/components/play/PlayTiles";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { getHomePlay } from "@/services/play/play";

// «Para jugar» de Inicio con sesión (openspec: add-tournaments-phase3 y split-play-hub-phase3, spec home-play): el torneo oficial recién publicado, el torneo en vivo que se
// vota ahora, duelos populares que todavía no votó y cuadros públicos recientes de quienes sigue, sin los de torneos que ya jugó. Sin nada que mostrar, no hay sección.

export async function HomePlay({ userId }: { userId: string }) {
  const play = await getHomePlay(userId);
  if (!play.official && !play.live && play.duels.length === 0 && play.brackets.length === 0) return null;
  const [t, tBracket, format] = await Promise.all([getTranslations("duels.play"), getTranslations("laminas.bracket"), getFormatter()]);
  const officialTitle = play.official ? await tournamentDisplayTitle(play.official) : null;
  return (
    <section aria-labelledby="home-play" className="flex flex-col gap-6" data-home-play>
      <SectionHeading id="home-play" title={t("homeTitle")} description={t("homeDescription")} seeAll={{ href: "/tournaments", label: t("seeAll") }} />
      {play.official && officialTitle ? <OfficialTournamentTile tournament={play.official} title={officialTitle} t={t} /> : null}
      {play.live ? (
        <div className="flex flex-col gap-3">
          <h3 className="font-display text-lg font-semibold text-paper">{t("homeLive")}</h3>
          <PlayLiveTile
            live={play.live}
            t={t}
            stage={(key) => tBracket(`stages.${key}`)}
            when={(iso) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" })}
          />
        </div>
      ) : null}
      <div className="grid gap-6 empty:hidden lg:grid-cols-2 lg:items-start">
        {play.duels.length > 0 ? (
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-lg font-semibold text-paper">{t("homeDuels")}</h3>
            <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {play.duels.map((duel) => (
                <li key={duel.id}>
                  <PlayDuelTile duel={duel} t={t} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {play.brackets.length > 0 ? (
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-lg font-semibold text-paper">{t("homeBrackets")}</h3>
            <ul className="grid gap-3 sm:grid-cols-2">
              {play.brackets.map((bracket) => (
                <li key={bracket.id}>
                  <FollowedBracketTile bracket={bracket} t={t} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
