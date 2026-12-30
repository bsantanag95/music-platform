/**
 * Atributos del elemento que muestra el texto de una reseña o un comentario (openspec: add-content-language, D6): su idioma real y la dirección de
 * escritura según el propio texto. Sin idioma conocido va `lang=""`, que en HTML declara «idioma desconocido» y evita heredar el de la interfaz.
 */
export function userTextProps(language: string | null): { lang: string; dir: "auto" } {
  return { lang: language ?? "", dir: "auto" };
}
