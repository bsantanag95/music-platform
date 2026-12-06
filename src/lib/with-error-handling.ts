import { NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { assertSameOrigin } from "@/lib/http/same-origin";
import { log } from "@/lib/log";
import { defineCounter, defineHistogram } from "@/lib/metrics";
import { REQUEST_ID_HEADER, requestIdFrom, runWithRequestContext } from "@/lib/request-context";

/**
 * Envuelve un route handler para capturar errores no controlados (ej.
 * MusicBrainz caído, timeout de red, error de base de datos) y devolver
 * el shape de error estándar (docs/04-api/errors.md) en vez de que
 * Next.js devuelva un 500 sin body consistente.
 *
 * Además (ADR 0071) es el punto de observabilidad de la API: abre el contexto de la petición (`requestId`, que vuelve en
 * `x-request-id` y en el cuerpo de un 500 como código de referencia), deja una línea de registro por petición con su
 * duración y alimenta las métricas de latencia y errores por plantilla de ruta.
 */

const requests = defineCounter("http_server_requests_total", "Peticiones a la API por método, plantilla de ruta y estado.");
const duration = defineHistogram(
  "http_server_request_duration_seconds",
  "Duración de las peticiones a la API, por método y plantilla de ruta.",
);

/** Una petición que tarda más que esto deja una advertencia. `LOG_SLOW_REQUEST_MS` lo cambia. */
const DEFAULT_SLOW_REQUEST_MS = 1_000;

function slowRequestMs(): number {
  const configured = Number(process.env.LOG_SLOW_REQUEST_MS);
  return Number.isFinite(configured) && configured > 0 ? configured : DEFAULT_SLOW_REQUEST_MS;
}

/** Rutas que consulta una máquina cada pocos segundos: sin línea de acceso (sí la de error o lentitud). */
const QUIET_ROUTE = /^\/api\/(health|metrics)(\/|$)/;

/** Segmentos que no deberían quedar en una plantilla: ids, números, tokens. */
const OPAQUE_SEGMENT = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+|[A-Za-z0-9_-]{24,})$/i;

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

/**
 * La plantilla de la ruta (`/api/catalog/album/[id]`) a partir de la URL y de los `params` que Next pasa al handler. Va
 * en las etiquetas de las métricas y en los logs: con la URL tal cual, cada álbum sería una serie distinta.
 */
export async function routeTemplate(pathname: string, context: unknown): Promise<string> {
  const segments = pathname.split("/");
  const replaced = new Set<number>();
  let params: unknown;
  if (context && typeof context === "object" && "params" in context) {
    try {
      params = await (context as { params: unknown }).params;
    } catch {
      params = undefined;
    }
  }
  if (params && typeof params === "object") {
    for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
      if (Array.isArray(value)) {
        // Catch-all: los segmentos consecutivos que forman el valor se vuelven uno solo.
        const parts = value.map(String);
        for (let start = 1; start + parts.length <= segments.length; start++) {
          if (parts.every((part, offset) => !replaced.has(start + offset) && decode(segments[start + offset] ?? "") === part)) {
            segments.splice(start, parts.length, `[...${key}]`);
            replaced.add(start);
            break;
          }
        }
      } else if (typeof value === "string") {
        const index = segments.findIndex((segment, position) => !replaced.has(position) && position > 0 && decode(segment) === value);
        if (index > 0) {
          segments[index] = `[${key}]`;
          replaced.add(index);
        }
      }
    }
  }
  // Red de seguridad: un id que no se pudo atribuir a un parámetro no entra en las etiquetas.
  return segments.map((segment, index) => (!replaced.has(index) && OPAQUE_SEGMENT.test(segment) ? "[?]" : segment)).join("/");
}

/** Devuelve la respuesta con `x-request-id`. Algunas respuestas (`Response.redirect`) traen cabeceras inmutables. */
function withRequestId(response: Response, requestId: string): Response {
  try {
    response.headers.set(REQUEST_ID_HEADER, requestId);
    return response;
  } catch {
    const copy = new Response(response.body, response);
    copy.headers.set(REQUEST_ID_HEADER, requestId);
    return copy;
  }
}

export function withErrorHandling<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
) {
  return async (...args: Args): Promise<Response> => {
    const request = args[0] instanceof Request ? args[0] : undefined;
    if (!request) return handle(handler, args, undefined);

    const startedAt = performance.now();
    const requestId = requestIdFrom(request.headers);
    const pathname = new URL(request.url).pathname;
    const route = await routeTemplate(pathname, args[1]);
    const context = { requestId, method: request.method, route };

    return runWithRequestContext(context, async () => {
      const response = await handle(handler, args, requestId);
      const elapsedMs = performance.now() - startedAt;
      // La ruta de métricas no se mide a sí misma: cada lectura movería lo que está leyendo.
      if (route !== "/api/metrics") {
        requests.inc({ method: request.method, route, status: String(response.status) });
        duration.observe({ method: request.method, route }, elapsedMs / 1000);
      }
      const fields = { status: response.status, durationMs: Math.round(elapsedMs) };
      if (elapsedMs >= slowRequestMs()) log.warn("petición lenta", fields);
      else if (!QUIET_ROUTE.test(route)) log.info("petición", fields);
      return withRequestId(response, requestId);
    });
  };
}

async function handle<Args extends unknown[]>(
  handler: (...args: Args) => Promise<Response>,
  args: Args,
  requestId: string | undefined,
): Promise<Response> {
  try {
    // CSRF: una mutación tiene que venir del propio origen (`same-origin.ts`). Cubre todas las rutas de la API.
    if (args[0] instanceof Request) assertSameOrigin(args[0]);
    return await handler(...args);
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status },
      );
    }
    log.error("error no controlado en route handler", { error: err });
    // `requestId` es el código de referencia de un 500 (docs/04-api/errors.md): con él se encuentra la línea de arriba.
    return NextResponse.json(
      requestId
        ? { error: "Error interno del servidor", code: "INTERNAL_ERROR", requestId }
        : { error: "Error interno del servidor", code: "INTERNAL_ERROR" },
      { status: 500 },
    );
  }
}
