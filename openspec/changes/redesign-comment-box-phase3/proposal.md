## Why

Las fases 1 y 2 rediseñaron la fila del comentario, el formulario, la invitación y el estado vacío (dirección **A · Conversación**,
auditoría y mockups de 2026-12-08 en `mockups/comments-2026-12/`). Quedan los datos que la sección todavía no tiene:

- No se sabe cuántos comentarios hay. El título dice solo «Comentarios» y los chips de tema del artista no dicen cuántos hay en cada
  uno, así que elegir un chip es a ciegas.
- La lista solo se ordena por fecha. Los likes (umbral de 3) existen, pero en una conversación larga los comentarios más apreciados
  quedan enterrados.
- El bloque «Comunidad» de álbum y canción ignora los comentarios. Una canción cuya única actividad es un comentario no muestra el
  bloque, como si no tuviera actividad.
- Junto a un comentario sobre un álbum no se ve qué nota le puso su autor, aunque esa nota ya sea pública. Es el contexto que más
  ayuda a leer una opinión (mockup C).

## What Changes

- **Conteo.**
  - El listado devuelve el total de comentarios raíz visibles y, en artista, el conteo por tema.
  - El título pasa a «Comentarios · N» y cada chip muestra su cifra.
  - Las cifras se actualizan al publicar, borrar o bloquear.
- **Orden.**
  - El listado acepta `sort=recent|liked`; «Recientes» es el orden por defecto.
  - «Más apreciados» ordena por likes contando solo desde el umbral de 3, para no revelar cifras que la interfaz oculta. Los
    empates se resuelven por fecha.
  - Un control «Recientes · Más apreciados» aparece cuando hay al menos 2 comentarios. Se combina con el filtro de tema y lo
    respeta «Cargar más».
- **Comunidad.**
  - Álbum y canción muestran «N comentarios» bajo la franja, junto a «Aparece en N listas», enlazando a la sección.
  - Los comentarios cuentan para decidir si el bloque se dibuja.
- **Valoración del autor.**
  - En álbum y canción, cada comentario raíz muestra las estrellas de su autor junto al nombre **solo si esa valoración ya es
    pública**: acompaña una reseña suya sobre el mismo objeto, o está destacada o compartida y el perfil del autor es público.
  - Todos los visitantes ven lo mismo.
  - En artista no se muestra (las valoraciones de artistas no se comparten), y tampoco en las respuestas.

## Capabilities

### New Capabilities

Ninguna.

### Modified Capabilities

- `comment-box`: conteo, orden y valoración pública del autor.
- `artist-comment-topics`: chips con cifra.
- `album-community-stats`, `song-community-stats`: comentarios en el bloque de comunidad.

## Impact

- **Servicios y API:**
  - `src/services/social.ts`: `listComments` con `sort`, `total` y `topicCounts`, y `authorRating` por comentario.
  - `GET /api/catalog/{target}/{id}/comments?sort=`.
  - `CommentsResponseSchema` y `CommentSchema` en `src/lib/api/schemas/social.ts`, más el manifest de contratos.
  - Sin migraciones.
- **Cliente:**
  - `Comments.tsx`: título, chips, control de orden y cifras locales.
  - `CommentRow.tsx`: estrellas del autor.
  - `AlbumHeader.tsx` y `SongHeader.tsx`, que reciben la cifra desde la página (la misma respuesta del listado, sin otra
    consulta).
- **Documentación y textos:**
  - `docs/04-api/contracts.md`, `docs/05-features/ratings-and-reviews.md` y `docs/01-domain/business-rules.md` (visibilidad de la
    nota junto al comentario).
  - Textos es/en y client-messages.
