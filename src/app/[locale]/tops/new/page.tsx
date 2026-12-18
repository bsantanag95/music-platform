import type { Metadata } from "next";
import { getTimeZone, getTranslations } from "next-intl/server";
import { GameEditorShell } from "@/components/laminas/GameEditorShell";
import { LaminaCreateForm } from "@/components/laminas/LaminaCreateForm";
import { withClientMessages } from "@/i18n/client-messages";
import { parseLaminaIntent } from "@/lib/laminas/intent";
import { requirePageUser } from "@/services/auth/page-auth";
import { getLaminaInspiration } from "@/services/laminas/laminas";
import { currentYearIn } from "@/services/laminas/year";

// Editor propio del Top N (openspec: separate-game-editors, spec game-editors). `?from=<id>` ("Arma la tuya") preselecciona el formato y el tipo
// de un Top ajeno visible; `getLaminaInspiration` devuelve `null` si no es de su tipo, no se puede ver o es propio.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("laminas.editors.top");
  return { title: t("title"), robots: { index: false } };
}

async function NewTopPage({ searchParams }: { searchParams?: Promise<{ from?: string }> }) {
  const [t, user, query, timeZone] = await Promise.all([getTranslations("laminas.editors.top"), requirePageUser(), searchParams, getTimeZone()]);
  const inspirationId = parseLaminaIntent(query?.from);
  const inspiration = inspirationId ? await getLaminaInspiration(inspirationId, user.id) : null;
  return (
    <GameEditorShell title={t("title")} description={t("description")}>
      <LaminaCreateForm currentYear={currentYearIn(timeZone)} inspiration={inspiration} />
    </GameEditorShell>
  );
}

export default withClientMessages("tops/new/page", NewTopPage);
