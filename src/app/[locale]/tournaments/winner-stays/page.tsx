import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TournamentsView } from "@/components/play/TournamentsView";
import { withClientMessages } from "@/i18n/client-messages";
import type { RawSearchParams } from "@/lib/search-params";

// «El que gana sigue» (openspec: add-winner-stays-format, spec play-hub): todos los que tienen página.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.winnerStays"), description: t("views.winnerStays.description") };
}

async function WinnerStaysListPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <TournamentsView view="winnerStays" searchParams={searchParams} />;
}

export default withClientMessages("tournaments/winner-stays/page", WinnerStaysListPage);
