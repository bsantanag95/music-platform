import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PlayDuelTile } from "@/components/play/PlayTiles";
import { TournamentsListing, TournamentsShell, type ListingSearchParams } from "@/components/play/TournamentsShell";
import { LISTING_PAGE_SIZE, parseListingPage, parseListingType, resolveListingPage } from "@/lib/listing";
import { resolveSession } from "@/services/auth/sessions";
import { countDirectDuels, listPopularDuels } from "@/services/duels/duels";

// Enfrentamientos (openspec: split-play-hub-phase1, spec play-hub): todos los duelos directos, con el orden del estante de Torneos.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.duels"), description: t("views.duels.description") };
}

export default async function DuelsPage({ searchParams }: ListingSearchParams) {
  const query = await searchParams;
  const entityType = parseListingType(query.type);
  const session = await resolveSession();
  const { page, pages, offset } = resolveListingPage(parseListingPage(query.page), await countDirectDuels(entityType));
  const [t, duels] = await Promise.all([
    getTranslations("duels.play"),
    listPopularDuels(LISTING_PAGE_SIZE, { offset, entityType, viewerId: session?.user.id ?? null }),
  ]);
  return (
    <TournamentsShell view="duels" signedIn={session !== null}>
      <TournamentsListing
        view="duels"
        entityType={entityType}
        page={page}
        pages={pages}
        items={duels.map((duel) => (
          <li key={duel.id}>
            <PlayDuelTile duel={duel} t={t} />
          </li>
        ))}
      />
    </TournamentsShell>
  );
}
