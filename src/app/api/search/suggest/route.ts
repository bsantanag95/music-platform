import { NextRequest, NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { withErrorHandling } from "@/lib/with-error-handling";
import type { ReleaseGroupCategoryValue } from "@/services/catalog/ingest-release-group";
import { CATEGORY_VALUES } from "@/services/catalog/search/filters";
import { SEARCH_TYPES } from "@/services/catalog/search/params";
import { suggest } from "@/services/catalog/search/suggest";
import type { SearchType } from "@/services/catalog/search/types";

// Sugerencias del buscador mientras se escribe (openspec: redesign-scoped-search,
// capacidad search-typeahead). Solo lecturas locales — nunca MusicBrainz — y
// fuera de /api/catalog porque también sugiere usuarios. Una consulta de
// menos de 2 caracteres responde `{ suggestions: [] }`.
export const GET = withErrorHandling(async (req: NextRequest) => {
  const params = req.nextUrl.searchParams;
  const type = params.get("type");
  if (!type || !(SEARCH_TYPES as readonly string[]).includes(type)) {
    throw new ApiError("VALIDATION_ERROR", 400, "El parámetro type debe ser artist, album, song o user");
  }
  // `category` solo acota Álbumes (la bienvenida pide solo de estudio, redesign-welcome-phase1).
  const category = params.get("category");
  if (category !== null && (type !== "album" || !(CATEGORY_VALUES as readonly string[]).includes(category))) {
    throw new ApiError(
      "VALIDATION_ERROR",
      400,
      "El parámetro category solo vale con type=album y debe ser studio, single_ep, compilation o live_other",
    );
  }
  const suggestions = await suggest(type as SearchType, params.get("q") ?? "", {
    category: (category as ReleaseGroupCategoryValue | null) ?? undefined,
  });
  return NextResponse.json(
    { suggestions },
    { headers: { "Cache-Control": "private, max-age=30" } },
  );
});
