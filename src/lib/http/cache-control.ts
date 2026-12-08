// Políticas de `Cache-Control` de las respuestas públicas del catálogo (análisis de caché, 2026-12-01). Las páginas salen
// `private, no-store` porque dependen de la sesión; estas son las APIs que sí admiten caché en el navegador (y en un CDN,
// las públicas).

/** Búsqueda del catálogo: privada (los álbumes llevan la nota de quien busca) y corta, como las sugerencias. */
export const SEARCH_CACHE_CONTROL = "private, max-age=30";

/** Respuesta parcial o que debe reintentarse: no se guarda. */
export const NO_STORE = "no-store";

/**
 * Carátula resuelta: una hora fresca y un día más sirviéndose mientras se revalida (stale-while-revalidate). Moderada a
 * propósito: un retiro a pedido borra la copia del espejo al instante, así que una URL guardada apunta a un objeto que ya
 * no existe; pero un despliegue sin espejo (hotlink a Cover Art Archive) la seguiría mostrando hasta que venza.
 */
export const COVER_RESOLVED_CACHE_CONTROL = "public, max-age=3600, stale-while-revalidate=86400";

/** Carátula retirada: estable mientras siga retirada; una hora, por si se restituye. */
export const COVER_BLOCKED_CACHE_CONTROL = "public, max-age=3600";

/**
 * `Cache-Control` de `GET /api/catalog/release-group/:id/cover`. Sin carátula y sin retiro no se guarda: puede ser un
 * fallo pasajero de Cover Art Archive (que se reintenta en la próxima visita) o una ausencia confirmada, que el servidor
 * ya resuelve sin red durante la ventana de negativos.
 */
export function coverCacheControl(cover: string | null, blocked: boolean): string {
  if (cover) return COVER_RESOLVED_CACHE_CONTROL;
  if (blocked) return COVER_BLOCKED_CACHE_CONTROL;
  return NO_STORE;
}

/**
 * Imagen subida por un usuario (avatar, portada de lista…) en el storage. La clave es un UUID nuevo por subida, así que el
 * contenido de una URL nunca cambia; aun así no es `immutable` de un año como el espejo de carátulas: un borrado o una
 * moderación quita el objeto, y un día acota cuánto puede seguir mostrándolo una caché del navegador o del CDN.
 */
export const USER_UPLOAD_CACHE_CONTROL = "public, max-age=86400";

