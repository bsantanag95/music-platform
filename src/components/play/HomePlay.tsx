import { getTranslations } from "next-intl/server";
import { FollowedBracketTile, PlayDuelTile } from "@/components/play/PlayTiles";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { getHomePlay } from "@/services/play/play";

// «Para jugar» de Inicio con sesión (openspec: add-tournaments-phase3, spec home-play): duelos populares que todavía no votó y
// cuadros públicos recientes de quienes sigue, sin los de torneos que ya jugó. Sin nada que mostrar, no hay sección.

export async function HomePlay({ userId }: { userId: string }) {
  const play = await getHomePlay(userId);
  if (play.duels.length === 0 && play.brackets.length === 0) return null;
  const t = await getTranslations("duels.play");
  return (
    <section aria-labelledby="home-play" className="flex flex-col gap-6" data-home-play>
      <SectionHeading id="home-play" title={t("homeTitle")} description={t("homeDescription")} seeAll={{ href: "/tournaments", label: t("seeAll") }} />
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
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
