import { useTranslations } from "next-intl";
import { VersusRow, VersusScore } from "@/components/laminas/VersusRows";
import { crossingWinner, versusAgreement } from "@/lib/brackets/versus";
import type { LivePage } from "@/services/live/live";
import { crossingPair, SuspiciousNote } from "./live-versus-parts";

// «Canción por canción» en vivo ya cerrado (openspec: add-versus-live): el marcador, quién ganó y el reparto de cada cruce.

export function LiveVersusResult({ page, versus }: { page: LivePage; versus: NonNullable<LivePage["versus"]> }) {
  const t = useTranslations("duels.live.versus");
  const tLive = useTranslations("duels.live");
  const tVersus = useTranslations("laminas.versus");
  const { sides, result } = versus;
  // Terminó y todavía no se cerró: pasa solo si el cierre falló; el próximo refresco lo trae.
  if (!result) return null;
  const own = page.matches.map((match) => (match.viewerSide === null ? null : match.sides[0].side === match.viewerSide ? ("a" as const) : ("b" as const)));
  const agreement = versusAgreement(own, result.crossings);
  return (
    <section aria-label={tVersus("result.label", { title: page.title })} data-live-status="finished" data-live-versus className="flex flex-col gap-5">
      <VersusScore sides={sides} score={result.score}>
        {result.winner ? t("winner", { name: sides[result.winner].name }) : t("draw")}
        {result.basis === "votes" ? <span className="block text-[15px] font-normal text-paper-muted">{tVersus("community.byVotes", result.votes)}</span> : null}
      </VersusScore>
      {agreement.voted > 0 ? <p className="font-body text-base text-paper-muted">{tVersus("agreement", agreement)}</p> : null}
      <h2 className="font-display text-xl font-semibold text-paper">{tVersus("crossings")}</h2>
      <ol className="flex flex-col gap-1" aria-label={tVersus("rows")}>
        {page.matches.map((match) => {
          const votes = result.crossings[match.slot]!;
          return (
            <VersusRow
              key={match.duelId}
              sides={sides}
              slot={match.slot}
              pair={crossingPair(match)}
              choice={crossingWinner(votes)}
              vote={votes}
              discuss={{ href: `/duels/${match.duelId}`, label: tLive("discussLabel", { a: match.sides[0].entry.name, b: match.sides[1].entry.name }) }}
            >
              <SuspiciousNote match={match} />
            </VersusRow>
          );
        })}
      </ol>
    </section>
  );
}
