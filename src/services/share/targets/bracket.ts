import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { appUser, userList } from "@/db/schema";
import { bracketChampion, bracketRounds } from "@/lib/brackets/seed";
import { localeHref } from "@/lib/catalog-links";
import type { ShareFormat, ShareLocale } from "@/lib/share/kinds";
import { isValidUuid } from "@/lib/validation";
import { activeUserCondition } from "@/services/auth/account-status";
import { appDomain } from "@/lib/share/app-url";
import { bracketScenes } from "@/lib/share/video/storyboard";
import { getOwnedBracket, getUserBracket, type BracketDetail } from "@/services/laminas/brackets";
import { shareAppName, shareTranslator } from "../i18n";
import type { ShareTarget } from "../types";
import { clipDescription, downloadName, ifVisible } from "./shared";
import { versusGameCard, versusKicker, versusShareCard } from "./versus";
import { winnerStaysCard } from "./winner-stays";

// Objetivo de un cuadro (spec bracket-laminas, openspec: add-tournaments-phase1 tramo B). Como las demás Láminas: como anónimo solo si un
// anónimo puede verlo; con `owner`, la imagen privada de su dueño. Solo texto: ninguna carátula ni foto (T11), así un cuadro de 64 no
// choca con el tope de imágenes. En grupos (add-tournaments-phase4) la imagen muestra la eliminación: las tablas no se leerían.

const FORMATS: ShareFormat[] = ["post", "story", "link"];
/** Rondas que entran en la imagen, desde la final: con más participantes la línea dejaría de leerse. */
const MAX_STAGE_NAMES = 16;

type StageKey = "final" | "semi" | "quarter" | "r16" | "r32" | "r64";
const STAGE_KEYS: Record<number, StageKey> = { 2: "final", 4: "semi", 8: "quarter", 16: "r16", 32: "r32", 64: "r64" };

/** Quién llegó a cada ronda, desde la final hacia atrás, hasta `MAX_STAGE_NAMES` nombres por ronda. */
export function bracketStages(bracket: BracketDetail): Array<{ participants: number; names: Array<string | null> }> {
  const titleOf = new Map(bracket.items.map((item) => [item.id, item.target.title]));
  const rounds = bracketRounds(
    bracket.items.map((item) => item.id),
    bracket.picks,
    bracket.layout,
  );
  return rounds
    .filter((matches) => matches[0]!.round >= 1)
    .map((matches) => ({
      participants: matches.length * 2,
      names: matches.flatMap((match) => [match.a, match.b]).map((id) => (id ? (titleOf.get(id) ?? null) : null)),
    }))
    .filter((stage) => stage.participants <= MAX_STAGE_NAMES)
    .reverse();
}

export async function loadBracketTarget(id: string, locale: ShareLocale, options: { owner?: string } = {}): Promise<ShareTarget | null> {
  if (!isValidUuid(id)) return null;
  const [owner] = await db
    .select({ id: appUser.id, username: appUser.username, displayName: appUser.displayName, kind: userList.kind })
    .from(userList)
    .innerJoin(appUser, eq(appUser.id, userList.ownerId))
    .where(and(eq(userList.id, id), activeUserCondition()))
    .limit(1);
  if (owner?.kind !== "bracket") return null;
  if (options.owner && owner.id !== options.owner) return null;
  const bracket = options.owner ? await ifVisible(getOwnedBracket(id, options.owner)) : await ifVisible(getUserBracket(owner.username, id, null));
  if (!bracket) return null;

  if (bracket.layout === "winner_stays") return winnerStaysTarget(bracket, owner, locale);
  if (bracket.versus) return versusTarget(bracket, bracket.versus, owner, locale);

  const t = shareTranslator(locale);
  const handle = `@${owner.username}`;
  const name = owner.displayName?.trim();
  const byline = name ? `${name} · ${handle}` : handle;
  const rounds = bracketRounds(
    bracket.items.map((item) => item.id),
    bracket.picks,
    bracket.layout,
  );
  const titleOf = new Map(bracket.items.map((item) => [item.id, item.target.title]));
  const championId = bracketChampion(rounds);
  const champion = championId ? (titleOf.get(championId) ?? null) : null;
  const video = bracketScenes(
    rounds,
    (itemId) => titleOf.get(itemId) ?? null,
    (stage) => (stage === "groups" ? t("share.image.video.qualified") : t(`share.image.bracket.stages.${STAGE_KEYS[stage]!}`)),
  );
  const stages = bracketStages(bracket).map((stage) => ({ label: t(`share.image.bracket.stages.${STAGE_KEYS[stage.participants]!}`), names: stage.names }));
  const participants = t(bracket.instrument ? `share.image.bracket.musicians.${bracket.instrument}` : "share.image.bracket.participants", { count: bracket.items.length });
  const count = bracket.layout === "groups" ? `${participants} · ${t("share.image.bracket.groupsFormat")}` : participants;
  const title = t("share.image.titles.list", { title: bracket.title, author: handle });
  const status = champion ? `${t("share.image.bracket.champion")}: ${champion}` : t("share.image.bracket.inPlay");
  return {
    kind: "bracket",
    ref: id,
    locale,
    canonicalPath: localeHref(locale, `/users/${encodeURIComponent(owner.username)}/cards/${id}`),
    title,
    description: clipDescription(`${status} · ${count}`),
    imageAlt: title,
    downloadName: downloadName(owner.username, bracket.title),
    formats: FORMATS,
    card: {
      kicker: t("share.image.kicker.bracket"),
      title: bracket.title,
      subtitle: handle,
      meta: [count],
      media: { type: "typographic" },
      community: null,
      credits: [],
      bracket: {
        byline,
        champion,
        championLabel: t("share.image.bracket.champion"),
        inPlayLabel: t("share.image.bracket.inPlay"),
        stages,
      },
    },
    ...(video
      ? {
          video: {
            kicker: t("share.image.kicker.bracket"),
            title: bracket.title,
            byline,
            championLabel: t("share.image.bracket.champion"),
            appName: shareAppName(locale),
            domain: appDomain(),
            ...video,
          },
        }
      : {}),
  };
}

