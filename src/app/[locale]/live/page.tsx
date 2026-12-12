import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { PlayLiveTile } from "@/components/play/PlayTiles";
import { TournamentsListing, TournamentsShell, type ListingSearchParams } from "@/components/play/TournamentsShell";
import { LISTING_PAGE_SIZE, parseListingPage, parseListingType, resolveListingPage } from "@/lib/listing";
import { resolveSession } from "@/services/auth/sessions";
import { countLiveTournaments, listLiveTournaments } from "@/services/live/live";

// En vivo (openspec: split-play-hub-phase1, spec live-tournament-page): los que se votan ahora, los que están por empezar y los terminados.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.live"), description: t("views.live.description") };
}

export default async function LivePage({ searchParams }: ListingSearchParams) {
  const query = await searchParams;
  const entityType = parseListingType(query.type);
  const session = await resolveSession();
  const { page, pages, offset } = resolveListingPage(parseListingPage(query.page), await countLiveTournaments(entityType));
  const [t, tBracket, format, tournaments] = await Promise.all([
    getTranslations("duels.play"),
    getTranslations("laminas.bracket"),
    getFormatter(),
    listLiveTournaments(LISTING_PAGE_SIZE, { offset, entityType, includeFinished: true }),
  ]);
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  return (
    <TournamentsShell view="live" signedIn={session !== null}>
      <TournamentsListing
        view="live"
        entityType={entityType}
        page={page}
        pages={pages}
        items={tournaments.map((live) => (
          <li key={live.id}>
            <PlayLiveTile live={live} t={t} stage={(key) => tBracket(`stages.${key}`)} when={when} />
          </li>
        ))}
      />
    </TournamentsShell>
  );
}
