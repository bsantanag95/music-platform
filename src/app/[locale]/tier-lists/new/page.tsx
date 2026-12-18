import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GameEditorShell } from "@/components/laminas/GameEditorShell";
import { TierListCreateForm } from "@/components/laminas/TierListCreateForm";
import { withClientMessages } from "@/i18n/client-messages";
import { parseLaminaIntent } from "@/lib/laminas/intent";
import { requirePageUser } from "@/services/auth/page-auth";
import { getTierInspiration } from "@/services/laminas/tiers";

// Editor propio de la tier list (openspec: separate-game-editors, spec game-editors). `?from=<id>` ("Arma la tuya") arranca con los ítems de
// una tier list ajena visible; `getTierInspiration` devuelve `null` si no es de su tipo, no se puede ver o es propia.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("laminas.editors.tier");
  return { title: t("title"), robots: { index: false } };
}

async function NewTierListPage({ searchParams }: { searchParams?: Promise<{ from?: string }> }) {
  const [t, user, query] = await Promise.all([getTranslations("laminas.editors.tier"), requirePageUser(), searchParams]);
  const inspirationId = parseLaminaIntent(query?.from);
  const inspiration = inspirationId ? await getTierInspiration(inspirationId, user.id) : null;
  return (
    <GameEditorShell title={t("title")} description={t("description")}>
      <TierListCreateForm inspiration={inspiration} />
    </GameEditorShell>
  );
}

export default withClientMessages("tier-lists/new/page", NewTierListPage);
