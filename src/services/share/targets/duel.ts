import { localeHref } from "@/lib/catalog-links";
import type { ShareLocale } from "@/lib/share/kinds";
import { getDuel } from "@/services/duels/duels";
import { shareTranslator } from "../i18n";
import type { ShareDuelSide, ShareTarget } from "../types";
import { isValidUuid } from "@/lib/validation";
import { clipDescription, downloadName } from "./shared";

// Duelo (openspec: add-tournaments-phase1): Enlace e Historia con los dos lados, leído como visitante anónimo, así que nunca
// lleva reparto ni votos (ADR 0082). La foto de un artista solo con crédito (ADR 0021); los discos y canciones, con su carátula.

export async function loadDuelTarget(id: string, locale: ShareLocale): Promise<ShareTarget | null> {
  if (!isValidUuid(id)) return null;
  const duel = await getDuel(id, null);
  if (!duel) return null;
  const t = shareTranslator(locale);
  const imageKind = duel.entityType === "artist" ? "photo" : "cover";
  const side = (view: typeof duel.a): ShareDuelSide => ({
    title: view.name,
    subtitle: view.artistName,
    image: { url: view.imageUrl, fallbackTitle: view.name, fallbackSubtitle: view.artistName },
    imageKind,
    initials: view.initials,
    color: view.color,
  });
  const title = t("share.image.titles.duel", { a: duel.a.name, b: duel.b.name });
  const photoCredits = [duel.a, duel.b].flatMap((view) =>
    view.imageCredit ? [t("share.image.credits.photo", { author: view.imageCredit.author, license: view.imageCredit.license })] : [],
  );
  const hasCovers = imageKind === "cover" && Boolean(duel.a.imageUrl || duel.b.imageUrl);
  const credits = [...photoCredits, ...(hasCovers ? [t("share.image.credits.covers")] : []), t("share.image.credits.catalog")];
  return {
    kind: "duel",
    ref: duel.id,
    locale,
    canonicalPath: localeHref(locale, `/duels/${duel.id}`),
    title,
    description: clipDescription(t("share.image.duel.description", { a: duel.a.name, b: duel.b.name })),
    imageAlt: title,
    downloadName: downloadName(duel.a.name, "vs", duel.b.name),
    formats: ["story", "link"],
    card: {
      kicker: t("share.image.kicker.duel"),
      title,
      subtitle: null,
      meta: [],
      media: { type: "typographic" },
      community: null,
      credits,
      duel: { question: t("share.image.duel.question"), sides: [side(duel.a), side(duel.b)] },
    },
  };
}
