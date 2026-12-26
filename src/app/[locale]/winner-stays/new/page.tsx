import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GameCreateShell } from "@/components/games/GameCreateShell";
import { BracketCreateForm } from "@/components/laminas/BracketCreateForm";
import { withClientMessages } from "@/i18n/client-messages";
import { requirePageUser } from "@/services/auth/page-auth";

// Alta de «El que gana sigue» (openspec: add-winner-stays-format, spec winner-stays): el formulario del cuadro con el orden de entrada.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.gameForm.titles");
  return { title: t("winnerStays"), robots: { index: false } };
}

async function NewWinnerStaysPage() {
  const [tAwards] = await Promise.all([getTranslations("awards"), requirePageUser()]);
  return (
    <GameCreateShell kind="winnerStays">
      <BracketCreateForm game="winnerStays" awardNames={tAwards.raw("names") as Record<string, string>} />
    </GameCreateShell>
  );
}

export default withClientMessages("winner-stays/new/page", NewWinnerStaysPage);
