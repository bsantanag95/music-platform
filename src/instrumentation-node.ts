import type { Instrumentation } from "next";
import { trustedProxyHops } from "@/services/auth/client-ip";
import { installProcessMetrics } from "@/lib/process-metrics";
import { installGracefulShutdown, shutdownConfigFromEnv } from "@/lib/graceful-shutdown";
import { log } from "@/lib/log";
import { isAbortedStreamError, recordAbortedStreamRender, recordServerError } from "@/lib/server-errors";

// La parte de `instrumentation.ts` que solo corre en el runtime de Node. Vive aparte porque Next también compila
// `instrumentation.ts` para el runtime edge, que no tiene `node:perf_hooks` ni `node:async_hooks`: `instrumentation.ts`
// la importa solo dentro de `if (process.env.NEXT_RUNTIME === "nodejs")`, que Next resuelve al compilar.

export function registerNode(): void {
  // Rate limiting por IP (docs/02-architecture/auth.md sección 4): en producción hay que decidir cuántos proxies de
  // confianza hay delante (AUTH_TRUSTED_PROXY, 0 si ninguno). Sin esa decisión lanza y el servidor no arranca.
  trustedProxyHops();

  // Métricas del proceso para `/api/metrics` (ADR 0071): memoria, CPU, event loop.
  installProcessMetrics();

  // Drenaje ante SIGTERM (ADR 0069): solo en producción; en `next dev` la señal la usa el propio servidor de desarrollo.
  // Se instala aquí, después de que `next start` registró su manejador, para poder ordenarse respecto de él.
  if (process.env.NODE_ENV === "production") installGracefulShutdown(shutdownConfigFromEnv());
}

export function reportRequestError(...[error, request, context]: Parameters<Instrumentation.onRequestError>): void {
  // Una página abandonada a mitad de la transmisión: se cuenta aparte y sin línea de error, o cada persona que se va antes
  // de que termine de cargar dispararía la alerta de errores de render (`ServerRenderErrors`).
  if (isAbortedStreamError(error)) {
    recordAbortedStreamRender(context.routeType);
    return;
  }
  recordServerError(context.routeType);
  log.error("error del servidor", {
    error,
    method: request.method,
    // La ruta sin la consulta: ahí viajan búsquedas y tokens.
    path: request.path.split("?")[0],
    route: context.routePath,
    routeType: context.routeType,
    routerKind: context.routerKind,
    ...("renderSource" in context && context.renderSource ? { renderSource: context.renderSource } : {}),
  });
}
