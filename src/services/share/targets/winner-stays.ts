import type { BracketPick } from "@/lib/brackets/seed";
import { winnerStaysState } from "@/lib/brackets/winner-stays";
import type { ShareLocale } from "@/lib/share/kinds";
import type { DuelSideView } from "@/services/duels/duels";
import { shareTranslator } from "../i18n";
import type { ShareWinnerStaysCard } from "../types";

// Lo que dice la imagen de una partida de «El que gana sigue» (openspec: add-winner-stays-format, design D11), la guardada y la jugada sin
// cuenta: el campeón con su foto o su carátula. Una sola imagen, siempre con su crédito.

type Entrant = { id: string; name: string; face: Pick<DuelSideView, "imageUrl" | "imageCredit" | "imageKind" | "initials" | "color"> };

export function winnerStaysCard(
  entrants: readonly Entrant[],
  picks: readonly (BracketPick & { automatic?: boolean })[],
  locale: ShareLocale,
  byline: string,
  /** Con `false` no habla de rachas: el código de lo jugado sin cuenta no dice qué se eligió a mano. */
  { runs = true } = {},
): { card: ShareWinnerStaysCard; credits: string[] } {
  const t = shareTranslator(locale);
  const { reigns, best, resolved, total } = winnerStaysState(
    entrants.map((entrant) => entrant.id),
    picks,
  );
  const last = resolved === total ? reigns.at(-1) : undefined;
  const nameOf = (id: string) => entrants.find((entrant) => entrant.id === id)?.name ?? "";
  const champion = last && entrants.find((entrant) => entrant.id === last.id);
  if (!last || !champion) return { card: { byline, label: t("share.image.winnerStays.inPlay"), name: null, side: null, lines: [] }, credits: [] };

  const { face, name } = champion;
  const lines = !runs
    ? []
    : [
        last.beat.length === 1 && last.run === 1 ? t("share.image.winnerStays.last") : t("share.image.winnerStays.run", { count: last.run }),
        ...(best && best.id !== last.id ? [t("share.image.winnerStays.best", { name: nameOf(best.id), count: best.run })] : []),
      ];
  const credits = [
    ...(face.imageCredit ? [t("share.image.credits.photo", { author: face.imageCredit.author, license: face.imageCredit.license })] : []),
    ...(face.imageUrl && face.imageKind === "cover" ? [t("share.image.credits.covers")] : []),
  ];
  return {
    card: {
      byline,
      label: t("share.image.winnerStays.champion"),
      name,
      side: { image: { url: face.imageUrl, fallbackTitle: name, fallbackSubtitle: null }, imageKind: face.imageKind, initials: face.initials, color: face.color },
      lines,
    },
    credits,
  };
}
