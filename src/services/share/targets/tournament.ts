import { decodeBracketPicks } from "@/lib/brackets/share-code";
import { bracketChampion, bracketRounds, type BracketPick } from "@/lib/brackets/seed";
import { localeHref } from "@/lib/catalog-links";
import { participantKind } from "@/lib/musicians";
import type { ShareFormat, ShareLocale } from "@/lib/share/kinds";
import { isValidUuid } from "@/lib/validation";
import { getTournamentShare, type TournamentPage } from "@/services/tournaments/tournaments";
import { shareTranslator } from "../i18n";
import type { ShareTarget } from "../types";
import { clipDescription, downloadName } from "./shared";
import { versusTournamentTarget } from "./versus";
import { winnerStaysCard } from "./winner-stays";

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

/** `<id>` o `<id>.<código>`; `null` si no es ninguna de las dos. El código se valida contra el cuadro al cargarlo. */
export function parseTournamentRef(ref: string): { id: string; code: string | null } | null {
  const [id, code, ...rest] = ref.split(".");
  if (!id || rest.length > 0 || !isValidUuid(id)) return null;
  if (code === undefined) return { id, code: null };
  return code.length > 0 ? { id, code } : null;
}

/** Quién llegó a cada ronda de la eliminación con las elecciones de una persona, desde la final, como la Lámina del cuadro. */
export function pickedStages(page: TournamentPage, picks: readonly BracketPick[]): Array<{ participants: number; names: Array<string | null> }> {
  const nameOf = new Map(page.entries.map((entry) => [entry.id, entry.name]));
  return bracketRounds(
    page.entries.map((entry) => entry.id),
    picks,
    page.layout,
  )
    .filter((matches) => matches[0]!.round >= 1)
    .map((matches) => ({
      participants: matches.length * 2,
      names: matches.flatMap((match) => [match.a, match.b]).map((id) => (id ? (nameOf.get(id) ?? null) : null)),
    }))
    .filter((stage) => stage.participants <= MAX_STAGE_NAMES)
    .reverse();
}

