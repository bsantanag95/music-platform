import type { z } from "zod";
import { ApiError } from "./errors";
import { readApiErrorBody } from "./error-codes";
import { isLazySchema, type LazySchema } from "./lazy-schemas";

/**
 * Error tipado que todo componente puede capturar y mapear a un mensaje
 * propio del frontend usando `.code` — nunca se muestra `.message` directo
 * en la UI (ver docs/02-architecture/frontend-plan/03-best-practices.md).
 */
export { ApiError } from "./errors";

/**
 * Wrapper de fetch tipado. Parsea la respuesta contra el schema zod
 * provisto; si la respuesta no es 2xx, intenta parsear el shape de error
 * estándar (`{ error, code }`) y lanza un ApiError. Si ni siquiera el
 * error tiene esa forma (ej. el servidor cayó antes de responder JSON),
 * cae a INTERNAL_ERROR en vez de propagar un error sin tipar.
 */
/**
 * Un cuerpo de texto sin `Content-Type` sale como `text/plain`, que la API rechaza (`readJsonBody` exige JSON contra el
 * CSRF). Todo cuerpo de texto que manda `apiFetch` es JSON, así que lo declara si el llamador no lo hizo.
 */
function withJsonContentType(init: RequestInit | undefined): RequestInit | undefined {
  if (typeof init?.body !== "string") return init;
  const headers = new Headers(init.headers);
  if (!headers.has("content-type")) headers.set("Content-Type", "application/json");
  return { ...init, headers };
}

export async function apiFetch<T>(
  path: string,
  schema: z.ZodType<T> | LazySchema<T>,
  init?: RequestInit,
): Promise<T> {
  // Un esquema diferido (`lazySchemas`) se pide en paralelo con la petición: la primera llamada no espera dos idas.
  const schemaReady = isLazySchema<T>(schema) ? schema.load() : Promise.resolve(schema);
  // Si la respuesta es un error no se usa el esquema: sin esto, un fallo al cargarlo quedaría como rechazo sin atender.
  schemaReady.catch(() => {});
  const res = await fetch(path, withJsonContentType(init));
  const json: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    // Sin zod a propósito: este módulo carga en todas las páginas (docs/06-operations/frontend-performance.md).
    const apiError = readApiErrorBody(json);
    if (apiError) throw new ApiError(apiError.code, res.status, apiError.error);
    throw new ApiError("INTERNAL_ERROR", res.status, "Error inesperado del servidor");
  }

  const parsed = (await schemaReady).safeParse(json);
  if (!parsed.success) {
    throw new ApiError(
      "INTERNAL_ERROR",
      res.status,
      "La respuesta del servidor no tiene la forma esperada",
    );
  }

  return parsed.data;
}
