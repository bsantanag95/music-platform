import { NextRequest, NextResponse } from "next/server";
import { searchCatalogByType } from "@/services/catalog/search";
import { parseCatalogSearchParams } from "@/services/catalog/search/params";
import { withErrorHandling } from "@/lib/with-error-handling";
import { resolveSession } from "@/services/auth/sessions";
import { withViewerStars } from "@/services/catalog/search/activity";
import { NO_STORE, SEARCH_CACHE_CONTROL } from "@/lib/http/cache-control";

// Búsqueda del catálogo por tipo (openspec: redesign-scoped-search): un tipo
// por solicitud (`type=artist|album|song`), sin ingerir discografía. Sin
// coincidencias es `200` con `results: []`; `q` o `type` inválidos → 400
// VALIDATION_ERROR; MusicBrainz caído sin datos locales → ApiError
// (INTERNAL_ERROR, 502), resuelto por `withErrorHandling`.
//
// Cancelación (openspec: speed-up-quick-actions-search): `req.signal` se aborta cuando
// quien pidió la búsqueda la abandona; la búsqueda deja de encolar requests a MusicBrainz
// y no escribe. Nadie lee la respuesta, así que no se registra como error.
//
// Caché HTTP (`@/lib/http/cache-control`): privada y corta, como las sugerencias. Con MusicBrainz caído
// (`remoteFailed`) la respuesta es parcial y no se cachea, para que el próximo intento la complete.
export const GET = withErrorHandling(async (req: NextRequest) => {
  const params = parseCatalogSearchParams(req.nextUrl.searchParams);
  try {
    const response = await searchCatalogByType(params, req.signal);
    const headers = { "Cache-Control": response.remoteFailed ? NO_STORE : SEARCH_CACHE_CONTROL };
    // Álbumes: la nota propia de quien busca, como en la página (openspec: refine-search-results-phase3).
    if (response.type === "album") {
      const session = await resolveSession();
      return NextResponse.json(
        { ...response, results: await withViewerStars(response.results, session?.user.id ?? null) },
        { headers },
      );
    }
    return NextResponse.json(response, { headers });
  } catch (err) {
    if (req.signal.aborted) return new NextResponse(null, { status: 499 });
    throw err;
  }
});
