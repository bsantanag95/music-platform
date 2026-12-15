import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ThresholdedTileValue } from "@/components/album/AlbumHeader";
import type { ThresholdedCount } from "@/services/catalog/album-community-shared";
import type { ArtistCommunityStats } from "@/services/catalog/artist-community";

// Comunidad del artista (openspec: redesign-artist-page, capability `artist-community-stats`; como cifras a un lado de la
// portada desde simplify-artist-header): oyentes, seguidores con favoritos como detalle y listas, con el umbral de 5 del
// álbum ("<5" a la vista y "menos de 5" para lectores de pantalla). Cada cifra en 0 se omite y, si las tres son 0, el
// bloque entero. Sin promedio de estrellas del artista ni agregado de recorridos.

const isZero = (count: ThresholdedCount) => count.kind === "exact" && count.value === 0;
/** Número para elegir el plural: "<5" se lee en plural. */
const pluralOf = (count: ThresholdedCount) => (count.kind === "exact" ? count.value : count.threshold);

/** `true` si la comunidad tiene algo que mostrar. */
export function hasCommunity(stats: ArtistCommunityStats): boolean {
  return !isZero(stats.listeners) || !isZero(stats.followers) || stats.listCount > 0;
}

const figure = "font-display text-3xl font-medium leading-none tracking-tight text-paper";
const stat = "flex flex-col gap-1 font-data text-xs text-paper-muted lg:items-end";

export function ArtistCommunity({ stats, listsHref }: { stats: ArtistCommunityStats; listsHref: string }) {
  const t = useTranslations("catalog.artist.community");
  const locale = useLocale();
  if (!hasCommunity(stats)) return null;
  const figureOf = (count: ThresholdedCount) => (
    <span className={figure}>
      <ThresholdedTileValue count={count} />
    </span>
  );
  return (
    <ul aria-label={t("heading")} className="flex flex-wrap divide-x divide-paper/15 lg:justify-end lg:text-right [&>li]:px-5 [&>li:first-child]:pl-0 lg:[&>li:last-child]:pr-0">
      {!isZero(stats.listeners) && (
        <li className={stat}>{t.rich("listenersLine", { n: pluralOf(stats.listeners), count: () => figureOf(stats.listeners) })}</li>
      )}
      {!isZero(stats.followers) && (
        <li className={stat}>
          {t.rich("followersLine", { n: pluralOf(stats.followers), count: () => figureOf(stats.followers) })}
          {!isZero(stats.favorites) && (
            <span className="text-[0.65rem]">{t.rich("favorites", { count: () => <ThresholdedTileValue count={stats.favorites} /> })}</span>
          )}
        </li>
      )}
      {stats.listCount > 0 && (
        <li>
          <Link href={listsHref} className={`${stat} hover:text-amber`}>
            {t.rich("listsLine", {
              n: stats.listCount,
              count: () => <span className={figure}>{new Intl.NumberFormat(locale).format(stats.listCount)}</span>,
            })}
          </Link>
        </li>
      )}
    </ul>
  );
}