/** «El que gana sigue» (add-winner-stays-format, D11): el campeón con su foto o carátula y las rachas. Sin rondas que mostrar ni video. */
function winnerStaysTarget(bracket: BracketDetail, owner: { username: string; displayName: string | null }, locale: ShareLocale): ShareTarget {
  const t = shareTranslator(locale);
  const handle = `@${owner.username}`;
  const name = owner.displayName?.trim();
  const { card, credits } = winnerStaysCard(
    bracket.items.map((item) => ({ id: item.id, name: item.target.title, face: item.face })),
    bracket.picks,
    locale,
    name ? `${name} · ${handle}` : handle,
  );
  const title = t("share.image.titles.list", { title: bracket.title, author: handle });
  const kicker = t("share.image.kicker.winnerStays");
  return {
    kind: "bracket",
    ref: bracket.id,
    locale,
    canonicalPath: localeHref(locale, `/users/${encodeURIComponent(owner.username)}/cards/${bracket.id}`),
    title,
    description: clipDescription(`${kicker} · ${card.name ? `${card.label}: ${card.name}` : card.label}`),
    imageAlt: title,
    downloadName: downloadName(owner.username, bracket.title),
    formats: FORMATS,
    card: {
      kicker,
      title: bracket.title,
      subtitle: handle,
      meta: [t("share.image.bracket.participants", { count: bracket.items.length })],
      media: { type: "typographic" },
      community: null,
      credits,
      winnerStays: card,
    },
  };
}

/** «Canción por canción» (add-versus-albums): los dos discos y el marcador, sin rondas que mostrar ni video. */
function versusTarget(bracket: BracketDetail, versus: NonNullable<BracketDetail["versus"]>, owner: { username: string; displayName: string | null }, locale: ShareLocale): ShareTarget {
  const t = shareTranslator(locale);
  const handle = `@${owner.username}`;
  const name = owner.displayName?.trim();
  const songs = bracket.items.map((item) => ({ id: item.id, name: item.target.title }));
  const card = versusGameCard(versus, songs, bracket.picks, versus.tieSide, locale, name ? `${name} · ${handle}` : handle);
  const title = t("share.image.titles.list", { title: bracket.title, author: handle });
  return {
    kind: "bracket",
    ref: bracket.id,
    locale,
    canonicalPath: localeHref(locale, `/users/${encodeURIComponent(owner.username)}/cards/${bracket.id}`),
    title,
    description: clipDescription(`${versusKicker(versus.mode, locale)} · ${card.label} · ${card.a.score}–${card.b.score}`),
    imageAlt: title,
    downloadName: downloadName(owner.username, bracket.title),
    formats: FORMATS,
    card: versusShareCard(versus.mode, card, bracket.title, songs.length / 2, locale),
  };
}
