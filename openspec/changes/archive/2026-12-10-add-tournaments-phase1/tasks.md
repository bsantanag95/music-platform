Tramo A: duelos (grupos 1–7). Tramo B: cuadro personal (grupos 8–12). Cada tramo se cierra con `pnpm run verify` y
puede commitearse aparte.

## 1. Datos y decisión

- [x] 1.1 ADR `0082-duelos-como-objeto-compartido.md`: duelo como objeto compartido con tablas propias, cuadro como
      `user_list.kind = 'bracket'`, forma canónica del par, intención `duelo` (D1, D2, D5 del diseño)
- [x] 1.2 Migración `drizzle/0112_duels.sql` (solo el tramo A): `duel` (arcos por lado, `a_ref`/`b_ref` generadas,
      `CHECK a_ref < b_ref`, `UNIQUE (entity_type, a_ref, b_ref)`, `CHECK` lado↔tipo, trigger `updated_at`), `duel_vote`
      (PK `(duel_id, user_id)`, `side IN ('a','b')`, cascadas), `comment.duel_id` + `chk_comment_single_target` a cuatro
      columnas (el CHECK original se llamaba `comment_check` en la base) + índice parcial, `chk_share_event_target_kind`
      con `duel`. Lo del cuadro (`user_list.kind`, `entity_type`, `lamina_format`, `bracket_pick`, `bracket` en
      compartir) va en su propia migración en la tarea 8.4
- [x] 1.3 Espejo en `src/db/schema.ts` (tipos `DuelRow`, `DuelVoteRow`; `BracketPickRow` en 8.4) y listas cerradas en `src/lib/`
- [x] 1.4 Aplicar la migración en la BD de scratch y comprobar con SQL que el par invertido choca con el índice único y
      que un `bracket` de discos con un artista falla el `CHECK`

## 2. Servicio de duelos

- [x] 2.1 `src/services/duels/duels.ts`: `createDuel` (valida tipo y existencia, ordena el par, `ON CONFLICT DO NOTHING`
      + relectura, devuelve `{duel, created}`), `getDuel(id, viewerId)` (lados con nombre, imagen y href; total;
      reparto solo si el visitante votó)
- [x] 2.2 `castDuelVote`, `withdrawDuelVote` (upsert en `duel_vote`), con `requireSocialActivityAllowed`
- [x] 2.3 Límites con `consumeAuthAttempt`: `duel-create:user:<id>` 30/día, `duel-vote:user:<id>` 300/hora
- [x] 2.4 Color estable de las iniciales por entidad (función pura, compartida con la imagen)
- [x] 2.5 Tests del servicio: duelo nuevo, par invertido, concurrencia (dos `createDuel` en paralelo → un id), tipos
      distintos, misma entidad, voto/cambio/retiro, reparto oculto sin voto, cuenta eliminada (votos borrados,
      `created_by` nulo). Las validaciones puras van en `src/lib/duels.test.ts` y en los tests de rutas; lo que depende de
      Postgres (par invertido, concurrencia, cascadas) lo cubre `scripts/smoke-test-duels.ts`

## 3. API de duelos

- [x] 3.1 Esquemas zod en `src/lib/api/schemas/duels.ts` y cliente `src/lib/api/duels.ts`
- [x] 3.2 `POST /api/duels` (201 nuevo / 200 existente), `GET /api/duels/[id]`, `PUT|DELETE /api/duels/[id]/vote`,
      con `withErrorHandling`, `readJsonBody`, `requireUser`
- [x] 3.3 Tests de los route handlers con respuestas validadas contra los esquemas (`sampleOf`, `testUuid`);
      `pnpm run api:contracts`
- [x] 3.4 `docs/04-api/contracts.md` y `errors.md`

## 4. Comentarios en duelos

