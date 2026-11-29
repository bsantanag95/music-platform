import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/Skeleton";

// Espeja la página resuelta (openspec: redesign-advanced-search-phase2, design D7): marco de 88rem, breadcrumb, título,
// pestañas y, desde `lg`, la columna de filtros a la izquierda con el campo principal y una lista densa a la derecha.
export default async function AdvancedSearchLoading() {
  const t = await getTranslations("common");

  return (
    <div className="mx-auto flex w-full max-w-[88rem] flex-col gap-8 px-4 pb-16 pt-10 sm:px-8 xl:px-12" aria-busy="true">
      <Skeleton variant="block" className="h-3 w-56" />
      <Skeleton variant="block" className="h-9 w-72" />
      <div className="flex gap-2">
        <Skeleton variant="block" className="h-10 w-28" />
        <Skeleton variant="block" className="h-10 w-28" />
        <Skeleton variant="block" className="h-10 w-28" />
      </div>

      <div className="grid w-full grid-cols-1 gap-y-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-x-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,9fr)] xl:gap-x-12">
        <div className="hidden flex-col gap-3 rounded-lg border border-ink-border p-4 lg:flex">
          {[0, 1, 2].map((section) => (
            <div key={section} className="flex flex-col gap-3 border-b border-ink-border pb-4 last:border-b-0">
              <Skeleton variant="block" className="h-4 w-24" />
              <Skeleton variant="block" className="h-10 w-full" />
            </div>
          ))}
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Skeleton variant="block" className="h-12 w-full" />
          <Skeleton variant="block" ariaLabel={t("loading.search")} className="h-6 w-40" />
          <ul className="flex flex-col divide-y divide-ink-border">
            {[0, 1, 2, 3].map((row) => (
              <li key={row} className="flex gap-3 py-3 first:pt-0">
                <Skeleton variant="disc" className="size-10 shrink-0" />
                <div className="flex flex-1 flex-col gap-2 pt-1">
                  <Skeleton variant="block" className="h-4 w-40" />
                  <Skeleton variant="block" className="h-3 w-24" />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
