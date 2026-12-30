## 1. Base de datos

- [x] 1.1 Migración con el siguiente número libre: columnas y `CHECK` de D3; aplicada en la base de scratch
- [x] 1.2 Espejo en `src/db/schema.ts` y `docs/03-data/sql-model.md`

## 2. Detección

- [x] 2.1 `src/lib/content-languages.ts`: lista cerrada, orden del selector y nombres (`Intl.DisplayNames` en el selector, tabla propia en la etiqueta); tests
- [x] 2.2 Añadir `eld` con versión fija y `src/services/content-language.ts` (D2, D7); regla de ESLint que impida importar `eld` en otro lugar
- [x] 2.3 Conjunto de casos versionado: textos cortos, frases, párrafos, títulos en otro idioma y alemán; test que exige cero errores fuera de los casos marcados como límite conocido
- [x] 2.4 Probar el descuento de títulos (D2) contra ese conjunto; adoptarlo solo si reduce errores sin empeorar el resto y anotar el resultado en `design.md`
- [x] 2.5 Test: un error del detector devuelve `null` y se registra sin el texto

## 3. Escritura

- [x] 3.1 `createComment`, `createReply` y `updateComment` detectan y guardan el idioma; tests
- [x] 3.2 `ReviewRequestSchema` y `ReviewUpdateSchema` aceptan `language`; `createOrReplaceReview` y `updateReview` aplican la tabla de D5; un test por fila

## 4. Lectura y API

- [x] 4.1 `language` en los comentarios: listado, respuestas, raíz, permalink y duelos
- [x] 4.2 `language` y su fuente en las reseñas: listado, página de una reseña y reseña propia
- [x] 4.3 `language` en feed, Inicio, comentarios populares, Actividad, reseñas del perfil, relación y cola de moderación
- [x] 4.4 Idioma en la exportación de datos
- [x] 4.5 Un test por superficie que compruebe el valor devuelto; `pnpm run api:contracts` y `docs/04-api/contracts.md`

## 5. Interfaz

- [x] 5.1 `userTextProps` (`lang`, `dir="auto"`) y `ContentLanguageLabel`; tests con idioma igual, distinto y desconocido
- [x] 5.2 Usar `userTextProps` en todas las vistas del cuerpo y la etiqueta solo en las cuatro de D6
- [x] 5.3 Selector de idioma en `ReviewComposer`, con el valor vigente al editar; tests
- [x] 5.4 Textos en es y en; `pnpm run i18n:client-messages`

## 6. Relleno

- [x] 6.1 `scripts/backfill-content-language.ts` con `--dry-run` y lotes (D8)
- [x] 6.2 Smoke test con `runSmoke`: publicar, editar, elegir idioma y rellenar sin cambiar `updated_at` ni un idioma elegido; añadirlo a `ci-list.ts` y a `smoke-tests.md`

## 7. Documentación

- [x] 7.1 ADR con el siguiente número libre: idioma del contenido, dependencia y alternativas medidas
- [x] 7.2 `business-rules.md`, `domain-model.md`, `i18n.md`, `ratings-and-reviews.md` y `feature-map.md`
- [x] 7.3 Privacidad (dato guardado y detección en el propio servidor) y Ayuda (selector de la reseña) en es y en, con sus fechas en `INFO_PAGES`

## 8. Verificación

- [x] 8.1 Medir memoria y carga del detector sobre el build de producción y comprobar que `eld` no llega al paquete del cliente
- [x] 8.2 `typecheck`, `lint`, tests, `build`, `verify` y `npx vitest run src/test src/i18n`
- [x] 8.3 Recorrido en `/es` y `/en`, en escritorio y teléfono: comentario en otro idioma, texto corto, reseña con idioma elegido y feed
