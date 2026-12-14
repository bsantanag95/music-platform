import { getTranslations } from "next-intl/server";
import { requirePageUser } from "@/services/auth/page-auth";
import { listOwnCollection } from "@/services/collection/collection";
import { listOwnWanted } from "@/services/collection/wanted";
import { parseCollectionFilters } from "@/lib/api/collection-filters";
import { CollectionShelf } from "@/components/collection/CollectionShelf";
import { AddCopyButton } from "@/components/collection/AddCopyButton";
import { ShareAction } from "@/components/share/ShareAction";
import { withClientMessages } from "@/i18n/client-messages";

type SearchParams = Record<string, string | string[] | undefined>;

function toURLSearchParams(searchParams: SearchParams): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (typeof value === "string" && value) params.set(key, value);
  }
  return params;
}

async function CollectionPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const t = await getTranslations("collection");
  const user = await requirePageUser();
  const params = toURLSearchParams(await searchParams);
  const filters = parseCollectionFilters(params);

  // Las dos listas con la misma búsqueda; lo buscado solo admite el orden alfabético y la recencia.
  const [initial, initialWanted] = await Promise.all([
    listOwnCollection(user.id, 1, 20, filters),
    listOwnWanted(user.id, 1, 20, { q: filters.q, sort: filters.sort === "alpha" ? "alpha" : undefined }),
  ]);

  return (
    // Ancho amplio, como Valoraciones, y título a la izquierda como las demás páginas propias.
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h1 className="font-display text-2xl text-paper">{t("title")}</h1>
          <p className="font-body text-sm text-paper-muted">{t("description")}</p>
        </div>
        <div className="flex items-center gap-3">
          <ShareAction kind="user_collection" refId={user.id} />
          <AddCopyButton />
        </div>
      </header>

      <CollectionShelf
        initial={initial}
        initialWanted={initialWanted}
        initialFilters={filters}
        openWanted={params.get("tab") === "wanted"}
      />
    </main>
  );
}

export default withClientMessages("me/collection/page", CollectionPage);
