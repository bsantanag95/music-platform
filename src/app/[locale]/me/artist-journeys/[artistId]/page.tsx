import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/services/auth/page-auth";
import { resolveArtistPortraitCovers } from "@/services/catalog/artist-portrait-covers";
import { getArtistById } from "@/services/catalog/ingest-artist";
import { getArtistJourneyDetail } from "@/services/artist-journeys/artist-journeys";
import { isValidUuid } from "@/lib/validation";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { ArtistJourneyManager } from "@/components/artist-journey/ArtistJourneyManager";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { withClientMessages } from "@/i18n/client-messages";

interface ArtistJourneyManagePageProps {
  params: Promise<{ artistId: string }>;
}

// Página de gestión (openspec: add-artist-journey-management-page): único
// lugar donde se edita la selección de un recorrido (antes un modal en la
// página del artista) y donde viven archivar/desarchivar/borrar. Requiere un
// recorrido ya activo — 404 si el usuario nunca activó uno sobre este
// artista (activar sigue ocurriendo desde la página del artista).
// Una vez por petición: la usan el título y la página.
const loadJourney = cache(async (artistId: string) => {
  if (!isValidUuid(artistId)) notFound();
  const user = await requirePageUser();
  const [artistRow, journey] = await Promise.all([getArtistById(artistId), getArtistJourneyDetail(user.id, artistId)]);
  if (!artistRow || !journey) notFound();
  return { artistRow, journey };
});

export async function generateMetadata({ params }: ArtistJourneyManagePageProps): Promise<Metadata> {
  const [{ artistRow }, t] = await Promise.all([loadJourney((await params).artistId), getTranslations("artistJourney")]);
  return { title: `${artistRow.name} · ${t("myJourneysTitle")}` };
}

async function ArtistJourneyManagePage({ params }: ArtistJourneyManagePageProps) {
  const { artistId } = await params;
  const [t, tCommon, tCatalog, { artistRow, journey }] = await Promise.all([
    getTranslations("artistJourney"),
    getTranslations("common"),
    getTranslations("catalog"),
    loadJourney(artistId),
  ]);
  // La foto retirada a pedido no se muestra (ADR 0021); sin foto, la carátula que representa al artista.
  const photoUrl = artistRow.photoBlockedAt ? null : artistRow.photoUrl;
  const coverUrl = photoUrl ? null : ((await resolveArtistPortraitCovers([artistId])).get(artistId)?.thumbUrl ?? null);

  const categoryLabels = {
    studio: tCatalog("artist.categories.studio"),
    single_ep: tCatalog("artist.categories.single_ep"),
    compilation: tCatalog("artist.categories.compilation"),
    live_other: tCatalog("artist.categories.live_other"),
  } satisfies Record<ReleaseGroupCategory, string>;

  return (
    <main className="flex min-h-screen flex-col items-center gap-6 px-4 py-12">
      <div className="w-full max-w-3xl">
        <Breadcrumbs
          items={[
            { label: tCommon("home"), href: "/" },
            { label: t("myJourneysTitle"), href: "/me/progress?tab=discographies" },
            { label: artistRow.name },
          ]}
        />
      </div>
      <ArtistJourneyManager
        artistId={artistId}
        artistName={artistRow.name}
        artistPhotoUrl={photoUrl}
        artistCoverUrl={coverUrl}
        initialJourney={journey}
        categoryLabels={categoryLabels}
      />
    </main>
  );
}

export default withClientMessages("me/artist-journeys/[artistId]/page", ArtistJourneyManagePage);
