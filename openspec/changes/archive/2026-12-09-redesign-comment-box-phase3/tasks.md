## 1. Servicio y API

- [x] 1.1 `listComments` (`src/services/social.ts`): parámetro `sort` (`recent` | `liked`, D2) con el orden por likes umbralizados;
      `total` y, en artista, `topicCounts` con una sola consulta agregada en paralelo con la página (D1).
- [x] 1.2 `authorRating` en las raíces de álbum y canción con `LEFT JOIN LATERAL` y la condición pública de D4; `null` en artista,
      respuestas, `getComment`, `getRootComment` y cuentas desactivadas.
- [x] 1.3 `GET /api/catalog/{target}/{id}/comments?sort=` valida el orden (`VALIDATION_ERROR`).
- [x] 1.4 `CommentsResponseSchema` (`total`, `topicCounts` opcional) y `CommentSchema` (`authorRating` con default `null`);
      `pnpm run api:contracts`; `getComments` del cliente acepta `sort`.
- [x] 1.5 Tests del servicio y la ruta: total sin respuestas ni ocultos, conteo por tema, orden `liked` con 12/4/2/0 likes, orden
      inválido, nota con reseña, solo seguidores (null), destacada con perfil privado (null), compartida con perfil público, artista (null).
- [x] 1.6 Medir con el contador de consultas en dev que la página no suma consultas repetidas.

## 2. Sección de comentarios

- [x] 2.1 Título «Comentarios · N» y `id="comentarios"` estable en el `h2` (fallback de foco incluido).
- [x] 2.2 Chips con cifra y nombre accesible con la cantidad (D5).
- [x] 2.3 Control «Recientes · Más apreciados» con `total >= 2`; cambiar de orden pide la primera página con el tema; «Cargar más»
      conserva orden y tema.
- [x] 2.4 Cifras locales al publicar, borrar y bloquear (total y tema).
- [x] 2.5 `CommentRow`: estrellas del autor junto al nombre con texto accesible.

## 3. Comunidad de álbum y canción

- [x] 3.1 Las páginas pasan `comments.total` a `AlbumHeader` / `SongHeader` (`commentCount`).
- [x] 3.2 Enlace «N comentarios» a `#comentarios` junto a «Aparece en N listas»; el bloque se dibuja con solo comentarios; en la
      canción, sin línea de poca actividad cuando solo hay comentarios.

## 4. Textos y documentación

- [x] 4.1 Claves es/en (D5) y `pnpm run i18n:client-messages`.
- [x] 4.2 `docs/04-api/contracts.md` (parámetro `sort`, `total`, `topicCounts`, `authorRating`), `docs/05-features/ratings-and-reviews.md`
      (fase 3), `docs/01-domain/business-rules.md` (cuándo se ve la nota junto a un comentario).
- [x] 4.3 Revisar Privacidad/Ayuda (`messages/{es,en}/{info,legal}.json`): si describen dónde se ve una valoración, sumar el comentario
      en ambos idiomas y la fecha en `INFO_PAGES`.

## 5. Tests de la interfaz

- [x] 5.1 `Comments`: título con cifra, chips con cifra, control de orden (oculto con 1), orden + tema + cargar más, cifras al
      publicar/borrar.
- [x] 5.2 `CommentRow`: estrellas del autor y su texto accesible; sin ellas con `authorRating` null.
- [x] 5.3 Cabeceras de álbum y canción: enlace de comentarios, bloque con solo comentarios, sin «0 comentarios».

## 6. Verificación y cierre

- [x] 6.1 `pnpm run typecheck`, `pnpm run lint`, `pnpm test`, `pnpm run build`.
- [x] 6.2 Recorrido en el navegador a 1440 y 390 px: artista con temas (cifras, orden), álbum con una reseña de quien comenta
      (estrellas), canción con solo un comentario (Comunidad), sin sesión y con sesión.
- [x] 6.3 Borrar los datos de prueba de la BD de scratch.
- [x] 6.4 `pnpm run verify` sobre el árbol final y sellar con el trailer que proponga `seal.ts --suggest`.
