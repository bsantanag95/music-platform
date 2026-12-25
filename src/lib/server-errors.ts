import { defineCounter } from "./metrics";

// Errores del servidor que capturó `onRequestError` (`src/instrumentation.ts`, ADR 0071): páginas, server components,
// server actions. Los de la API cuentan en `http_server_requests_total{status="500"}`.

const serverErrors = defineCounter(
  "app_server_errors_total",
  "Errores no atrapados al renderizar o en server actions, por tipo de ruta (render, route, action, middleware).",
);

export function recordServerError(routeType: string): void {
  serverErrors.inc({ route_type: routeType });
}

// Una página que transmite por partes (búsqueda, artista, disco, canción) y que la persona abandona antes del final:
// Next sigue escribiendo en el `TransformStream` de la respuesta ya cerrada y Node lanza este `TypeError` desde
// `node:internal/webstreams/transformstream`. Next solo reconoce como aborto los `AbortError`, así que este llega a
// `onRequestError` como si fuera un fallo del render. Reproducido con Next 15.5.29 y 15.5.31 en Node 24 y 25: solo
// aparece al cortar la lectura a mitad, nunca con la respuesta leída entera (docs/06-operations/observability.md).
const ABORTED_STREAM_MESSAGE = "controller[kState].transformAlgorithm is not a function";

const abortedRenders = defineCounter(
  "app_aborted_stream_renders_total",
  "Páginas que el cliente dejó de leer mientras se transmitían: no son errores del servidor, por tipo de ruta.",
);

/** El cliente cortó una respuesta que aún se transmitía; no es un fallo del render. */
export function isAbortedStreamError(error: unknown): boolean {
  return error instanceof TypeError && error.message === ABORTED_STREAM_MESSAGE;
}

export function recordAbortedStreamRender(routeType: string): void {
  abortedRenders.inc({ route_type: routeType });
}
