# ADR 0103 — El idioma de reseñas y comentarios se detecta en el servidor propio

## Estado

Aceptado (2026-12-30).

## Contexto

La interfaz está en español e inglés, pero reseñas y comentarios llegan en cualquier idioma. Se servían con el idioma de la página, y no había dato para
marcarlos, filtrarlos o traducirlos. Ocultar lo que no está en el idioma de quien mira vaciaría páginas y partiría conversaciones; traducir envía textos
de usuarios a un tercero y cuesta por uso.

## Decisión

- **Los idiomas conviven.** El idioma se guarda y se marca; no oculta, filtra ni reordena.
- **Se detecta al escribir, en este servidor,** con `eld` (Apache-2.0, sin dependencias, modelo `extrasmall`), detrás de `detectContentLanguage`.
- **Ante la duda, sin idioma:** mínimo de 20 letras y 4 palabras, resultado fiable y títulos descontados. Un fallo no impide publicar.
- **El autor de una reseña puede elegirlo.** Su elección se guarda como tal y sobrevive a las ediciones.
- **La base exige la forma del código, no la lista,** que vive en la aplicación.

## Alternativas descartadas

- **`franc` y `tinyld`:** en 49 frases de comentario acertaron 31 y 44; `eld`, 48. `franc` es más ligero, pero se equivoca con frases cortas.
- **Un detector propio:** habría que construir y mantener los perfiles de cada idioma.
- **La API del navegador o un servicio externo:** no está en todos los navegadores, o envía el texto fuera.
- **Preguntar siempre el idioma:** fricción en cada comentario.

## Consecuencias

- Más memoria por instancia desde la primera escritura: 57 MB en un proceso vacío y 22 MB en el servidor de producción local, una sola medición de cada
  una; y unos 0,3 s de carga esa vez.
- Muchos comentarios cortos quedan sin idioma; un filtro futuro tendrá que mostrarlos siempre.
- El gallego no se detecta y puede salir como portugués; en una reseña se corrige a mano, en un comentario no.
- El nombre de cada idioma en sí mismo sale de una tabla propia, no del `Intl` del navegador, que no trae datos de todos.
- La muestra de la medición es pequeña y propia. Los casos viven en `src/test/content-language-cases.ts` y crecen con los errores que aparezcan.
