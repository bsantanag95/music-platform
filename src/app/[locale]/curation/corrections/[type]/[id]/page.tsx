import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CorrectionEditor, type HandledReport } from "@/components/catalog-reports/CorrectionEditor";
import { withClientMessages } from "@/i18n/client-messages";
import { Link } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/errors";
import { CorrectionTargetResponseSchema } from "@/lib/api/schemas/catalog-corrections";
import { CATALOG_CORRECTION_TARGETS, type CatalogCorrectionTarget } from "@/lib/catalog-corrections";
import { albumHref, artistHref, songHref } from "@/lib/catalog-links";
import { isValidUuid } from "@/lib/validation";
import { requirePagePermission } from "@/services/auth/page-auth";
import { getCorrectionTarget, reportForCorrection } from "@/services/catalog-reports/corrections";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common.curationConsole.editor");
  return { title: t("title") };
}

// Corregir los datos de una ficha (openspec: add-protected-catalog-corrections). Solo `catalog.curate`.

interface PageProps {
  params: Promise<{ type: string; id: string }>;
  /** El reporte desde el que se llegó: se cierra al guardar uno de los datos que cubre. */
  searchParams: Promise<{ report?: string | string[] }>;
}

const isTarget = (type: string): type is CatalogCorrectionTarget => (CATALOG_CORRECTION_TARGETS as readonly string[]).includes(type);

async function CorrectionsPage({ params, searchParams }: PageProps) {
  const t = await getTranslations("common.curationConsole.editor");
  const user = await requirePagePermission("catalog.curate");
  const { type, id } = await params;
  if (!isTarget(type) || !isValidUuid(id)) notFound();
  const ref = { type, id };

  let target;
  try {
    target = CorrectionTargetResponseSchema.parse(await getCorrectionTarget(user.id, ref));
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 404) notFound();
    if (error.code !== "CATALOG_CORRECTION_UNAVAILABLE") throw error;
    return (
      <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-4 px-4 py-12">
        <h1 className="font-display text-3xl text-paper">{t("title")}</h1>
        <p className="font-body text-paper-muted">{t("unavailable")}</p>
        <Link href="/curation" className="text-amber underline underline-offset-4">
          {(await getTranslations("common.curationConsole"))("title")}
        </Link>
      </main>
    );
  }

  const { report: reportParam } = await searchParams;
  const found = typeof reportParam === "string" && isValidUuid(reportParam) ? await reportForCorrection(user.id, reportParam, ref) : null;
  let report: HandledReport | null = null;
  if (found) {
    const tFields = await getTranslations("catalog.report.fields");
    report = { ...found, fieldLabel: tFields(`${type}.${found.field}`) };
  }

  const { name } = target.target;
  const artistName = target.targetArtist?.name ?? null;
  const href = type === "artist" ? artistHref(name, id) : type === "release_group" ? albumHref(artistName, name, id) : songHref(artistName, name, id);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-6 px-4 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl text-paper">{t("title")}</h1>
        <p className="font-body text-paper-muted">
          <span className="text-paper">{name}</span>
          {artistName ? ` · ${artistName}` : ""} ·{" "}
          <Link href={href} className="text-amber underline underline-offset-4">
            {t("seeEntry")}
          </Link>
        </p>
        <p className="font-data text-xs">
          <Link href="/curation" className="text-paper-muted underline underline-offset-4 hover:text-amber">
            {(await getTranslations("common.curationConsole"))("title")}
          </Link>
        </p>
      </header>
      <CorrectionEditor initial={target} report={report} />
    </main>
  );
}

export default withClientMessages("curation/corrections/[type]/[id]/page", CorrectionsPage);
