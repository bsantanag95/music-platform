import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TournamentsView } from "@/components/play/TournamentsView";
import { withClientMessages } from "@/i18n/client-messages";
import type { RawSearchParams } from "@/lib/search-params";

// En vivo (openspec: split-play-hub-phase1 y redesign-tournaments-home-phase2, spec live-tournament-page): los que se votan ahora; los
// próximos y los terminados, con el filtro de estado.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play");
  return { title: t("tabs.live"), description: t("views.live.description") };
}

async function LivePage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  return <TournamentsView view="live" searchParams={searchParams} />;
}

export default withClientMessages("live/page", LivePage);
