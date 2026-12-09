import { getTranslations } from "next-intl/server";
import { ArtistTierCta } from "@/components/laminas/ArtistTierCta";
import { ArtistTierListsShelf } from "@/components/laminas/ArtistTierListsShelf";
import type { ArtistDiscographyView } from "@/services/catalog/artist-discography-view";
import { ArtistDiscographyTier } from "./ArtistDiscographyTier";
import { communityTierItems } from "./community-tier-items";

// Sección «Comunidad» del artista (openspec: move-artist-tier-to-community, spec artist-community-section): en todas las pestañas, bajo
// su contenido y antes de los comentarios. Reúne lo que la gente vota y arma sobre el artista: el tier de la comunidad y las tier lists;
// los torneos se suman aquí como otro bloque. Va dentro de un `<Suspense>` del layout para no demorar la pestaña.

export async function ArtistCommunitySection({
  artistId,
  artistName,
  view,
  readerId,
  ownTierList,
}: {
  artistId: string;
  artistName: string;
  view: Pick<ArtistDiscographyView, "sections"> | null;
  readerId: string | null;
  /** La tier list propia de quien mira («Ver la tuya»): una promesa, para que el layout no la espere antes de la portada. */
  ownTierList: Promise<{ id: string } | null>;
}) {
  const items = communityTierItems(view);
  // Sin discos no hay tier ni tier lists posibles.
  if (items.length === 0) return null;
  const [t, own] = await Promise.all([getTranslations("catalog.artist.communitySection"), ownTierList]);
  const ownTierListId = own?.id ?? null;
  return (
    <section aria-labelledby="artist-community-heading" className="flex flex-col gap-8 border-t border-ink-border pt-8">
      <header className="flex flex-col gap-1">
        <h2 id="artist-community-heading" className="font-display text-2xl text-paper">
          {t("heading")}
        </h2>
        <p className="font-body text-sm text-paper-muted">{t("note", { artist: artistName })}</p>
      </header>
      <ArtistDiscographyTier artistName={artistName} items={items} />
      <ArtistTierListsShelf
        artistId={artistId}
        artistName={artistName}
        readerId={readerId}
        hasOwnTierList={ownTierListId !== null}
        cta={<ArtistTierCta artistId={artistId} artistName={artistName} signedIn={readerId !== null} ownTierListId={ownTierListId} />}
      />
    </section>
  );
}
