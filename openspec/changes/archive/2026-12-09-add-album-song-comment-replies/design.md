## Context

`add-comment-replies` (ADR 0030) creó las respuestas de un nivel sobre la misma tabla `comment` (`parent_id`,
`ON DELETE CASCADE`) y las limitó a artista con una sola condición en `createReply`
(`if (!root.artistId) throw REPLIES_NOT_ALLOWED`). La UI acopla hilos y temas: `Comments` recibe `topics` y con eso
activa a la vez chips, selector de tema, etiqueta y `RootComment` con `CommentThread`. Las notificaciones
(`add-notifications-core`) suponen artista: el destino de un aviso de respuesta es `{type:"artist", artistId,
artistName, rootId}` y el texto dice «a tu tema en {artist}». Los hitos de likes ya distinguen `subject`
(artist/album/song) pero solo llevan `rootId` en artista.

## Goals / Non-Goals

**Goals:** responder en álbum y canción con las mismas reglas que en artista; avisos y enlaces que lleven al hilo
en las tres páginas; ningún conteo ni superficie de «solo raíces» cambia.

**Non-Goals:** temas en álbum o canción; respuestas a reseñas; más de un nivel; menciones; respuestas en el feed.

## Decisions

### D1. Quitar la condición, sin migración
`createReply` deja de mirar el tipo de objetivo y copia de la raíz el que tenga (`artistId`, `releaseGroupId` o
`recordingId`), nunca del cliente. `findVisibleRoot` ya devuelve la fila de la raíz; se amplía su selección a los tres
ids. El `CHECK num_nonnulls(artist_id, release_group_id, recording_id) = 1` de `comment` y los de `0066`
(`chk_comment_reply_no_topic`, tema requerido solo en artista sin padre) ya admiten la fila. **Alternativa:** una
bandera por objetivo — no hay ningún objetivo que quede excluido, así que sería configuración sin uso.

### D2. Retirar `REPLIES_NOT_ALLOWED`
Sin objetivos excluidos, el código ya no se produce. Se quita de `error-codes.ts`, de los mensajes de error y de
`errors.md` / `contracts.md`. **Alternativa:** dejarlo «por si acaso» — un código que nadie emite confunde a quien lee
el contrato.

### D3. `threads` separado de `topics` en la UI
`Comments` recibe `threads` (las tres páginas) y `topics` (solo artista). `RootComment` usa `threads` para el control
«Responder» y `CommentThread`; `showTopic` sigue con `topics`. El efecto que hace scroll sin hilo y el que abre el
hilo con `?thread=` pasan a depender de `threads`. Como hoy las tres páginas tendrán hilos, `threads` queda en `true`
por defecto y no hace falta tocar las páginas; se conserva como prop para pruebas y por claridad.

### D4. Avisos con destino según el objeto
El destino de `comment_reply` / `thread_reply` pasa a ser `{type:"thread", subject, subjectId, subjectName,
subjectArtistName, rootId}`: los mismos campos que el destino `comment` de los hitos de likes, sin `milestone` (que
allí es obligatorio). `rootId` va en los tres objetos. El tipo `{type:"artist", …}` se retira. Las claves de texto son
literales (`row.commentReplyWork`, `row.threadReplyWork`): el análisis de textos del cliente (ADR 0048) no sigue claves
compuestas. `NotificationRow` enlaza a la página del objeto con `?thread=<rootId>` en los tres
casos (también los hitos de likes de álbum y canción, que hoy van a la página sin hilo). Texto:
- artista: «respondió a tu tema en *Artista*» (sin cambios);
- álbum / canción: «respondió a tu comentario en *Título*»; `threadReply`: «en una conversación de *Título* en la que
  participaste».
Preferencias: «Respuestas a tus comentarios» / «Cuando alguien responde a un comentario tuyo». Las notificaciones ya
guardadas no cambian: el destino se resuelve al leer.

### D5. Conteos y superficies sin cambio
`total`, `topicCounts`, `sort=liked`, «N comentarios» (CommunityLinks) y `authorRating` siguen siendo de raíces
(`rootCommentsOnly()`, `publicAuthorRatingSql` ya devuelve `null` en respuestas). Feed, actividad de la comunidad y
«Comentarios populares» ya filtran raíces para cualquier objetivo. Una prueba por superficie inserta una respuesta en
un álbum y comprueba que no aparece.

### D6. Por qué ahora (para el ADR 0077)
Los dos motivos del ADR 0030 eran la forma de la conversación (opinión personal frente a tema) y la falta de avisos.
Los avisos existen desde `add-notifications-core`, y el rediseño de la caja de comentarios hizo visible la
conversación en álbum y canción. El riesgo restante (hilos largos o ruido) es el mismo que en artista y se gestiona
igual: paginado, moderación y sin entradas en el feed.

## Risks / Trade-offs

- **[Respuestas en álbum/canción con más volumen que en artista]** → mismas protecciones que artista: hilo paginado,
  moderación y reportes por respuesta, sin actividad propia. Tope por persona y hora sigue como pregunta abierta.
- **[Un enlace o texto que aún suponga artista]** → pruebas de `NotificationRow` y `read.ts` para los tres
  objetos; búsqueda de `type: "artist"` en el destino de avisos.
- **[Se pierde la distinción reseña/comentario]** → las reseñas siguen sin respuestas; el hilo cuelga solo de
  comentarios.

## Migration Plan

Sin migración de base. Despliegue directo; rollback = revertir el código (las respuestas creadas en álbum/canción
quedan en la base y simplemente no se muestran, porque el listado solo trae raíces).

## Open Questions

- ¿Tope de respuestas por persona y hora si aparece abuso? (heredada de `add-comment-replies`).
