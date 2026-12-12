import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PlayLeagueTile } from "@/components/play/PlayTiles";
import { TournamentsListing, TournamentsShell, type ListingSearchParams } from "@/components/play/TournamentsShell";
import { LISTING_PAGE_SIZE, parseListingPage, parseListingType, resolveListingPage } from "@/lib/listing";
import { resolveSession } from "@/services/auth/sessions";
import { countActiveLeagues, listActiveLeagues } from "@/services/leagues/leagues";

// Ligas (openspec: split-play-hub-phase1, specs play-hub y league-page): todas las que tienen una temporada en curso.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.leagues"), description: t("views.leagues.description") };
}

export default async function LeaguesPage({ searchParams }: ListingSearchParams) {
  const query = await searchParams;
  const entityType = parseListingType(query.type);
  const session = await resolveSession();
  const { page, pages, offset } = resolveListingPage(parseListingPage(query.page), await countActiveLeagues(entityType));
  const [t, leagues] = await Promise.all([getTranslations("duels.play"), listActiveLeagues(LISTING_PAGE_SIZE, { offset, entityType })]);
  return (
    <TournamentsShell view="leagues" signedIn={session !== null}>
      <TournamentsListing
        view="leagues"
        entityType={entityType}
        page={page}
        pages={pages}
        items={leagues.map((league) => (
          <li key={league.id}>
            <PlayLeagueTile league={league} t={t} />
          </li>
        ))}
      />
    </TournamentsShell>
  );
}
