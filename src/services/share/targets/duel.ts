import { localeHref } from "@/lib/catalog-links";
import type { ShareLocale } from "@/lib/share/kinds";
import { getDuel } from "@/services/duels/duels";
import { shareTranslator } from "../i18n";
import type { ShareDuelSide, ShareTarget } from "../types";
import { isValidUuid } from "@/lib/validation";
import { isDuelSide, isPhotoSide, type DuelSide } from "@/lib/duels";
import { clipDescription, downloadName } from "./shared";

// Duelo (openspec: add-tournaments-phase1): Enlace e Historia con los dos lados, leído como visitante anónimo, así que nunca
// lleva reparto ni votos (ADR 0082). La foto de un artista solo con crédito (ADR 0021); los discos y canciones, con su carátula.
// «Mi voto» (add-tournaments-phase3, spec share-images) es el mismo objetivo con la referencia `<id>.<a|b>`: el lado elegido va
// destacado y suma Publicación. No dice quién vota: es una frase, como escribir «voto por X».

/** `<id>` o `<id>.<a|b>`; `null` si no es ninguna de las dos. */
export function parseDuelRef(ref: string): { id: string; chosen: DuelSide | null } | null {
  const [id, side, ...rest] = ref.split(".");
  if (!id || rest.length > 0 || !isValidUuid(id)) return null;
  if (side === undefined) return { id, chosen: null };
  return isDuelSide(side) ? { id, chosen: side } : null;
}

export async function loadDuelTarget(ref: string, locale: ShareLocale): Promise<ShareTarget | null> {
  const parsed = parseDuelRef(ref);
  if (!parsed) return null;
  const { id, chosen } = parsed;
  const duel = await getDuel(id, null);
  if (!duel) return null;
  const t = shareTranslator(locale);
  const side = (view: typeof duel.a): ShareDuelSide => ({
    title: view.name,
    subtitle: view.artistName,
    image: { url: view.imageUrl, fallbackTitle: view.name, fallbackSubtitle: view.artistName },
    imageKind: isPhotoSide(duel.entityType, view.imageKind) ? "photo" : "cover",
    initials: view.initials,
    color: view.color,
  });
  const chosenName = chosen ? duel[chosen].name : null;
  const title = chosenName ? t("share.image.duel.voteTitle", { name: chosenName }) : t("share.image.titles.duel", { a: duel.a.name, b: duel.b.name });
  const photoCredits = [duel.a, duel.b].flatMap((view) =>
    view.imageCredit ? [t("share.image.credits.photo", { author: view.imageCredit.author, license: view.imageCredit.license })] : [],
  );
  const hasCovers = [duel.a, duel.b].some((view) => view.imageUrl && !isPhotoSide(duel.entityType, view.imageKind));
  const credits = [...photoCredits, ...(hasCovers ? [t("share.image.credits.covers")] : []), t("share.image.credits.catalog")];
  return {
    kind: "duel",
    ref: chosen ? `${duel.id}.${chosen}` : duel.id,
    locale,
    canonicalPath: localeHref(locale, `/duels/${duel.id}`),
    title,
    description: clipDescription(
      chosenName
        ? t("share.image.duel.voteDescription", { name: chosenName, a: duel.a.name, b: duel.b.name })
        : t("share.image.duel.description", { a: duel.a.name, b: duel.b.name }),
    ),
    imageAlt: title,
    downloadName: chosenName ? downloadName(t("share.image.duel.myVote"), chosenName) : downloadName(duel.a.name, "vs", duel.b.name),
    formats: chosen ? ["story", "post", "link"] : ["story", "link"],
    card: {
      kicker: chosen ? t("share.image.duel.myVote") : t("share.image.kicker.duel"),
      title,
      subtitle: null,
      meta: [],
      media: { type: "typographic" },
      community: null,
      credits,
      duel: {
        question: chosenName ? t("share.image.duel.voteTitle", { name: chosenName }) : t("share.image.duel.question"),
        sides: [side(duel.a), side(duel.b)],
        ...(chosen ? { chosen, chosenLabel: t("share.image.duel.myVote") } : {}),
      },
    },
  };
}
