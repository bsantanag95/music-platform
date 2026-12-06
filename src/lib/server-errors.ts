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
