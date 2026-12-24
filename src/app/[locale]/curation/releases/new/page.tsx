import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ManualReleaseForm } from "@/components/catalog-reports/ManualReleaseForm";
import { withClientMessages } from "@/i18n/client-messages";
import { isValidUuid } from "@/lib/validation";
import { requirePagePermission } from "@/services/auth/page-auth";
import { getManualReleaseDraft } from "@/services/catalog/manual-releases";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common.curationConsole.manual");
  return { title: t("newTitle") };
}

// Cargar un disco a mano (openspec: add-manual-releases). Desde la discografía de un artista (`?artist=`) o desde un
// "Falta un disco" (`&report=`), con sus datos ya puestos. Solo `catalog.curate`.

interface PageProps {
  searchParams: Promise<{ artist?: string | string[]; report?: string | string[] }>;
}

const uuidOf = (value: string | string[] | undefined) => (typeof value === "string" && isValidUuid(value) ? value : null);

async function NewManualReleasePage({ searchParams }: PageProps) {
  const t = await getTranslations("common.curationConsole.manual");
  const user = await requirePagePermission("catalog.curate");
  const query = await searchParams;
  const artistId = uuidOf(query.artist);
  if (!artistId) notFound();
  const draft = await getManualReleaseDraft(user.id, artistId, uuidOf(query.report));
  if (!draft) notFound();

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 px-4 py-12">
      <header>
        <h1 className="font-display text-3xl text-paper">{t("newTitle")}</h1>
        <p className="mt-2 font-body text-paper-muted">{t("newDescription", { name: draft.artist.name })}</p>
      </header>
      <ManualReleaseForm mode="create" artist={draft.artist} reportId={draft.reportId} initial={draft.initial} />
    </main>
  );
}

export default withClientMessages("curation/releases/new/page", NewManualReleasePage);
