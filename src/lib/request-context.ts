import { AsyncLocalStorage } from "node:async_hooks";

// Contexto de la petición en curso (ADR 0071): el identificador que une todas las líneas de registro de una misma
// petición a la API y que se devuelve en `x-request-id` y en el cuerpo de un 500. Lo abre `withErrorHandling`; cualquier
// `log.*` que corra dentro (servicios, consultas, colas) lo incluye sin que nadie lo pase a mano.
//
// Vive en `globalThis` por el mismo motivo que el registro de métricas: cada paquete de Next tiene su copia del módulo.

export interface RequestContext {
  requestId: string;
  method: string;
  /** Plantilla de la ruta (`/api/catalog/album/[id]`), nunca la URL con sus valores. */
  route: string;
}

const STORAGE_KEY = Symbol.for("music-platform.request-context");

function storage(): AsyncLocalStorage<RequestContext> {
  const holder = globalThis as { [STORAGE_KEY]?: AsyncLocalStorage<RequestContext> };
  holder[STORAGE_KEY] ??= new AsyncLocalStorage<RequestContext>();
  return holder[STORAGE_KEY];
}

export const REQUEST_ID_HEADER = "x-request-id";

/** Lo que se acepta de un proxy: corto y sin caracteres que rompan una línea de registro o una cabecera. */
const VALID_REQUEST_ID = /^[A-Za-z0-9._:-]{8,128}$/;

/**
 * El identificador que trae la petición (lo pone el balanceador o el proxy, y así se puede seguir la petición en sus logs)
 * o uno nuevo. Uno mal formado se ignora: es un dato de correlación, no de seguridad, pero va a los logs.
 */
export function requestIdFrom(headers: Headers): string {
  const incoming = headers.get(REQUEST_ID_HEADER);
  return incoming && VALID_REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
}

export function runWithRequestContext<T>(context: RequestContext, fn: () => T): T {
  return storage().run(context, fn);
}

export function currentRequestContext(): RequestContext | undefined {
  return storage().getStore();
}