- [x] 4.1 Objetivo de comentario `duel` (`CommentTarget` = `SocialTarget` + duelo, con `resolveDuelCommentTarget`, para no
      sumar el duelo a valoraciones y favoritos que comparten `SocialTargetType`) y `commentObject()` con la rama del duelo
      (título "A vs B", `href` `/duels/<id>`); sin temas
- [x] 4.2 `listComments` con el lado votado del autor en lote cuando el objetivo es un duelo (sin N+1; revisar el aviso
      del contador de consultas)
- [x] 4.3 Límite de 30 comentarios por hora en duelos (`duel-comment:user:<id>`)
- [x] 4.4 `Comments` acepta `target="duel"`: etiqueta "votó por X" en la fila y aviso en el formulario; intención de
      comentar con objetivo `duel`
- [x] 4.5 Permalink `/comment/[id]` de un comentario de duelo; tests de servicio y de componente

## 5. Página del duelo y creación

- [x] 5.1 `src/app/[locale]/duels/[id]/page.tsx` (404 si no existe, metadatos con `buildShareMetadata("duel", id)`,
      `withClientMessages`), layout de la dirección D: duelo vertical + comentarios al lado en escritorio, una columna
      en el teléfono
- [x] 5.2 `DuelCard` cliente: voto de un toque, ↑/↓, botones accesibles con estado, reparto con barra tras votar,
      cambiar/retirar voto, "No conozco a ninguno"; lados con foto Commons o iniciales, carátula ≤250 px sin ampliar
- [x] 5.3 Invitación sin sesión al tocar un lado (con la intención del grupo 6)
- [x] 5.4 Página `src/app/[locale]/duels/new/page.tsx?a=<tipo>:<id>`: lado fijado + buscador del mismo tipo; confirma
      y redirige al duelo
- [x] 5.5 "Enfrentar con…" en las acciones de artista, disco y canción
- [x] 5.6 Mensajes es/en (namespace `duels`, registrado en `src/i18n/request.ts`); `pnpm run i18n:client-messages`
- [x] 5.7 Tests de componentes (votar, teclado, reparto oculto/visible, sin sesión) y de la página (404, metadatos)

## 6. Intención de votar

- [x] 6.1 `BuildIntent` con `{ kind: "duel"; id; side }`, parámetro `duelo=<uuid>:<a|b>`, prioridad más baja,
      `normalizeBuildIntent` para la cookie de Google y `buildIntentDestination` → `/duels/<id>?votar=<side>`
- [x] 6.2 Login, registro y flujo de Google pasan la intención como las demás
- [x] 6.3 La página del duelo emite el voto de `?votar=` una sola vez con sesión y limpia el parámetro
- [x] 6.4 Tests: intención válida, inválida, duelo inexistente, prioridad frente a la de Lámina

## 7. Compartir el duelo y cierre del tramo A

- [x] 7.1 `duel` en `SHARE_TARGET_KINDS`; cargador `src/services/share/targets/duel.ts`; `DuelFrame` (Enlace e Historia,
      sin porcentajes, créditos de fotos); caché por contenido
- [x] 7.2 Tests del cargador (sin reparto ni votos, crédito de la foto, carátula del catálogo de 250 px, iniciales sin
      foto); el marco solo dibuja lo que el cargador le pasa
- [x] 7.3 Smoke test `scripts/smoke-test-duels.ts` con `runSmoke` (crear, par invertido, votar, comentar, limpieza en
      `finally`, prefijo propio), agregado a `scripts/smoke-lib/ci-list.ts` y a `docs/06-operations/smoke-tests.md`
- [x] 7.4 E2E del flujo crear → votar → comentar en `e2e/` y fila en `docs/05-features/feature-map.md`
- [x] 7.5 `pnpm run verify` sobre el tramo A

## 8. Cuadro: datos y reglas puras

- [x] 8.1 `src/lib/brackets/seed.ts`: `seedBracket(n)` (siembra estándar) y derivación de rondas y cruces; tests de
      propiedades con `fast-check` (cada siembra una vez; 1 y 2 en mitades opuestas; 2^k primeras en ramas distintas)
