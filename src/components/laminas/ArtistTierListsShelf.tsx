import { getTranslations } from "next-intl/server";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { UserAvatar } from "@/components/social/UserAvatar";
import { Link } from "@/i18n/navigation";
import { artistHref } from "@/lib/catalog-links";
import { ARTIST_TIER_SHELF_SIZE, listArtistTierLists } from "@/services/laminas/artist-tier-lists";

// Tier lists de otras personas en la sección Comunidad del artista (openspec: add-artist-community-tiers, redesign-artist-community-board;
// spec artist-tier-lists): las tres más recientes, sin la de quien mira (tiene su propio bloque), y «Ver todas» si hay más. Sin ninguna,
// no se muestra. Va dentro de un `<Suspense>` para no demorar el tier.

const COVERS_SHOWN = 3;

export async function ArtistTierListsShelf({
  artistId,
  artistName,
  readerId,
}: {
  artistId: string;
  artistName: string;
  readerId: string | null;
}) {
  // Una de más para saber si hay otras sin una consulta de conteo.
  const found = await listArtistTierLists(artistId, readerId, 1, ARTIST_TIER_SHELF_SIZE + 1, readerId);
  if (found.length === 0) return null;
  const [t, tTypes] = await Promise.all([getTranslations("laminas.artistTiers"), getTranslations("laminas.entityTypes")]);
  return (
    <section aria-labelledby="artist-tier-lists-heading" className="flex flex-col gap-1">
      <header className="flex items-baseline justify-between gap-3">
        <h3 id="artist-tier-lists-heading" className="font-display text-lg text-paper">
          {t("othersHeading")}
        </h3>
        {found.length > ARTIST_TIER_SHELF_SIZE && (
          <Link href={`${artistHref(artistName, artistId)}/tier-lists`} className="font-data text-xs text-amber underline underline-offset-4">
            {t("seeAll")}
          </Link>
        )}
      </header>
      <ul className="flex flex-col divide-y divide-ink-border">
        {found.slice(0, ARTIST_TIER_SHELF_SIZE).map((tierList) => {
          const owner = tierList.owner.displayName ?? tierList.owner.username;
          return (
            <li key={tierList.id}>
              <Link
                href={`/users/${encodeURIComponent(tierList.owner.username)}/cards/${tierList.id}`}
                className="group flex items-center gap-3 py-3"
              >
                <UserAvatar avatarUrl={tierList.owner.avatarUrl} username={tierList.owner.username} name={owner} size="nav" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-display text-sm text-paper transition-colors group-hover:text-amber">{tierList.title}</span>
                  <span className="font-data text-xs text-paper-muted [overflow-wrap:anywhere]">
                    {owner} · {tTypes(tierList.entityType)} · {t("placed", { count: tierList.placedCount })}
                  </span>
                </span>
                <span aria-hidden="true" className="flex shrink-0 gap-0.5">
                  {tierList.preview
                    .flatMap((tier) => tier.items)
                    .slice(0, COVERS_SHOWN)
                    .map((item) => (
                      <CoverThumb key={item.id} cover={item.coverThumbUrl} label="" className="size-8 rounded" />
                    ))}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
