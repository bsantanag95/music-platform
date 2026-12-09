# ADR 0077: Respuestas en comentarios de álbum y canción

**Estado:** Aceptada (2026-12-09, `add-album-song-comment-replies`). Amplía el ADR 0030 sin reescribirlo.

## Contexto

El ADR 0030 creó las respuestas de un nivel y las limitó a los comentarios de artista por dos motivos:

- **La forma de la conversación.** En artista los comentarios se ordenan por temas («¿Mejor álbum?», «Para empezar»), que
  son preguntas que piden respuesta. En álbum y canción se asumió que eran opiniones personales sobre la obra, donde
  responder no era la misma conversación.
- **Sin avisos.** No existían las notificaciones: quien recibía una respuesta no se enteraba. Era el riesgo principal.

La restricción se validó en el servicio (`REPLIES_NOT_ALLOWED`), no en el esquema, para poder levantarla sin migración.

Desde entonces existen los avisos de respuesta (`comment_reply`, `thread_reply`, ADR 0045) y el rediseño de la caja de
comentarios (`redesign-comment-box-phase1..3`) hizo visible la conversación en álbum y canción: conteo, orden «Más
apreciados» y la valoración pública del autor junto a su nombre. Un comentario que nadie puede contestar empuja a
escribir comentarios sueltos que responden sin decir a quién.

## Decisión

- Los comentarios **raíz de álbum y de canción** admiten respuestas con las mismas reglas que los de artista (ADR 0030):
  un solo nivel, el servidor copia el objetivo de la raíz (`release_group_id` o `recording_id`), likes, edición,
  borrado, reportes, bloqueos y moderación iguales, y borrar o moderar la raíz arrastra al hilo.
- Álbum y canción **siguen sin temas**: la respuesta tiene `topic NULL` y la interfaz no muestra etiqueta.
- **Sin migración**: los `CHECK` de `0066` ya admitían la fila. El código `REPLIES_NOT_ALLOWED` se retira, porque ya no
  hay objetivo excluido.
- Las respuestas siguen **sin actividad propia** (feed, actividad de la comunidad, «Comentarios populares») y fuera de
  `total`, de las cifras por tema, del orden por likes y de la cifra «N comentarios» del bloque Comunidad.
- Los avisos de respuesta usan un destino por objeto (`{ type: "thread", subject, subjectId, subjectName,
  subjectArtistName, rootId }`) y enlazan al hilo (`?thread=<rootId>`) en las tres páginas; también los hitos de likes
  de comentarios de álbum y canción. El texto dice «tu tema» en artista y «tu comentario» en álbum y canción.
- Las reseñas siguen sin respuestas: el hilo cuelga solo de comentarios.

## Consecuencias

- Más volumen de respuestas que en artista; las protecciones son las mismas (hilo paginado, moderación por respuesta,
  sin entradas de feed). Un tope por persona y hora sigue abierto hasta que haya señal de abuso.
- Revertir el código deja las respuestas ya creadas en la base sin mostrarse (el listado solo trae raíces).
