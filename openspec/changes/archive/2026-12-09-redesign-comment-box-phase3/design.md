## Context

`listComments(target, page, pageSize, viewerId, topic)` devuelve raíces visibles por fecha descendente con `likeCount` umbralizado
(`thresholdedLikeCount`, null por debajo de 3) y `user.avatarUrl`. Las páginas de artista, álbum y canción lo llaman en el servidor
y pasan la primera página a `Comments`. El bloque de comunidad del álbum (`CommunityStats`) y de la canción (`SongCommunity`) se arma
con agregados de `album-community.ts` / `song-community.ts`, sin comentarios.

Visibilidad de una valoración (business-rules): el dueño y sus seguidores aceptados, salvo las destacadas (`rating_highlight`), las
compartidas (`rating_share`, ADR 0050) y la que acompaña a una reseña. Un perfil privado conserva sus marcas sin efecto
(`audiencesForProfile` manda); las reseñas son públicas siempre.

## Goals / Non-Goals

**Goals:** cifras del listado, orden por aprecio, comentarios en Comunidad, nota pública del autor.

**Non-Goals:** contar respuestas en el total; nota del autor en artista o en respuestas; mostrar notas visibles solo para seguidores;
cambiar el umbral de likes; nueva migración o índice.

## Decisions

### D1. Total y conteo por tema en la misma respuesta

`listComments` suma una consulta agregada sobre las raíces visibles del objeto:
`count(*)` y, en artista, `count(*) filter (where topic = …)` por tema, en una sola sentencia, en paralelo con la página. La respuesta
gana `total` (todas las raíces visibles, sin filtro) y `topicCounts` (`{ start, albums, songs, general }`, solo artista; ausente en
álbum y canción). Con filtro de tema, `total` sigue siendo el de todos: el título no cambia al filtrar, cada chip dice lo suyo.

- Se cuentan raíces visibles (moderación), incluidas las de cuentas desactivadas, que la lista también muestra. Las respuestas no
  suman: el número describe la lista que se ve.
- Comentarios son públicos: no hay umbral de anonimato para estas cifras.
- El cliente mantiene las cifras al publicar (+1 al total y al tema), borrar (−1) y bloquear (−n del autor, por tema), sin volver a
  pedirlas.

*Alternativa descartada:* endpoint aparte para cifras. Duplica la autorización y una petición más por página.

### D2. Orden «Más apreciados» con el umbral de los likes

`sort=liked` ordena por `CASE WHEN likes >= 3 THEN likes ELSE 0 END DESC, created_at DESC, id DESC`, con la misma expresión de conteo
que hoy (`COMMENT_LIKE_COUNT_SQL`). Por debajo de 3 los comentarios caen al orden por fecha: el orden no revela diferencias entre 0, 1
y 2 likes que la interfaz oculta (comment-likes). Valor inválido → `VALIDATION_ERROR`. Paginación por offset, como hoy.

El control es un grupo de dos botones con `aria-pressed` («Recientes», «Más apreciados») junto al título; visible con `total >= 2`.
Cambiar de orden pide la primera página con el filtro activo, como un chip. Un comentario recién publicado se inserta primero en
cualquier orden (es lo que la persona espera ver).

*Alternativa descartada:* ordenar por likes reales. Filtraría el orden relativo de cifras ocultas.

### D3. Comentarios en el bloque Comunidad

La página ya tiene `comments.total` del listado inicial: se pasa a `AlbumHeader` / `SongHeader` como `commentCount`, sin otra
consulta. Bajo la franja, junto a «Aparece en N listas», un enlace «N comentarios →» a `#comentarios` (el título de la sección, con
`scroll-mt`). No es una celda: la franja de la canción ya llega a 4 y el comentario es conversación, no un agregado de gusto.

- El bloque se dibuja si hay comentarios aunque no haya otra actividad. En la canción, con solo comentarios, no se muestra la línea
  de poca actividad (no hay cifras que acompañar): solo el enlace. Con otra actividad escasa, la línea sigue igual y el enlace va
  debajo, como el de listas.
- Ancla `#comentarios` en el `h2` (id estable); la sección conserva `id="comentar"` para la intención de la fase 2.

### D4. Valoración pública del autor

`CommentSchema` gana `authorRating: { stars } | null`. En el listado de álbum y canción (raíces), un `LEFT JOIN LATERAL` trae la
valoración del autor sobre el mismo objeto y la deja solo si es pública:

```
exists(review del autor sobre el objeto)
or ((exists rating_highlight or exists rating_share) and app_user.profile_visibility = 'public')
```

Cuenta desactivada → null. Artista, respuestas, `getComment` (publicar/editar) y `getRootComment` → null; al publicar, la fila nueva
no muestra la nota hasta recargar (aceptable: es la propia persona). Es igual para todo visitante, así que no depende de la sesión.

En la fila, tras el nombre: estrellas compactas con `StarRatingDisplay` en tamaño pequeño y el texto accesible «Le puso 4,5 estrellas».

*Alternativa descartada:* «si quien mira ya puede verla» (incluye seguidores). Cada visitante vería algo distinto y la consulta
dependería de la relación con cada autor (elegida por la persona usuaria el 2026-12-08: solo si ya es pública).

### D5. Textos

`commentsHeadingCount` («Comentarios · {count}»), `sortLabel`, `sort.recent`, `sort.liked`, `authorRating`, y en
`catalog.album.community` / `catalog.song.community` `commentsLink` (plural). Los chips muestran la cifra en un `<span>` con el nombre
accesible «Álbumes, 6 comentarios».

## Risks / Trade-offs

- [Consulta agregada en cada carga de página] → una sola sentencia sobre los índices por objeto (`comment.artist_id` /
  `release_group_id` / `recording_id`); se mide con el contador de consultas en dev.
- [`sort=liked` cuenta likes de todas las raíces] → `COUNT` por fila, como el listado de populares; volúmenes por objeto pequeños.
  Si crece, se desnormaliza en otro cambio.
- [Nota que deja de ser pública] → se calcula en cada lectura, sin copia: borrar la reseña o quitar la marca la oculta.

## Migration Plan

Sin migración. La respuesta suma campos (`total`, `topicCounts`, `authorRating`) con valores por defecto en el esquema, así que un
cliente viejo los ignora.
