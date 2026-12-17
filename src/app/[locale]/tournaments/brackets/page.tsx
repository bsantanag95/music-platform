import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TournamentsView } from "@/components/play/TournamentsView";
import { withClientMessages } from "@/i18n/client-messages";
import type { RawSearchParams } from "@/lib/search-params";

// Cuadros (openspec: split-play-hub-phase1 y redesign-tournaments-home-phase2, spec play-hub): todos los que tienen página.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.brackets"), description: t("views.brackets.description") };
}

async function BracketsPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <TournamentsView view="brackets" searchParams={searchParams} />;
}

export default withClientMessages("tournaments/brackets/page", BracketsPage);
