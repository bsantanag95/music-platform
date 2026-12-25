import { localeHref } from "@/lib/catalog-links";
import type { ShareFormat, ShareLocale } from "@/lib/share/kinds";
import { isFamilyKey, type FamilyKey } from "@/services/genres/families";
import { CROWNED_TYPES, listMostCrowned } from "@/services/tournaments/crowned";
import { shareFamilyName, shareTranslator } from "../i18n";
import type { ShareTarget } from "../types";
import { clipDescription, downloadName } from "./shared";

// Objetivo de «Los más coronados» (openspec: add-most-crowned-share, spec share-images): el ranking de un tipo de participante, solo con
// texto, en la tarjeta de tabla de una liga (D2). La referencia es el tipo, o `<tipo>.<familia>` con un género (add-crowned-by-genre, D4);
// uno sin nadie en el ranking no tiene objetivo y la ruta de la imagen sirve la genérica (D1).

const FORMATS: ShareFormat[] = ["post", "story", "square", "link"];
/** Filas de la imagen: el marco de tabla recorta según el lienzo. */
export const CROWNED_SHARE_ROWS = 10;

type CrownedType = (typeof CROWNED_TYPES)[number];

function isCrownedType(value: string): value is CrownedType {
  return (CROWNED_TYPES as readonly string[]).includes(value);
}

/** `artist`, `release-group.metal`…: el tipo y, si hay, una familia de género conocida. */
export function parseCrownedRef(ref: string): { type: CrownedType; genre: FamilyKey | null } | null {
  const [type, genre, ...rest] = ref.split(".");
  if (!type || !isCrownedType(type) || rest.length > 0) return null;
  if (genre === undefined) return { type, genre: null };
  return isFamilyKey(genre) ? { type, genre } : null;
}

export async function loadCrownedTarget(ref: string, locale: ShareLocale): Promise<ShareTarget | null> {
  const parsed = parseCrownedRef(ref);
  if (!parsed) return null;
  const ranking = await listMostCrowned(parsed.type, CROWNED_SHARE_ROWS, parsed.genre ?? undefined);
  const first = ranking[0];
  if (!first) return null;

  const t = shareTranslator(locale);
  const typeName = t(`share.image.crowned.types.${parsed.type}`);
  const type = parsed.genre ? `${typeName} · ${shareFamilyName(locale, parsed.genre)}` : typeName;
  const title = t("share.image.crowned.title", { type });
  const threshold = t("share.image.crowned.threshold");
  const label = (row: (typeof ranking)[number]) => (row.side.artistName ? `${row.side.name} · ${row.side.artistName}` : row.side.name);
  return {
    kind: "crowned",
    ref,
    locale,
    canonicalPath: localeHref(locale, `/tournaments/brackets/crowned?type=${parsed.type}${parsed.genre ? `&genre=${parsed.genre}` : ""}`),
    title,
    description: clipDescription(t("share.image.crowned.description", { name: label(first), count: first.champion, threshold })),
    imageAlt: title,
    downloadName: downloadName(t("share.image.kicker.crowned"), type),
    formats: FORMATS,
    card: {
      kicker: t("share.image.kicker.crowned"),
      title,
      subtitle: threshold,
      meta: [threshold],
      media: { type: "typographic" },
      community: null,
      credits: [],
      league: {
        byline: threshold,
        status: t("share.image.crowned.championColumn"),
        division: t("share.image.crowned.top"),
        pointsLabel: t("share.image.crowned.titles"),
        rows: ranking.map((row) => ({ rank: row.rank, name: label(row), points: row.champion, relegated: false })),
      },
    },
  };
}
