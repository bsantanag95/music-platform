import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { safeErrorMessage } from "@/db/errors";
import { isShuttingDown } from "@/lib/shutdown";
import { withErrorHandling } from "@/lib/with-error-handling";

// Readiness (análisis de escalabilidad, ADR 0067): la instancia puede atender peticiones, es decir, llega a la base.
// Un balanceador saca de rotación la instancia que responde 503 y la vuelve a meter cuando responde 200. El tope de
// tiempo es corto a propósito: con el pool agotado, la consulta espera conexión y la instancia también está "no lista".
// Durante el apagado (ADR 0069) responde 503 sin tocar la base, para que el balanceador la saque antes de que cierre.
export const dynamic = "force-dynamic";

const READY_TIMEOUT_MS = 2000;

const NO_STORE = { "Cache-Control": "no-store" };

export const GET = withErrorHandling(async () => {
  if (isShuttingDown()) {
    return NextResponse.json({ status: "shutting_down" }, { status: 503, headers: NO_STORE });
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`sin respuesta de la base en ${READY_TIMEOUT_MS} ms`)), READY_TIMEOUT_MS);
  });
  try {
    await Promise.race([db.execute(sql`SELECT 1`), timeout]);
    return NextResponse.json({ status: "ok", checks: { database: "ok" } }, { headers: NO_STORE });
  } catch (error) {
    console.warn(`[health] no lista: ${safeErrorMessage(error)}`);
    return NextResponse.json({ status: "unavailable", checks: { database: "error" } }, { status: 503, headers: NO_STORE });
  } finally {
    clearTimeout(timer);
  }
});
