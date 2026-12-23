/**
 * La inicial de un artista para sus placas sin imagen: la primera letra o dígito del nombre, en mayúscula, saltando los
 * signos del principio ("*NSYNC" → "N", "(sic)" → "S", "'o Zulù" → "O"). Un nombre sin ninguna letra ni dígito ("!!!") da "?".
 * Es el mismo criterio con el que la página del artista calcula sus iniciales (`initialsOf`), de una sola letra.
 */
export function artistInitial(name: string): string {
  const [first] = Array.from(name.trim().replace(/^[^\p{L}\p{N}]+/u, ""));
  return first ? first.toLocaleUpperCase() : "?";
}
