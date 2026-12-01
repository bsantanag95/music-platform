import { getTranslations } from "next-intl/server";
import { CurationConsole } from "@/components/catalog-reports/CurationConsole";
import { withClientMessages } from "@/i18n/client-messages";
import { CurationReportsResponseSchema } from "@/lib/api/schemas";
import { requirePagePermission } from "@/services/auth/page-auth";
import { listCatalogReports } from "@/services/catalog-reports/curation";

// Curación de los reportes de datos (openspec: add-catalog-data-reports). Solo `catalog.curate`: quien no lo tiene
// vuelve al inicio.
async function CurationPage() {
  const t = await getTranslations("common.curationConsole");
  const user = await requirePagePermission("catalog.curate");
  const initial = CurationReportsResponseSchema.parse(await listCatalogReports(user.id, { status: "pending", page: 1 }));
  return (
    <main className="flex min-h-screen flex-col items-center gap-6 px-4 py-12">
      <header className="w-full max-w-4xl">
        <h1 className="font-display text-3xl text-paper">{t("title")}</h1>
        <p className="mt-2 font-body text-paper-muted">{t("description")}</p>
      </header>
      <CurationConsole initial={initial} />
    </main>
  );
}

export default withClientMessages("curation/page", CurationPage);