- [x] 8.2 `resolveByRatings(cruce, notas, siembra)` y "no conozco" como función pura; tests
- [x] 8.3 Validación de una elección (el ganador llega a ese cruce) y cálculo de elecciones dependientes a borrar; tests
      de propiedades
- [x] 8.4 Migración del cuadro: `user_list.kind` con `'bracket'`, `entity_type` con `'artist'` solo para `bracket`,
      `lamina_format` con `b4…b64` solo para `bracket`, `bracket_pick`, `chk_share_event_target_kind` con `bracket`;
      espejo en `schema.ts`

## 9. Cuadro: servicio y API

- [x] 9.1 `src/services/laminas/brackets.ts`: crear desde origen (discografía, canciones de un artista, lista,
      favoritos, a mano), recorte por nota del dueño, tamaño a la potencia de 2 que cabe, mínimo 4, sin repetidos;
      nace "Solo yo"
      — Hecho: discografía (discos o sus canciones), valoraciones, favoritos, lista y a mano; un cuadro de artistas se arma a mano.
- [x] 9.2 Reordenar la siembra (borra elecciones con confirmación del cliente); guardar y cambiar elecciones en
      transacción; resolver por notas
- [x] 9.3 `POST /api/me/cards` con `kind: 'bracket'`, `PUT /api/me/cards/[id]/seeds`, `PUT /api/me/cards/[id]/picks`;
      esquemas, contratos y tests de route handlers
- [x] 9.4 `findVisibleLamina` y la página pública de Láminas aceptan el cuadro con la audiencia existente

## 10. Cuadro: interfaz

- [x] 10.1 Editor del cuadro en `/me/cards/[id]`: participantes, siembra reordenable, tamaño, origen
      — Hecho: tamaño, origen y participantes se eligen al crear (`BracketCreateForm`); el editor reordena la siembra.
- [x] 10.2 Juego: pila de duelos en el teléfono y quiniela por ronda en escritorio, guardado al elegir, "Resolver por
      mis notas", "No conozco a ninguno", aviso al cambiar una elección temprana
- [x] 10.3 Vista de rondas como planilla (ganadores resaltados, eliminados atenuados, campeón) en la página pública
- [x] 10.4 "Cuadro" entre los formatos de `/me/cards` y paso de publicación existente al terminar
- [x] 10.5 Mensajes es/en; `pnpm run i18n:client-messages`; tests de componentes (teclado y lector de pantalla en el
      juego)

## 11. Cuadro: Lámina

- [x] 11.1 `bracket` en `SHARE_TARGET_KINDS`; cargador `targets/bracket.ts` con la audiencia de las Láminas;
      `BracketFrame` tipográfico (Publicación, Historia, Enlace)
- [x] 11.2 Tests: sin imágenes, cuadro de 64, cuadro incompleto ("en juego"), imagen genérica si es privado

## 12. Documentación y cierre del tramo B

- [x] 12.1 `docs/01-domain/domain-model.md` y `business-rules.md` (duelo, voto, cuadro, reglas en SQL);
      `docs/03-data/sql-model.md` (migración 0112); `docs/05-features/sharing.md` (tipos `duel` y `bracket`);
      `docs/05-features/tournaments.md` (fase 1 implementada, T5 y T13 resueltas)
- [x] 12.2 Ayuda (duelos y cuadros) y Privacidad (votos: se ven solo como total y reparto, salvo el lado propio junto
      a un comentario propio; borrado con la cuenta) en `messages/{es,en}/{info,legal}.json` y fechas en
      `src/lib/info-pages.ts`
- [x] 12.3 Smoke test del cuadro (`scripts/smoke-test-brackets.ts`) en la lista de CI y E2E de armar → jugar →
      publicar; filas en `feature-map.md`
- [x] 12.4 `pnpm run typecheck && pnpm run lint && pnpm run build`, `pnpm run verify -- --full`
