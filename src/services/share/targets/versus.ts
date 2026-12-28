import { localeHref } from "@/lib/catalog-links";
import { decodeVersus, versusLanes, versusState, type VersusCommunity, type VersusMode, type VersusSide, type VersusVotes } from "@/lib/brackets/versus";
import type { BracketPick } from "@/lib/brackets/seed";
import type { ShareFormat, ShareLocale } from "@/lib/share/kinds";
import type { TournamentPage } from "@/services/tournaments/tournaments";
import type { VersusSides } from "@/services/tournaments/versus";
import { shareTranslator } from "../i18n";
import type { ShareTarget, ShareVersusCard } from "../types";
import { clipDescription, downloadName } from "./shared";

// Lo que dice la imagen de «Canción por canción» (openspec: add-versus-albums, spec versus-duels): los dos discos, el marcador y hasta tres
// canciones con las que ganó el que ganó. Solo texto y color, sin carátulas ni video. Vale para la partida guardada, la jugada sin cuenta y
// el resultado de la comunidad.

export const VERSUS_SHARE_FORMATS: ShareFormat[] = ["post", "story", "link"];
const SONGS_SHOWN = 3;

function cardOf(sides: VersusSides, over: Pick<ShareVersusCard, "byline" | "label" | "winner" | "songs"> & { score: Record<VersusSide, number> | null }): ShareVersusCard {
  const { score, ...rest } = over;
  const side = (key: VersusSide) => ({ name: sides[key].name, artist: sides[key].artistName, score: score?.[key] ?? null, color: sides[key].color, ink: sides[key].ink });
  return { ...rest, a: side("a"), b: side("b") };
}

/** Una partida: su marcador y las primeras canciones (o discos) que le dieron el triunfo al lado que ganó. */
export function versusGameCard(
  sides: VersusSides,
  songs: readonly { id: string; name: string }[],
  picks: readonly (BracketPick & { automatic?: boolean })[],
  tieSide: VersusSide | null,
  locale: ShareLocale,
  byline: string,
): ShareVersusCard {
  const t = shareTranslator(locale);
  const state = versusState(songs.map((song) => song.id), picks, tieSide);
  const { winner } = state;
  const lane = winner ? versusLanes(songs)[winner] : [];
  const label = !winner ? t("share.image.versus.inPlay") : state.tied ? t("share.image.versus.tie", { name: sides[winner].name }) : t("share.image.versus.wins", { name: sides[winner].name });
  return cardOf(sides, {
    byline,
    label,
    winner,
    songs: state.choices.flatMap((choice, slot) => (choice === winner && lane[slot] ? [lane[slot].name] : [])).slice(0, SONGS_SHOWN),
    score: state.score,
  });
}

/** Lo que dice la comunidad, con las canciones que ganaron por más diferencia. Antes de tener resultado, solo los dos lados. */
export function versusCommunityCard(
  sides: VersusSides,
  entries: readonly { id: string; name: string }[],
  community: (VersusCommunity & { crossings: VersusVotes[] }) | null,
  locale: ShareLocale,
  byline: string,
): ShareVersusCard {
  const t = shareTranslator(locale);
  const winner = community?.winner ?? null;
  const lane = winner ? versusLanes(entries)[winner] : [];
  const lead = (slot: number) => {
    const votes = community!.crossings[slot]!;
    return (winner === "a" ? votes.a - votes.b : votes.b - votes.a) / Math.max(votes.a + votes.b, 1);
  };
  return cardOf(sides, {
    byline,
    label: !community ? t("share.image.versus.open", { mode: sides.mode }) : winner ? t("share.image.versus.community", { name: sides[winner].name }) : t("share.image.versus.communityTie"),
    winner,
    songs: lane
      .map((song, slot) => ({ name: song.name, lead: lead(slot) }))
      .filter((song) => song.lead > 0)
      .sort((x, y) => y.lead - x.lead)
      .slice(0, SONGS_SHOWN)
      .map((song) => song.name),
    score: community?.score ?? null,
  });
}

/** El título de un duelo sin título propio visible. */
export const versusTitle = (sides: VersusSides, locale: ShareLocale) => shareTranslator(locale)("share.image.versus.generatedTitle", { a: sides.a.name, b: sides.b.name });

/** Cómo se llama: «Canción por canción» o «Disco por disco». */
export const versusKicker = (mode: VersusMode, locale: ShareLocale) => shareTranslator(locale)(mode === "artistAlbums" ? "share.image.kicker.versusAlbums" : "share.image.kicker.versus");

/** Lo común a las tres imágenes de este formato. */
export function versusShareCard(mode: VersusMode, card: ShareVersusCard, title: string, crossings: number, locale: ShareLocale): ShareTarget["card"] {
  const t = shareTranslator(locale);
  return {
    kicker: versusKicker(mode, locale),
    title,
    subtitle: card.byline,
    meta: [t("share.image.versus.crossings", { count: crossings })],
    media: { type: "typographic" },
    community: null,
    credits: [],
    versus: card,
  };
}

/** Torneo: la comunidad o, con código, «Mi partida» de quien jugó sin cuenta. Un código que no encaja o sin terminar no tiene objetivo. */
export function versusTournamentTarget(page: TournamentPage, sides: VersusSides, code: string | null, locale: ShareLocale): ShareTarget | null {
  const t = shareTranslator(locale);
  const title = page.title ?? versusTitle(sides, locale);
  const canonicalPath = localeHref(locale, `/tournaments/${page.id}`);
  const crossings = page.entries.length / 2;
  const plays = t("share.image.tournament.plays", { count: page.plays });
  if (code === null) {
    const card = versusCommunityCard(sides, page.entries, page.versus?.community ?? null, locale, plays);
    return {
      kind: "tournament",
      ref: page.id,
      locale,
      canonicalPath,
      title,
      description: clipDescription(`${versusKicker(sides.mode, locale)} · ${card.label} · ${plays}`),
      imageAlt: title,
      downloadName: downloadName("torneo", title),
      formats: VERSUS_SHARE_FORMATS,
      card: versusShareCard(sides.mode, card, title, crossings, locale),
    };
  }
  const played = decodeVersus(page.entries.map((entry) => entry.id), code);
  const mine = t("share.image.versus.myGame");
  const card = played ? versusGameCard(sides, page.entries, played.picks, played.tieSide, locale, mine) : null;
  if (!card?.winner) return null;
  return {
    kind: "tournament",
    ref: `${page.id}.${code}`,
    locale,
    canonicalPath,
    title: `${card.label} · ${card.a.score}–${card.b.score}`,
    description: clipDescription(t("share.image.versus.myDescription", { title, name: sides[card.winner].name })),
    imageAlt: `${title} · ${card.label}`,
    downloadName: downloadName(mine, title),
    formats: VERSUS_SHARE_FORMATS,
    card: versusShareCard(sides.mode, card, title, crossings, locale),
  };
}
