## Why

Las respuestas a comentarios (`add-comment-replies`, ADR 0030) se limitaron a la página de artista por dos motivos:

1. **Forma de la conversación.** En artista, los comentarios se ordenan por temas («¿Mejor álbum?», «Para empezar»):
   son preguntas que piden respuesta. En álbum y canción se asumió que eran opiniones personales sueltas sobre la obra,
   donde responder «no es la misma conversación» (ADR 0030, Contexto; diseño, Open Questions: «decisión de producto
   aparte»).
2. **Sin avisos.** Entonces no existían las notificaciones: quien recibía una respuesta no se enteraba. Era el riesgo
   principal aceptado y la razón para no extender los hilos antes de tenerlas.

La restricción se puso en el servicio y no en el esquema justamente para levantarla después sin migración.

Hoy los dos motivos perdieron fuerza: las notificaciones existen (`comment_reply` / `thread_reply`, con agrupación y
preferencias), y el rediseño de la caja de comentarios (fases 1–3) convirtió los comentarios de álbum y canción en una
conversación visible (conteo, orden «Más apreciados», valoración pública del autor junto al nombre). Un comentario sobre
un disco que otra persona no puede contestar empuja a escribir comentarios sueltos que «responden» sin saber a quién.

## What Changes

- Los comentarios **raíz de álbum y de canción** admiten **respuestas de un nivel**, con las mismas reglas que en
  artista: un solo nivel (responder a una respuesta la cuelga de la raíz), el servidor copia el objetivo de la raíz,
  likes, edición, borrado, reportes, bloqueos y moderación iguales; borrar o moderar una raíz arrastra su hilo.
- Álbum y canción **siguen sin temas**: la respuesta no tiene tema y no se muestra etiqueta.
- **Sin migración**: `parent_id`, el índice parcial y los `CHECK` de `0066` ya admiten respuestas con
  `release_group_id` o `recording_id`. Se quita la condición de `createReply` y el código `REPLIES_NOT_ALLOWED` queda
  sin uso y se retira.
- **UI:** en la sección Comentarios de álbum y canción, cada raíz muestra «Responder» / «N respuestas» y despliega el hilo
  igual que en artista (`CommentThread`). Se separa «hilos» de «temas» en `Comments` (hoy `topics` activa ambos).
- **Enlaces `?thread=<rootId>`** (notificación, «Ver la conversación» de la dirección propia, hito de likes) abren el
  hilo también en álbum y canción.
- **Notificaciones:** `comment_reply` y `thread_reply` se emiten igual para respuestas en álbum y canción. El destino y
  el texto dejan de suponer un artista: «respondió a tu comentario en *Título*» en álbum/canción, «a tu tema en
  *Artista*» en artista. Las etiquetas de preferencias pasan de «tus temas» a «tus comentarios».
- **Sin cambios:** las respuestas siguen fuera del feed, de la actividad de la comunidad y de «Comentarios populares»;
  `total`, `topicCounts`, el orden `liked`, la cifra «N comentarios» del bloque Comunidad y la valoración del autor
  (`authorRating`, solo en raíces) siguen contando solo raíces.
- ADR nuevo (0077) que amplía el 0030 (no se reescribe).

## Capabilities

### Modified Capabilities
- `comment-replies`: respuestas en los tres objetivos; se retira el requisito «Solo los comentarios de artista admiten
  respuestas»; la interfaz de hilo pasa a las tres páginas.
- `notifications`: los avisos de respuesta cubren comentarios de álbum y canción, con destino y texto según el objeto.

## Impact

- **Servicios:** `src/services/social.ts` (`createReply`), `src/services/notifications/read.ts` (destino de los avisos
  de respuesta con `subject` en vez de suponer artista).
- **API:** sin rutas nuevas; `REPLIES_NOT_ALLOWED` se retira de `src/lib/api/error-codes.ts`, `docs/04-api/errors.md`
  y `contracts.md`. `pnpm run api:contracts` si cambia el esquema del destino de notificación.
- **UI:** `Comments.tsx` (prop `threads` separada de `topics`), `CommentRow.tsx`, `NotificationRow.tsx`,
  `messages/{es,en}/{catalog,notifications}.json`; `pnpm run i18n:client-messages`.
- **Docs:** ADR 0077, `docs/05-features/home.md` (nota de Hilos), `ratings-and-reviews.md` / `business-rules.md` si
  mencionan «solo artista», `contracts.md`, `errors.md`, feature map si el flujo de respuesta figura.
- **Páginas informativas:** la Ayuda ya dice «comentar en artistas, álbumes y canciones. Las respuestas tienen un solo
  nivel»; se revisa que nada afirme «solo artista» (sin cambio esperado).
- **Smoke test:** `scripts/smoke-test-comment-box.ts` suma una respuesta en un álbum (y su aviso).
- Sin dependencias nuevas, sin migración.
