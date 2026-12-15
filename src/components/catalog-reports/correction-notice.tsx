import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { CatalogCorrectionTarget } from "@/lib/catalog-corrections";
import { sourceHost } from "@/lib/source-host";
import { isCorrectableEntity, publicCorrections } from "@/services/catalog-reports/corrections";

// Qué datos de una ficha corrigió el equipo y con qué respaldo (openspec: add-protected-catalog-corrections, ADR 0072),
// sin decir quién ni el valor anterior. Quien cura tiene además el acceso para corregir. Se espera en la cabecera en vez
// de montarse como componente asíncrono: sin nada que mostrar devuelve `null` sin consultar.

export async function correctionNotice({
  type,
  row,
  canCurate,
}: {
  type: CatalogCorrectionTarget;
  row: { id: string; mbid: string | null; correctedFields: string[]; type?: string; origin?: string };
  canCurate: boolean;
}): Promise<ReactNode> {
  const corrections = await publicCorrections(type, row);
  const editable = canCurate && isCorrectableEntity(type, row);
  if (corrections.length === 0 && !editable) return null;
  const t = await getTranslations("catalog.corrections");

  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-data text-xs text-paper-muted">
      {corrections.length > 0 && <span>{t("notice")}</span>}
      {corrections.map((item, index) => (
        <span key={item.field} className="flex items-center gap-x-2">
          {index > 0 && <span aria-hidden="true">·</span>}
          <span>
            {t(`fields.${type}.${item.field}`)}{" "}
            <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-paper underline underline-offset-4 hover:text-amber">
              ({sourceHost(item.sourceUrl)})
            </a>
          </span>
        </span>
      ))}
      {editable && (
        <Link href={`/curation/corrections/${type}/${row.id}`} className="inline-flex min-h-10 items-center text-amber underline underline-offset-4">
          {t("edit")}
        </Link>
      )}
    </p>
  );
}

/** Solo el acceso para corregir, para una cabecera que lo pone en su menú y la nota pública aparte (simplify-artist-header). */
export async function correctionEditLink({
  type,
  row,
  canCurate,
}: {
  type: CatalogCorrectionTarget;
  row: { id: string; mbid: string | null; type?: string; origin?: string };
  canCurate: boolean;
}): Promise<ReactNode> {
  if (!canCurate || !isCorrectableEntity(type, row)) return null;
  const t = await getTranslations("catalog.corrections");
  return <Link href={`/curation/corrections/${type}/${row.id}`}>{t("edit")}</Link>;
}
