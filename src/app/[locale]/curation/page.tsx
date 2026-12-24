import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CorrectionsSection } from "@/components/catalog-reports/CorrectionsSection";
import { CurationConsole } from "@/components/catalog-reports/CurationConsole";
import { LinkCandidates } from "@/components/catalog-reports/LinkCandidates";
import { withClientMessages } from "@/i18n/client-messages";
import { CorrectionsResponseSchema } from "@/lib/api/schemas/catalog-corrections";
import { CurationReportsResponseSchema } from "@/lib/api/schemas/catalog-reports";
import { requirePagePermission } from "@/services/auth/page-auth";
import { listCorrections } from "@/services/catalog-reports/corrections";
import { listCatalogReports } from "@/services/catalog-reports/curation";
import { listLinkCandidates } from "@/services/catalog/manual-release-linking";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common.curationConsole");
  return { title: t("title") };
}

// Curación de los reportes de datos (openspec: add-catalog-data-reports). Solo `catalog.curate`: quien no lo tiene
// vuelve al inicio.
async function CurationPage() {
  const t = await getTranslations("common.curationConsole");
  const user = await requirePagePermission("catalog.curate");
  const [reports, candidates, corrections] = await Promise.all([
    listCatalogReports(user.id, { status: "pending", page: 1 }),
    listLinkCandidates(user.id),
    listCorrections(user.id, { attention: false, page: 1 }),
  ]);
  const initial = CurationReportsResponseSchema.parse(reports);
  return (
    <main className="flex min-h-screen flex-col items-center gap-6 px-4 py-12">
      <header className="w-full max-w-4xl">
        <h1 className="font-display text-3xl text-paper">{t("title")}</h1>
        <p className="mt-2 font-body text-paper-muted">{t("description")}</p>
      </header>
      <LinkCandidates initial={candidates} />
      <CorrectionsSection initial={CorrectionsResponseSchema.parse(corrections)} />
      <CurationConsole initial={initial} />
    </main>
  );
}

export default withClientMessages("curation/page", CurationPage);
