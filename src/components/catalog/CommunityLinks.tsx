import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SECONDARY_LINK } from "@/components/ui/segmented";

/**
 * Enlaces bajo la franja de comunidad de álbum y canción: «Aparece en N listas» y «N comentarios» (openspec:
 * redesign-comment-box-phase3, D3). Cada uno solo con cifra mayor que 0; el de comentarios lleva a la sección de la página.
 */
export function CommunityLinks({ listCount, listsHref, commentCount }: { listCount: number; listsHref: string; commentCount: number }) {
  const t = useTranslations("catalog.album.community");
  if (listCount === 0 && commentCount === 0) return null;
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 font-data text-xs">
      {listCount > 0 && (
        <Link href={listsHref} className={SECONDARY_LINK}>
          {t("appearsInLists", { count: listCount })} →
        </Link>
      )}
      {commentCount > 0 && (
        // Ancla de la misma página (`COMMENTS_ANCHOR` de `Comments`): no pasa por el enrutador.
        <a href="#comentarios" className={SECONDARY_LINK}>
          {t("commentsLink", { count: commentCount })} →
        </a>
      )}
    </div>
  );
}
