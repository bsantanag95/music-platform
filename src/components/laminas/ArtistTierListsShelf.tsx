import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { artistHref } from "@/lib/catalog-links";
import { ARTIST_TIER_LISTS_ANCHOR } from "@/lib/laminas/intent";
import { ARTIST_TIER_SHELF_SIZE, countArtistTierLists, listArtistTierLists } from "@/services/laminas/artist-tier-lists";
import { ArtistTierListCard } from "./ArtistTierListCard";

// Estante «Tier lists de <artista>» en la sección Comunidad, bajo el tier de la comunidad (openspec: add-artist-community-tiers,
// move-artist-tier-to-community; spec artist-tier-lists): las
// seis más recientes, la cantidad, «Ver todas» y «Arma la tuya». Va dentro de un `<Suspense>` para no demorar la discografía.

export async function ArtistTierListsShelf({
  artistId,
  artistName,
  readerId,
  hasOwnTierList = false,
  cta,
}: {
  artistId: string;
  artistName: string;
  readerId: string | null;
  /** Quien mira ya tiene una tier list del artista (aunque no cuente para el estante): el vacío no la invita a ser «la primera». */
  hasOwnTierList?: boolean;
  cta: React.ReactNode;
}) {
  const t = await getTranslations("laminas.artistTiers");
  const [total, tierLists] = await Promise.all([
    countArtistTierLists(artistId, readerId),
    listArtistTierLists(artistId, readerId, 1, ARTIST_TIER_SHELF_SIZE),
  ]);
  return (
    <section
      id={ARTIST_TIER_LISTS_ANCHOR}
      aria-labelledby="artist-tier-lists-heading"
      className="flex scroll-mt-[3.625rem] flex-col gap-4"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="artist-tier-lists-heading" className="flex items-baseline gap-2 font-display text-lg text-paper sm:text-xl">
          {t("heading", { artist: artistName })}
          {total > 0 && <span className="font-data text-xs text-paper-muted">{t("count", { count: total })}</span>}
        </h3>
        {total > ARTIST_TIER_SHELF_SIZE && (
          <Link
            href={`${artistHref(artistName, artistId)}/tier-lists`}
            className="font-data text-xs text-amber underline underline-offset-4"
          >
            {t("seeAll")}
          </Link>
        )}
      </header>
      {tierLists.length > 0 ? (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {tierLists.map((tierList) => (
            <li key={tierList.id}>
              <ArtistTierListCard tierList={tierList} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-body text-sm text-paper-muted">{t(hasOwnTierList ? "emptyWithOwn" : "empty", { artist: artistName })}</p>
      )}
      {cta}
    </section>
  );
}
