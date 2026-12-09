## 1. Servicio

- [x] 1.1 `findVisibleRoot` devuelve `artistId`, `releaseGroupId` y `recordingId` de la raíz
- [x] 1.2 `createReply` copia el objetivo de la raíz (los tres ids) y quita la condición `REPLIES_NOT_ALLOWED`
- [x] 1.3 Retirar `REPLIES_NOT_ALLOWED` de `src/lib/api/error-codes.ts` y de `messages/{es,en}` (errores)
- [x] 1.4 Tests de `social.test.ts`: respuesta en álbum y en canción (objetivo copiado, `topic` nulo), sin la prueba de `REPLIES_NOT_ALLOWED`
- [x] 1.5 Prueba por superficie con una respuesta de álbum: listado (`total`, `sort=liked`), feed, actividad de la comunidad y «Comentarios populares» no la muestran

## 2. Notificaciones

- [x] 2.1 `read.ts`: el destino de `comment_reply` / `thread_reply` es `{type:"thread"}` (`subject`, `subjectId`, `subjectName`, `subjectArtistName`, `rootId`); `rootId` también en álbum y canción (incluidos los hitos de likes); se retira `{type:"artist"}`
- [x] 2.2 `NotificationRow.tsx`: enlace `?thread=<rootId>` en los tres objetos; texto según el objeto (`commentReply` / `threadReply` con variante de álbum/canción)
- [x] 2.3 `messages/{es,en}/notifications.json`: textos nuevos y etiquetas de preferencias «tus comentarios»
- [x] 2.4 Tests de `read.test.ts`, `emit.test.ts` (si aplica) y `NotificationRow` para artista, álbum y canción

## 3. Interfaz

- [x] 3.1 `Comments.tsx`: prop `threads` (por defecto `true`) separada de `topics`; `RootComment`, efectos de `?thread=` y scroll dependen de `threads`
- [x] 3.2 Comprobar `CommentRow` / `CommentThread` sin tema en álbum y canción (sin etiqueta en la raíz ni en las respuestas)
- [x] 3.3 Tests de `Comments.test.tsx` y de las páginas de álbum y canción: «Responder», conteo, `?thread=`
- [x] 3.4 `pnpm run i18n:client-messages` y `pnpm run api:contracts` si cambian

## 4. Documentación

- [x] 4.1 ADR 0077 «Respuestas en comentarios de álbum y canción» (amplía el 0030, con los motivos de D6)
- [x] 4.2 `docs/04-api/contracts.md` y `errors.md`: respuestas en los tres objetos, sin `REPLIES_NOT_ALLOWED`, destino de notificación
- [x] 4.3 `docs/05-features/home.md` (nota de Hilos) y cualquier «solo artista» en `docs/` (`ratings-and-reviews.md`, `business-rules.md`)
- [x] 4.4 Revisar Ayuda y Privacidad (`messages/{es,en}/{info,legal}.json`): sin cambio esperado; si se toca, actualizar fechas en `INFO_PAGES`
- [x] 4.5 Feature map y E2E si el flujo de respuesta figura en ellos

## 5. Verificación

- [x] 5.1 `scripts/smoke-test-comment-replies.ts`: respuesta en un álbum, `replyCount`, aviso `comment_reply` al autor de la raíz; `smoke-test-notifications.ts`: hito de álbum con hilo; correr contra la BD de scratch
- [x] 5.2 `pnpm run verify -- --full`
- [x] 5.3 Recorrido en el navegador: responder en un álbum y en una canción, abrir el aviso y llegar al hilo
- [ ] 5.4 Tras archivar: actualizar el `## Purpose` de `comment-replies` (hoy dice «de artista»)
