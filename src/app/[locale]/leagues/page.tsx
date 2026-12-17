import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TournamentsView } from "@/components/play/TournamentsView";
import { withClientMessages } from "@/i18n/client-messages";
import type { RawSearchParams } from "@/lib/search-params";

// Ligas (openspec: split-play-hub-phase1 y redesign-tournaments-home-phase2, specs play-hub y league-page): las que tienen una temporada en
// curso; las terminadas, con el filtro de estado.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.leagues"), description: t("views.leagues.description") };
}

async function LeaguesPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <TournamentsView view="leagues" searchParams={searchParams} />;
}

export default withClientMessages("leagues/page", LeaguesPage);
