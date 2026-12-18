import { bracketRounds } from "@/lib/brackets/seed";
import { localeHref } from "@/lib/catalog-links";
import { participantKind } from "@/lib/musicians";
import type { ShareFormat, ShareLocale } from "@/lib/share/kinds";
import { isValidUuid } from "@/lib/validation";
import { getTournamentShare, type TournamentPage } from "@/services/tournaments/tournaments";
import { shareTranslator } from "../i18n";
import type { ShareTarget } from "../types";
import { clipDescription, downloadName } from "./shared";

// Objetivo de un torneo (openspec: add-tournaments-phase2, spec tournament-page): el cuadro de la comunidad, solo con texto, con el
// marco del cuadro. Sin página (ningún cuadro público y visible) no hay objetivo: la ruta de la imagen sirve la genérica.

const FORMATS: ShareFormat[] = ["post", "story", "link"];
/** Rondas que entran en la imagen, desde la final, como en la Lámina del cuadro. */
const MAX_STAGE_NAMES = 16;

type StageKey = "final" | "semi" | "quarter" | "r16" | "r32" | "r64";
const STAGE_KEYS: Record<number, StageKey> = { 2: "final", 4: "semi", 8: "quarter", 16: "r16", 32: "r32", 64: "r64" };

/**
 * Quién llegó a cada ronda del cuadro de la comunidad (o solo la primera, antes de las jugadas mínimas), desde la final. En grupos, la
 * eliminación de la comunidad; antes de las jugadas mínimas no se sabe quién pasa y no hay rondas.
 */
export function tournamentStages(page: TournamentPage): Array<{ participants: number; names: Array<string | null> }> {
  if (page.layout === "groups") {
    return (page.community?.rounds ?? [])
      .map((matches) => ({ participants: matches.length * 2, names: matches.flatMap((match) => [match.a.name, match.b.name]) }))
      .filter((stage) => stage.participants <= MAX_STAGE_NAMES)
      .reverse();
  }
  const ids = page.entries.map((entry) => entry.id);
  const nameOf = new Map(page.entries.map((entry) => [entry.id, entry.name]));
  const picks = (page.community?.rounds ?? []).flat().map((match) => ({ round: match.round, slot: match.slot, winner: match.winner.id }));
  return bracketRounds(ids, picks)
    .map((matches) => ({
      participants: matches.length * 2,
      names: matches.flatMap((match) => [match.a, match.b]).map((id) => (id ? (nameOf.get(id) ?? null) : null)),
    }))
    .filter((stage) => stage.participants <= MAX_STAGE_NAMES && stage.names.some((name) => name !== null))
    .reverse();
}

export async function loadTournamentTarget(id: string, locale: ShareLocale): Promise<ShareTarget | null> {
  if (!isValidUuid(id)) return null;
  const page = await getTournamentShare(id);
  if (!page) return null;

  const t = shareTranslator(locale);
  const title = page.title ?? t(`share.image.tournament.generatedTitle.${participantKind(page.entityType, page.instrument)}`, { count: page.entries.length });
  const plays = t("share.image.tournament.plays", { count: page.plays });
  const champion = page.community?.champion.name ?? null;
  const championLabel = t("share.image.tournament.champion");
  const stages = tournamentStages(page).map((stage) => ({
    label: t(`share.image.bracket.stages.${STAGE_KEYS[stage.participants]!}`),
    names: stage.names,
  }));
  const participants = t(page.instrument ? `share.image.bracket.musicians.${page.instrument}` : "share.image.bracket.participants", { count: page.entries.length });
  const status = champion ? `${championLabel}: ${champion}` : t("share.image.bracket.inPlay");
  return {
    kind: "tournament",
    ref: id,
    locale,
    canonicalPath: localeHref(locale, `/tournaments/${id}`),
    title,
    description: clipDescription(`${status} · ${plays}`),
    imageAlt: title,
    downloadName: downloadName("torneo", title),
    formats: FORMATS,
    card: {
      kicker: t("share.image.kicker.tournament"),
      title,
      subtitle: plays,
      meta: [
        page.layout === "groups"
          ? `${participants} · ${t("share.image.bracket.groupsFormat")}`
          : participants,
      ],
      media: { type: "typographic" },
      community: null,
      credits: [],
      bracket: {
        byline: plays,
        champion,
        championLabel,
        inPlayLabel: t("share.image.bracket.inPlay"),
        stages,
      },
    },
  };
}
