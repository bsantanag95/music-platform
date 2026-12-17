import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TournamentsView } from "@/components/play/TournamentsView";
import { withClientMessages } from "@/i18n/client-messages";
import type { RawSearchParams } from "@/lib/search-params";

// Enfrentamientos (openspec: split-play-hub-phase1 y redesign-tournaments-home-phase2, spec play-hub): todos los duelos directos.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.duels"), description: t("views.duels.description") };
}

async function DuelsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <TournamentsView view="duels" searchParams={searchParams} />;
}

export default withClientMessages("duels/page", DuelsPage);
