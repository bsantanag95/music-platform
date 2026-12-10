import { NextRequest, NextResponse } from "next/server";
import { log } from "@/lib/log";
import { isValidUuid } from "@/lib/validation";
import { isBotUserAgent } from "@/lib/watch-links";
import { withErrorHandling } from "@/lib/with-error-handling";
import { countWatchClick, findVisibleWatchLinkUrl } from "@/services/catalog/watch-links";

// Salida a un proveedor de "Dónde verlo" (openspec: add-concert-videos-phase1, capability `watch-links`): redirige a la URL
// guardada del enlace y suma un clic agregado por enlace y día. Solo acepta el id de un enlace visible: la URL de destino
// nunca viene del pedido, así que no es un redirector abierto. No guarda usuario, IP, agente ni cookie.
export const GET = withErrorHandling(async (request: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  if (!isValidUuid(id)) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  const url = await findVisibleWatchLinkUrl(id);
  if (!url) return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });

  if (!isBotUserAgent(request.headers.get("user-agent"))) {
    // Contar no debe impedir la salida: si falla, se registra y se redirige igual.
    try {
      await countWatchClick(id);
    } catch (error) {
      log.warn("[watch-links] no se pudo contar el clic", { error });
    }
  }
  return new NextResponse(null, { status: 302, headers: { Location: url, "Cache-Control": "no-store" } });
});
