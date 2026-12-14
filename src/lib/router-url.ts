// Cambios de la URL sin navegar (filtros, parámetros de un solo uso) que el router de Next tiene que conocer.
//
// Next envuelve `history.replaceState`. Si el estado recibido trae su marca (`__NA`, como la trae `history.state`), toma la
// llamada como propia, no actualiza su URL canónica y repone la anterior en su próxima actualización (`router.refresh()`,
// una Server Action…). Con `null` copia su estado interno y sincroniza el router, sin pedir nada al servidor.

/** Reemplaza la URL de la entrada actual del historial. Durante el montaje va dentro de `afterRouterMount`. */
export function replaceUrl(url: string): void {
  window.history.replaceState(null, "", url);
}

/** Reemplaza solo el query; no hace nada si ya es el mismo. */
export function replaceSearchParams(params: URLSearchParams): void {
  const query = params.toString();
  if (query === new URLSearchParams(window.location.search).toString()) return;
  replaceUrl(`${window.location.pathname}${query ? `?${query}` : ""}`);
}

/**
 * Para escribir la URL desde un efecto que corre al montar: Next instala su `replaceState` en un efecto posterior al de los
 * hijos, y una escritura anterior deja la entrada sin el estado que Next necesita para atrás y adelante. Devuelve la limpieza
 * del efecto.
 */
export function afterRouterMount(task: () => void): () => void {
  const id = window.setTimeout(task, 0);
  return () => window.clearTimeout(id);
}
