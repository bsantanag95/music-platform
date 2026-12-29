import { NextRequest, NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { listCrossAlbums } from "@/services/discovery/cross";

// Discos de un cruce de género y década de la portada de Explorar (openspec: redesign-explore-cross-phase1). Sin sesión: la selección es la
// misma para todas las personas.
export const GET = withErrorHandling(async (request: NextRequest) => {
  const params = new URL(request.url).searchParams;
  return NextResponse.json({ albums: await listCrossAlbums(params.get("sound"), params.get("decade")) });
});
