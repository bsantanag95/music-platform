import { NextResponse, type NextRequest } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";
import { renderMetrics } from "@/lib/metrics";
import { metricsAccess } from "@/lib/metrics-auth";

// Métricas en formato de texto de Prometheus (ADR 0071, docs/06-operations/observability.md): las lee un Prometheus o un
// agente compatible cada 15–60 s. Son las de esta instancia: con varias, el recolector lee cada una por separado.
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async (request: NextRequest) => {
  const access = metricsAccess(request.headers.get("authorization"), process.env.METRICS_TOKEN);
  if (access === "disabled") return new NextResponse(null, { status: 404 });
  if (access === "denied") {
    return new NextResponse(null, { status: 401, headers: { "WWW-Authenticate": 'Bearer realm="metrics"' } });
  }
  return new NextResponse(renderMetrics(), {
    headers: { "Content-Type": "text/plain; version=0.0.4; charset=utf-8", "Cache-Control": "no-store" },
  });
});
