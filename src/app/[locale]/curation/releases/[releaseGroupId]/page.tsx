import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ManualReleaseForm } from "@/components/catalog-reports/ManualReleaseForm";
import { LinkPanel, RemovalActions } from "@/components/catalog-reports/ManualReleaseManagement";
import { withClientMessages } from "@/i18n/client-messages";
import { Link } from "@/i18n/navigation";
import { albumHref } from "@/lib/catalog-links";
import { isValidUuid } from "@/lib/validation";
import { requirePagePermission } from "@/services/auth/page-auth";
import { getManualRelease } from "@/services/catalog/manual-releases";

// Editar, vincular, ocultar o borrar un disco cargado a mano (openspec: add-manual-releases). Solo `catalog.curate`.

interface PageProps {
  params: Promise<{ releaseGroupId: string }>;
  /** Identificador de MusicBrainz de una coincidencia, para dejar la vista previa lista. */
  searchParams: Promise<{ source?: string | string[] }>;
}

// Una vez por petición: la usan el título y la página.
const loadRelease = cache(async (releaseGroupId: string) => {
  const user = await requirePagePermission("catalog.curate");
  if (!isValidUuid(releaseGroupId)) notFound();
  const release = await getManualRelease(user.id, releaseGroupId);
  if (!release) notFound();
  return release;
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const release = await loadRelease((await params).releaseGroupId);
  return { title: `${release.title} · ${release.artist.name}` };
}

async function ManualReleasePage({ params, searchParams }: PageProps) {
  const t = await getTranslations("common.curationConsole");
  const { releaseGroupId } = await params;
  const release = await loadRelease(releaseGroupId);
  const { source } = await searchParams;
  const ref = { releaseGroupId, title: release.title, artist: release.artist };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-2xl flex-col gap-10 px-4 py-12">
      <header>
        <h1 className="font-display text-3xl text-paper">{release.title}</h1>
        <p className="mt-2 font-body text-paper-muted">
          {release.artist.name} ·{" "}
          <Link href={albumHref(release.artist.name, release.title, releaseGroupId)} className="text-amber underline underline-offset-4">
            {t("manual.seeRelease")}
          </Link>
        </p>
      </header>

      <section aria-labelledby="link-heading" className="flex flex-col gap-3">
        <h2 id="link-heading" className="font-display text-xl text-paper">
          {t("link.title")}
        </h2>
        <p className="font-body text-sm text-paper-muted">{t("link.description")}</p>
        <LinkPanel {...ref} initialSource={typeof source === "string" ? source : ""} />
      </section>

      <section aria-labelledby="edit-heading" className="flex flex-col gap-3">
        <h2 id="edit-heading" className="font-display text-xl text-paper">
          {t("manual.editTitle")}
        </h2>
        <ManualReleaseForm
          mode="edit"
          releaseGroupId={releaseGroupId}
          artist={release.artist}
          initial={{
            title: release.title,
            releaseType: release.releaseType,
            date: release.date ?? "",
            sourceUrl: release.sourceUrl,
            tracks: release.tracks,
          }}
        />
      </section>

      <section aria-labelledby="removal-heading" className="flex flex-col gap-3 border-t border-ink-border pt-6">
        <h2 id="removal-heading" className="font-display text-xl text-paper">
          {t("removal.title")}
        </h2>
        <RemovalActions {...ref} hidden={release.hidden} />
      </section>
    </main>
  );
}

export default withClientMessages("curation/releases/[releaseGroupId]/page", ManualReleasePage);
