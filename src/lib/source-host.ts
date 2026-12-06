/** El dominio de un enlace de fuente, para decir a dónde lleva; el texto tal cual si no es una URL. */
export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