export async function loadTournamentTarget(ref: string, locale: ShareLocale): Promise<ShareTarget | null> {
  const parsed = parseTournamentRef(ref);
  if (!parsed) return null;
  const { id, code } = parsed;
  const page = await getTournamentShare(id);
  if (!page) return null;

  if (page.versus) return versusTournamentTarget(page, page.versus, code, locale);

  const t = shareTranslator(locale);
  const title = page.title ?? t(`share.image.tournament.generatedTitle.${participantKind(page.entityType, page.instrument)}`, { count: page.entries.length });
  if (code !== null) return myBracketTarget(page, code, title, locale);
  const plays = t("share.image.tournament.plays", { count: page.plays });
  if (page.layout === "winner_stays") return winnerStaysTarget(page, title, plays, locale);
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

/**
 * «Mi cuadro» (openspec: add-anonymous-bracket-share-image): lo que eligió quien jugó el torneo, sin cuenta o con ella, con la referencia
 * `<id>.<código>`. No guarda nada ni dice quién jugó: como «Mi voto» en un duelo, es una frase sobre el torneo y cualquiera puede generar
 * la de cualquier combinación. Un código que no encaja con el cuadro, o sin campeón todavía, no tiene objetivo: sale la imagen genérica.
 */
function myBracketTarget(page: TournamentPage, code: string, title: string, locale: ShareLocale): ShareTarget | null {
  const ids = page.entries.map((entry) => entry.id);
  const picks = decodeBracketPicks(ids, code, page.layout);
  if (!picks) return null;
  const championId = bracketChampion(bracketRounds(ids, picks, page.layout));
  const champion = page.entries.find((entry) => entry.id === championId)?.name;
  if (!champion) return null;

  if (page.layout === "winner_stays") return myWinnerStaysTarget(page, code, picks, title, locale);

  const t = shareTranslator(locale);
  const kicker = t("share.image.tournament.myBracket");
  const championLabel = t("share.image.tournament.myChampion");
  const participants = t(page.instrument ? `share.image.bracket.musicians.${page.instrument}` : "share.image.bracket.participants", { count: page.entries.length });
  const count = page.layout === "groups" ? `${participants} · ${t("share.image.bracket.groupsFormat")}` : participants;
  const stages = pickedStages(page, picks).map((stage) => ({
    label: t(`share.image.bracket.stages.${STAGE_KEYS[stage.participants]!}`),
    names: stage.names,
  }));
  return {
    kind: "tournament",
    ref: `${page.id}.${code}`,
    locale,
    canonicalPath: localeHref(locale, `/tournaments/${page.id}`),
    title: `${championLabel}: ${champion}`,
    description: clipDescription(t("share.image.tournament.myDescription", { title, name: champion })),
    imageAlt: `${title} · ${championLabel}: ${champion}`,
    downloadName: downloadName(kicker, title),
    formats: FORMATS,
    card: {
      kicker,
      title,
      subtitle: kicker,
      meta: [count],
      media: { type: "typographic" },
      community: null,
      credits: [],
      bracket: {
        byline: kicker,
        champion,
        championLabel,
        inPlayLabel: t("share.image.bracket.inPlay"),
        stages,
      },
    },
  };
}

/** Un torneo de «El que gana sigue» (add-winner-stays-format, D7): con quién más termina la gente, solo con texto. */
function winnerStaysTarget(page: TournamentPage, title: string, plays: string, locale: ShareLocale): ShareTarget {
  const t = shareTranslator(locale);
  const top = page.winnerStays?.champions[0]?.side.name ?? null;
  const run = page.winnerStays?.runs[0];
  const kicker = t("share.image.kicker.winnerStays");
  const label = t(top ? "share.image.winnerStays.ends" : "share.image.winnerStays.inPlay");
  return {
    kind: "tournament",
    ref: page.id,
    locale,
    canonicalPath: localeHref(locale, `/tournaments/${page.id}`),
    title,
    description: clipDescription(`${kicker} · ${top ? `${label}: ${top}` : label} · ${plays}`),
    imageAlt: title,
    downloadName: downloadName("torneo", title),
    formats: FORMATS,
    card: {
      kicker,
      title,
      subtitle: plays,
      meta: [t("share.image.bracket.participants", { count: page.entries.length })],
      media: { type: "typographic" },
      community: null,
      credits: [],
      winnerStays: { byline: plays, label, name: top, side: null, lines: run ? [t("share.image.winnerStays.best", { name: run.side.name, count: run.run })] : [] },
    },
  };
}

/** «Mi partida»: lo que eligió quien la jugó, con su campeón. Como `myBracketTarget`, no guarda nada ni dice quién jugó. */
function myWinnerStaysTarget(page: TournamentPage, code: string, picks: readonly BracketPick[], title: string, locale: ShareLocale): ShareTarget | null {
  const t = shareTranslator(locale);
  const kicker = t("share.image.winnerStays.myGame");
  const { card, credits } = winnerStaysCard(
    page.entries.map((entry) => ({ id: entry.id, name: entry.name, face: entry })),
    picks,
    locale,
    kicker,
    { runs: false },
  );
  if (!card.name) return null;
  return {
    kind: "tournament",
    ref: `${page.id}.${code}`,
    locale,
    canonicalPath: localeHref(locale, `/tournaments/${page.id}`),
    title: `${card.label}: ${card.name}`,
    description: clipDescription(t("share.image.winnerStays.myDescription", { title, name: card.name })),
    imageAlt: `${title} · ${card.label}: ${card.name}`,
    downloadName: downloadName(kicker, title),
    formats: FORMATS,
    card: {
      kicker,
      title,
      subtitle: kicker,
      meta: [t("share.image.bracket.participants", { count: page.entries.length })],
      media: { type: "typographic" },
      community: null,
      credits,
      winnerStays: card,
    },
  };
}
