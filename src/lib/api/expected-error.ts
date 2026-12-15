import { ApiError } from "./errors";

/**
 * Para el `catch` de una página que responde `notFound()`: deja pasar solo lo que el servicio rechazó a propósito (no existe, es
 * privado, está bloqueado: `ApiError` 4xx) y vuelve a lanzar lo demás. Sin esto, una base caída o lenta respondía «no existe» (404)
 * en vez del error: nadie lo veía en el registro y un buscador podía retirar la página del índice.
 */
export function rethrowUnexpected(error: unknown): void {
  if (error instanceof ApiError && error.status < 500) return;
  throw error;
}
