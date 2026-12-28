import { bracketRounds, roundCount } from "@/lib/brackets/seed";
import { localeHref } from "@/lib/catalog-links";
import { appDomain } from "@/lib/share/app-url";
import type { ShareFormat, ShareLocale } from "@/lib/share/kinds";
import { bracketScenes } from "@/lib/share/video/storyboard";
import { isValidUuid } from "@/lib/validation";
import { getLivePage, type LivePage } from "@/services/live/live";
import { shareAppName, shareTranslator } from "../i18n";
import type { ShareTarget } from "../types";
import { VERSUS_SHARE_FORMATS, versusCommunityCard, versusKicker, versusShareCard } from "./versus";
import { clipDescription, downloadName } from "./shared";

// Objetivo de un torneo en vivo (openspec: add-tournaments-phase6, spec live-tournament-page): el cuadro, solo con texto, con el marco
// del cuadro personal, y el video cuando ya tiene campeón. Se lee como anónimo: ningún reparto abierto llega a la imagen. Oculto no
// tiene objetivo: la ruta de la imagen sirve la genérica.

const FORMATS: ShareFormat[] = ["post", "story", "link"];
/** Rondas que entran en la imagen, desde la final, como en la Lámina del cuadro. */
const MAX_STAGE_NAMES = 16;

type StageKey = "final" | "semi" | "quarter" | "r16" | "r32" | "r64";
const STAGE_KEYS: Record<number, StageKey> = { 2: "final", 4: "semi", 8: "quarter", 16: "r16", 32: "r32", 64: "r64" };

/** Las rondas del cuadro con los ganadores de los cruces cerrados. */
function liveRounds(page: LivePage) {
  const picks = page.matches.flatMap((match) => {
    const winner = match.sides.find((side) => side.side === match.winnerSide);
    return winner ? [{ round: match.round, slot: match.slot, winner: winner.entry.id }] : [];
  });
  return bracketRounds(
    page.entries.map((entry) => entry.id),
    picks,
  );
}

/** «Canción por canción» en vivo (add-versus-live): sus dos lados, sin marcador hasta el cierre y sin video. */
function liveVersusTarget(page: LivePage, versus: NonNullable<LivePage["versus"]>, locale: ShareLocale): ShareTarget {
  const t = shareTranslator(locale);
  const { mode } = versus.sides;
  const card = versusCommunityCard(versus.sides, page.entries, versus.result, locale, t("share.image.kicker.live"));
  return {
    kind: "live",
    ref: page.id,
    locale,
    canonicalPath: localeHref(locale, `/live/${page.id}`),
    title: page.title,
    description: clipDescription(`${t("share.image.kicker.live")} · ${versusKicker(mode, locale)} · ${card.label}`),
    imageAlt: page.title,
    downloadName: downloadName("en-vivo", page.title),
    formats: VERSUS_SHARE_FORMATS,
    card: versusShareCard(mode, card, page.title, page.size / 2, locale),
  };
}

export async function loadLiveTarget(id: string, locale: ShareLocale): Promise<ShareTarget | null> {
  if (!isValidUuid(id)) return null;
  const page = await getLivePage(id, null);
  if (!page || page.entries.length !== page.size) return null;
  if (page.versus) return liveVersusTarget(page, page.versus, locale);

  const t = shareTranslator(locale);
  const stageLabel = (participants: number) => t(`share.image.bracket.stages.${STAGE_KEYS[participants]!}`);
  const nameOf = new Map(page.entries.map((entry) => [entry.id, entry.name]));
  const rounds = liveRounds(page);
  const stages = rounds
    .map((matches) => ({
      participants: matches.length * 2,
      names: matches.flatMap((match) => [match.a, match.b]).map((ref) => (ref ? (nameOf.get(ref) ?? null) : null)),
    }))
    .filter((stage) => stage.participants <= MAX_STAGE_NAMES && stage.names.some((name) => name !== null))
    .reverse()
    .map((stage) => ({ label: stageLabel(stage.participants), names: stage.names }));
  const champion = page.champion?.name ?? null;
  const championLabel = t("share.image.bracket.champion");
  const status = champion
    ? `${championLabel}: ${champion}`
    : page.current?.state === "open"
      ? t("share.image.live.open", { stage: stageLabel(2 ** (roundCount(page.size) - page.current.round + 1)) })
      : t("share.image.live.upcoming");
  const participants = t("share.image.bracket.participants", { count: page.size });
  const kicker = t("share.image.kicker.live");
  const scenes = bracketScenes(
    rounds,
    (ref) => nameOf.get(ref) ?? null,
    (stage) => stageLabel(Number(stage)),
  );
  return {
    kind: "live",
    ref: id,
    locale,
    canonicalPath: localeHref(locale, `/live/${id}`),
    title: page.title,
    description: clipDescription(`${status} · ${participants}`),
    imageAlt: page.title,
    downloadName: downloadName("en-vivo", page.title),
    formats: FORMATS,
    card: {
      kicker,
      title: page.title,
      subtitle: kicker,
      meta: [participants],
      media: { type: "typographic" },
      community: null,
      credits: [],
      bracket: { byline: kicker, champion, championLabel, inPlayLabel: status, stages },
    },
    ...(scenes
      ? { video: { kicker, title: page.title, byline: participants, championLabel, appName: shareAppName(locale), domain: appDomain(), ...scenes } }
      : {}),
  };
}
