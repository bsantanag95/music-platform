import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

// Procedencia de un disco cargado a mano (openspec: add-manual-releases, ADR 0066): se dice que lo agregó el equipo y de
// dónde salen sus datos, sin nombrar a la persona. Quien cura tiene además el enlace para editarlo o vincularlo.

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export async function ManualReleaseNotice({
  releaseGroupId,
  sourceUrl,
  canCurate,
}: {
  releaseGroupId: string;
  sourceUrl: string;
  canCurate: boolean;
}) {
  const t = await getTranslations("catalog.album.manual");
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 font-data text-xs text-paper-muted">
      <span>{t("addedByTeam")}</span>
      <span aria-hidden="true">·</span>
      <span>
        {t("source")}{" "}
        <a href={sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="text-paper underline underline-offset-4 hover:text-amber">
          {hostOf(sourceUrl)}
        </a>
      </span>
      {canCurate ? (
        <Link href={`/curation/releases/${releaseGroupId}`} className="text-amber underline underline-offset-4">
          {t("edit")}
        </Link>
      ) : null}
    </p>
  );
}
