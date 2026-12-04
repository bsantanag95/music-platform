import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/with-error-handling";

// Liveness (análisis de escalabilidad, ADR 0067): el proceso está vivo y responde. No toca la base ni servicios
// externos —si la base cae, reiniciar la instancia no lo arregla—; para saber si puede atender, `/api/health/ready`.
export const dynamic = "force-dynamic";

export const GET = withErrorHandling(async () =>
  NextResponse.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } }),
);
