import { useTranslations } from "next-intl";
import type { DuelSideView } from "@/lib/api/schemas/duels";

// Autor y licencia de las fotos de artista que se muestran junto a un duelo o en lo destacado de Torneos (openspec:
// redesign-tournaments-home-phase1). Las fotos son de Commons y su licencia exige nombrar al autor donde se ven (data-licensing.md, D).
// Discos y canciones no llevan crédito aquí: sus carátulas están en la atribución del pie.

type Credited = Pick<DuelSideView, "id" | "name" | "imageCredit">;

const LINK = "underline-offset-4 hover:text-paper hover:underline";

/** `collapsed`: en un desplegable, para cuando hay muchas fotos chicas. */
export function PhotoCredits({ sides, collapsed = false }: { sides: readonly Credited[]; collapsed?: boolean }) {
  const t = useTranslations("duels.photoCredits");
  const credited = [...new Map(sides.filter((side) => side.imageCredit).map((side) => [side.id, side])).values()];
  if (credited.length === 0) return null;
  const items = credited.map(({ id, name, imageCredit }, index) => {
    const { author, license, sourceUrl, licenseUrl } = imageCredit!;
    return (
      <span key={id}>
        {index > 0 ? " · " : null}
        {t("subject", { name })}{" "}
        {sourceUrl ? (
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className={LINK}>
            {author}
          </a>
        ) : (
          author
        )}
        {", "}
        {licenseUrl ? (
          <a href={licenseUrl} target="_blank" rel="noopener noreferrer license" className={`whitespace-nowrap ${LINK}`}>
            {license}
          </a>
        ) : (
          license
        )}
      </span>
    );
  });
  if (!collapsed) {
    return (
      <p data-photo-credits className="font-data text-[0.7rem] leading-relaxed text-paper-muted">
        {t("label")} {items}
      </p>
    );
  }
  return (
    <details data-photo-credits className="font-data text-[0.7rem] leading-relaxed text-paper-muted">
      <summary className="w-fit cursor-pointer py-1 hover:text-paper [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:content-center">{t("toggle")}</summary>
      <p className="pt-1">{items}</p>
    </details>
  );
}
