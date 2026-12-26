import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { EmptyState } from "@/components/ui/EmptyState";
import { CaminoDiscoveryGrid } from "@/components/camino/CaminoDiscoveryGrid";
import { discoverCaminos } from "@/services/camino/discovery";
import { listGenreFamilies } from "@/services/discovery/discovery";
import { AXIS_LABEL_KEY, groupFamiliesByAxis } from "@/services/genres/families";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("camino");
  return { title: t("discoveryTitle") };
}

interface CaminosDiscoveryPageProps {
  searchParams: Promise<{ family?: string; genre?: string; artist?: string }>;
}

// Descubrimiento público de "Listas para completar" (los Caminos y listas con seguimiento) (openspec: add-camino,
// capability camino-discovery): ordenado por conteo de trackeo activo, no
// por guardado simple — vitrina, sin posiciones numeradas ni ranking entre
// usuarios. Filtros por familia de géneros, género (slug, con subgéneros) y
// artista vía querystring (`?family=&genre=&artist=`), para que el resultado
// filtrado sea enlazable (openspec: add-genre-taxonomy).
export default async function CaminosDiscoveryPage({ searchParams }: CaminosDiscoveryPageProps) {
  const { family, genre, artist } = await searchParams;
  const t = await getTranslations("camino");
  const tCommon = await getTranslations("common");
  const tGenres = await getTranslations("catalog.genres");
  const tBlocks = await getTranslations("catalog.explore.genreBlocks");

  const [result, families] = await Promise.all([
    discoverCaminos({ family, genre, artistQuery: artist }, 1, 20),
    listGenreFamilies(),
  ]);

  const hasFilters = Boolean(family || genre || artist);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col items-start gap-8 px-4 py-12">
      <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: t("discoveryTitle") }]} />
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl text-paper">{t("discoveryTitle")}</h1>
      </div>

      <form method="get" className="flex w-full flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className="font-data text-xs text-paper-muted">{t("filterGenreLabel")}</span>
          <select
            name="family"
            defaultValue={family ?? ""}
            className="rounded border border-ink-border bg-ink px-3 py-2 font-data text-sm text-paper"
          >
            <option value="">{t("filterAll")}</option>
            {groupFamiliesByAxis(families, (bucket) => bucket.key).map(({ axis, items }) => (
              <optgroup key={axis} label={tBlocks(AXIS_LABEL_KEY[axis])}>
                {items.map((bucket) => (
                  <option key={bucket.key} value={bucket.key}>
                    {tGenres(`families.${bucket.key}`)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          {/* Un enlace por género (?genre=<slug>) se conserva al volver a filtrar. */}
          {genre ? <input type="hidden" name="genre" value={genre} /> : null}
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-data text-xs text-paper-muted">{t("filterArtistLabel")}</span>
          <input
            type="text"
            name="artist"
            defaultValue={artist ?? ""}
            className="rounded border border-ink-border bg-ink px-3 py-2 font-data text-sm text-paper"
          />
        </label>
        <button
          type="submit"
          className="rounded border border-ink-border px-3 py-2 font-data text-sm text-paper transition-colors hover:border-amber"
        >
          {t("applyFilters")}
        </button>
        {hasFilters ? (
          <Link
            href="/caminos"
            className="font-data text-xs text-paper-muted underline decoration-dotted hover:text-paper"
          >
            {t("clearFilters")}
          </Link>
        ) : null}
      </form>

      {result.caminos.length === 0 ? (
        <EmptyState
          title={hasFilters ? t("noResultsTitle") : t("discoveryTitle")}
          description={hasFilters ? t("noResultsDescription") : t("discoveryEmpty")}
        />
      ) : (
        <CaminoDiscoveryGrid caminos={result.caminos} />
      )}
    </main>
  );
}
