import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CrownedList, CrownedPageSelector, crownedShareRef } from "@/components/play/MostCrowned";
import { ShareAction } from "@/components/share/ShareAction";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { withClientMessages } from "@/i18n/client-messages";
import { enumParam, type RawSearchParams } from "@/lib/search-params";
import { isFamilyKey } from "@/services/genres/families";
import { CROWNED_PAGE_SIZE, CROWNED_TYPES, loadMostCrowned } from "@/services/tournaments/crowned";

// «Los más coronados», completo (openspec: add-most-crowned-ranking, spec play-hub): los 50 primeros del tipo elegido, con Compartir (add-most-crowned-share) y filtro de género (add-crowned-by-genre).

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.play.crowned");
  return { title: t("title"), description: t("description") };
}

async function MostCrownedPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const query = await searchParams;
  // Un género desconocido se ignora (add-crowned-by-genre, design D3).
  const genre = typeof query.genre === "string" && isFamilyKey(query.genre) ? query.genre : undefined;
  const [data, t, tPlay, tCommon] = await Promise.all([
    loadMostCrowned(enumParam(query.type, CROWNED_TYPES), CROWNED_PAGE_SIZE, { withGenres: true, genre }),
    getTranslations("duels.play.crowned"),
    getTranslations("duels.play"),
    getTranslations("common"),
  ]);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:py-10">
      <Breadcrumbs
        items={[
          { label: tCommon("home"), href: "/" },
          { label: tPlay("pageTitle"), href: "/tournaments" },
          { label: t("back"), href: "/tournaments/brackets" },
          { label: t("title") },
        ]}
        action={data && data.rows.length > 0 ? <ShareAction kind="crowned" refId={crownedShareRef(data)} /> : undefined}
      />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl text-paper">{t("title")}</h1>
        <p className="font-body text-sm text-paper-muted">{t("pageDescription")}</p>
      </header>
      {data ? (
        <>
          <CrownedPageSelector data={data} />
          {data.rows.length > 0 ? <CrownedList data={data} /> : <p className="font-body text-sm text-paper-muted">{t("emptyGenre")}</p>}
        </>
      ) : (
        <p className="font-body text-sm text-paper-muted">{t("empty")}</p>
      )}
    </main>
  );
}

export default withClientMessages("tournaments/brackets/crowned/page", MostCrownedPage);
