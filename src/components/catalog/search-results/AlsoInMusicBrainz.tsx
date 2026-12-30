import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

/**
 * Final de una lista que vino del índice local (openspec: add-mb-search-index-phase2, D3): el índice no conoce lo añadido a MusicBrainz
 * desde su última carga, así que se ofrece la misma búsqueda allí. Sin `prefetch`: cada una gasta un turno de su cola.
 */
export function AlsoInMusicBrainz({ href }: { href: string }) {
  const t = useTranslations("catalog.search.results.alsoRemote");
  return (
    <p className="font-body text-sm text-paper-muted">
      {t("question")}{" "}
      <Link href={href} prefetch={false} rel="nofollow" className="text-petrol-text underline underline-offset-2 transition-colors hover:text-paper">
        {t("link")}
      </Link>
    </p>
  );
}
