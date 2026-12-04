import { getTranslations } from "next-intl/server";
import { Skeleton } from "@/components/ui/Skeleton";

// Esqueleto de los resultados de /search y /search/advanced mientras la sección del tipo hace su primera consulta. Va en un
// `<Suspense>` dentro de la página, no en un `loading.tsx` de la ruta: con un `loading.tsx`, Next 15 resuelve las búsquedas
// en la misma ruta con un prefetch «aliased» y la navegación podía quedar colgada para siempre (ADR 0068). Espeja el ritmo
// de la página resuelta: en la rápida, pestañas arriba y, desde `lg`, resultados en 8 columnas con la lateral a la derecha
// (redesign-search-phase1); en la avanzada, solo la lista densa de la columna de resultados (redesign-advanced-search-phase2).
export async function SearchResultsSkeleton({ variant }: { variant: "quick" | "advanced" }) {
  const t = await getTranslations("common");

  if (variant === "advanced") {
    return (
      <div className="flex min-w-0 flex-col gap-5" aria-busy="true">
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
    );
  }

  return (
    <div
      className="grid w-full grid-cols-1 gap-y-6 lg:grid-cols-12 lg:gap-x-12 lg:gap-y-8 xl:gap-x-16"
      aria-busy="true"
    >
      <div className="flex gap-2 lg:col-span-12">
        <Skeleton variant="block" ariaLabel={t("loading.search")} className="h-10 w-28 rounded-full" />
        <Skeleton variant="block" className="h-10 w-24 rounded-full" />
        <Skeleton variant="block" className="h-10 w-28 rounded-full" />
      </div>
      <Skeleton variant="block" className="hidden h-48 lg:col-span-4 lg:col-start-9 lg:row-start-2 lg:block" />
      <ul className="flex flex-col divide-y divide-ink-border lg:col-span-8 lg:col-start-1 lg:row-start-2">
        {[0, 1, 2, 3, 4].map((row) => (
          <li key={row} className="flex gap-3 py-3 first:pt-0">
            <Skeleton variant="disc" className="size-12 shrink-0" />
            <div className="flex flex-1 flex-col gap-2 pt-1">
              <Skeleton variant="block" className="h-4 w-48" />
              <Skeleton variant="block" className="h-3 w-28" />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
