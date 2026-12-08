import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { listShelfArtists } from "@/services/onboarding/shelf-artists";

// GET: los artistas principales de los álbumes favoritos de la persona que aún no sigue, para «De tu
// estantería» en el paso 2 de la bienvenida (openspec: redesign-welcome-phase3). Solo lecturas locales.
export const GET = withErrorHandling(async () => {
  const user = await requireUser();
  const artists = await listShelfArtists(user.id);
  return NextResponse.json({ artists }, { headers: { "Cache-Control": "private, no-store" } });
});
