## Why

En reseñas y comentarios conviven español, inglés, portugués, italiano y otros idiomas, y la plataforma no guarda en cuál está cada texto. Todo se sirve
con el idioma de la interfaz (`<html lang>`), así que un lector de pantalla puede leer un comentario en portugués con pronunciación española, y no hay
dato con el que filtrar o traducir más adelante. Guardarlo antes del lanzamiento evita clasificar después todo lo ya publicado.

## Goals

- Guardar el idioma de cada reseña y comentario (respuestas y comentarios de duelos incluidos), o «desconocido» cuando no se puede saber.
- Detectarlo en el servidor propio, sin enviar el texto a terceros.
- Que quien escribe una reseña pueda corregirlo.
- Marcar cada texto con su idioma real y mostrar una etiqueta discreta cuando difiere del de la interfaz.

## Non-Goals

- Filtrar, ordenar u ocultar contenido por idioma.
- Traducir contenido, o enlazar a un traductor.
- Preferencia de «idiomas que leo» en la cuenta.
- Corregir el idioma de un comentario a mano.
- Idioma de otros textos de usuario: listas, bio, notas del diario, torneos.
- Añadir idiomas a la interfaz, que sigue en español e inglés.

## What Changes

- `review` y `comment` guardan un `language` opcional; `review` guarda además si lo detectó el sistema o lo eligió su autor.
- Al publicar o editar el texto, el servidor detecta el idioma. Un texto corto o dudoso queda como desconocido; nunca bloquea ni hace fallar la publicación.
- El formulario de reseña suma un selector «Idioma de la reseña», con «Detectar automáticamente» por defecto.
- Los textos llevan `lang` y `dir="auto"` en todas las superficies donde se muestran.
- Las filas de comentario, el índice de reseñas y las páginas de una reseña y de un comentario muestran el nombre del idioma («Português») solo si difiere
  del de la interfaz. Los feeds, Inicio y Actividad llevan `lang`, sin etiqueta.
- Las respuestas de la API con reseñas o comentarios suman `language`; escribir una reseña acepta `language` opcional. Es aditivo, sin cambios incompatibles.
- La exportación de datos incluye el idioma, y la página de Privacidad lo menciona.
- Un script rellena lo ya publicado sin alterar la fecha de edición.
- Dependencia nueva: `eld` (Apache-2.0, sin dependencias propias), solo en el servidor.

## Capabilities

### New Capabilities

- `content-language`: detección, almacenamiento, marcado y etiqueta del idioma de reseñas y comentarios.

### Modified Capabilities

- `album-review`: el autor puede elegir el idioma de su reseña al crearla o editarla.
- `account-lifecycle`: la exportación de datos incluye el idioma de reseñas y comentarios.

## Impact

- **Base de datos:** migración nueva (`0134` si sigue libre al implementar), `schema.ts`, `sql-model.md`.
- **Servicios:** `reviews.ts`, `social.ts` y las lecturas que devuelven esos textos (feed, Inicio, Actividad, perfil, permalink, moderación, exportación).
- **API:** esquemas de `social.ts` y `feed.ts`, y los que use cada lectura; manifiesto de contratos y `contracts.md`.
- **Interfaz:** `CommentRow`, `ReviewComposer`, `ReviewArticle`, `ReviewIndex`, `ProsePanel` y las demás vistas del cuerpo; textos en es y en.
- **Memoria del servidor:** unos 57 MB más por instancia en la medición de `design.md`.
- **Documentos:** ADR nuevo, `business-rules.md`, `domain-model.md`, `i18n.md`, `ratings-and-reviews.md`, Privacidad y Ayuda con sus fechas.
