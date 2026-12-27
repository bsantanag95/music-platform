import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TournamentsView } from "@/components/play/TournamentsView";
import { withClientMessages } from "@/i18n/client-messages";
import type { RawSearchParams } from "@/lib/search-params";

// «Canción por canción» (openspec: add-versus-albums, spec play-hub): todos los que tienen página.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.versus"), description: t("views.versus.description") };
}

async function VersusListPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <TournamentsView view="versus" searchParams={searchParams} />;
}

export default withClientMessages("tournaments/versus/page", VersusListPage);
