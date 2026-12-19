import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GameCreateShell } from "@/components/games/GameCreateShell";
import { LeagueCreateForm } from "@/components/leagues/LeagueCreateForm";
import { withClientMessages } from "@/i18n/client-messages";
import { requirePageUser } from "@/services/auth/page-auth";

// Alta de una liga (openspec: add-tournaments-phase5, spec league-page): con sesión; sin ella, a entrar.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.gameForm.titles");
  return { title: t("league") };
}

async function NewLeaguePage() {
  await requirePageUser();
  return (
    <GameCreateShell kind="league">
      <LeagueCreateForm />
    </GameCreateShell>
  );
}

export default withClientMessages("leagues/new/page", NewLeaguePage);
