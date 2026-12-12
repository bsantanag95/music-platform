import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PlayTournamentTile, tournamentDisplayTitle } from "@/components/play/PlayTiles";
import { TournamentsListing, TournamentsShell, type ListingSearchParams } from "@/components/play/TournamentsShell";
import { LISTING_PAGE_SIZE, parseListingPage, parseListingType, resolveListingPage } from "@/lib/listing";
import { resolveSession } from "@/services/auth/sessions";
import { countPlayTournaments, listPlayTournaments } from "@/services/play/play";

// Cuadros (openspec: split-play-hub-phase1, spec play-hub): todos los torneos con página, los más jugados primero.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.brackets"), description: t("views.brackets.description") };
}

export default async function BracketsPage({ searchParams }: ListingSearchParams) {
  const query = await searchParams;
  const entityType = parseListingType(query.type);
  const session = await resolveSession();
  const { page, pages, offset } = resolveListingPage(parseListingPage(query.page), await countPlayTournaments(entityType));
  const [t, tournaments] = await Promise.all([getTranslations("duels.play"), listPlayTournaments(LISTING_PAGE_SIZE, { offset, entityType })]);
  const titles = await Promise.all(tournaments.map((tournament) => tournamentDisplayTitle(tournament)));
  return (
    <TournamentsShell view="brackets" signedIn={session !== null}>
      <TournamentsListing
        view="brackets"
        entityType={entityType}
        page={page}
        pages={pages}
        items={tournaments.map((tournament, index) => (
          <li key={tournament.id}>
            <PlayTournamentTile tournament={tournament} title={titles[index]!} t={t} />
          </li>
        ))}
      />
    </TournamentsShell>
  );
}
