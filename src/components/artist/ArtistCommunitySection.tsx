import { Suspense, type ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ArtistOwnTier } from "@/components/laminas/ArtistOwnTier";
import { ArtistTierListsShelf } from "@/components/laminas/ArtistTierListsShelf";
import { loadArtistTournamentsBlock } from "@/components/tournaments/EntityTournamentsSection";
import type { ArtistDiscographyView } from "@/services/catalog/artist-discography-view";
import type { OwnArtistTierList } from "@/services/laminas/artist-tier-lists";
import { ArtistDiscographyTier } from "./ArtistDiscographyTier";
import { arrangeCommunityTier, communityTierItems } from "./community-tier-items";

// Sección «Comunidad» del artista (openspec: move-artist-tier-to-community, redesign-artist-community-board; spec
// artist-community-section): en todas las pestañas, bajo su contenido y antes de los comentarios. El tier de la comunidad en la columna
// principal y, a su derecha (o debajo, en pantallas angostas), la tier list de quien mira, las de otras personas y los duelos y torneos.
// Va dentro de un `<Suspense>` del layout para no demorar la pestaña, y cada bloque lateral en el suyo para no demorar el tier.

interface ArtistCommunitySectionProps {
  artistId: string;
  artistName: string;
  view: Pick<ArtistDiscographyView, "sections"> | null;
  readerId: string | null;
  /** La tier list propia de quien mira: una promesa, para que el layout no la espere antes de la portada. */
  ownTierList: Promise<OwnArtistTierList | null>;
}

export async function ArtistCommunitySection({ artistId, artistName, view, readerId, ownTierList }: ArtistCommunitySectionProps) {
  const t = await getTranslations("catalog.artist.communitySection");
  const items = communityTierItems(view);
  if (items.length === 0) {
    // Sin discos no hay tier ni tier lists posibles, pero el artista puede estar en duelos o torneos.
    const tournaments = await loadArtistTournamentsBlock(artistId, readerId);
    return tournaments ? (
      <Frame heading={t("heading")}>
        <div className="max-w-3xl">{tournaments}</div>
      </Frame>
    ) : null;
  }
  const arranged = arrangeCommunityTier(items);
  const own = await ownTierList;
  return (
    <Frame heading={t("heading")} aside={arranged.rankedCount > 0 ? t("ranked", { ranked: arranged.rankedCount, total: items.length }) : null}>
      <div className="grid grid-cols-1 items-start gap-x-14 gap-y-9 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <ArtistDiscographyTier artistName={artistName} arranged={arranged} signedIn={readerId !== null} />
        <div className="flex min-w-0 flex-col gap-8 border-t border-ink-border pt-7 lg:border-t-0 lg:pt-0">
          <ArtistOwnTier artistId={artistId} artistName={artistName} signedIn={readerId !== null} own={own} />
          <Suspense fallback={null}>
            <ArtistTierListsShelf artistId={artistId} artistName={artistName} readerId={readerId} />
          </Suspense>
          <Suspense fallback={null}>
            <ArtistTournaments artistId={artistId} readerId={readerId} />
          </Suspense>
        </div>
      </div>
    </Frame>
  );
}

async function ArtistTournaments({ artistId, readerId }: { artistId: string; readerId: string | null }) {
  return loadArtistTournamentsBlock(artistId, readerId);
}

function Frame({ heading, aside = null, children }: { heading: string; aside?: string | null; children: ReactNode }) {
  return (
    <section aria-labelledby="artist-community-heading" className="flex flex-col gap-6 border-t border-ink-border pt-8">
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id="artist-community-heading" className="font-display text-2xl text-paper">
          {heading}
        </h2>
        {aside && <p className="font-data text-xs text-paper-muted">{aside}</p>}
      </header>
      {children}
    </section>
  );
}
