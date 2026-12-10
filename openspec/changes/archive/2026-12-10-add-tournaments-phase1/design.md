## Context

Dirección: `docs/05-features/tournaments.md` (§3–§8, decisiones T1–T13) y mockups `mockups/torneos-2026-12/`, dirección
**D · Combinada** (`d-combinada.html`). Piezas que se reutilizan:

- **Comentarios** (`comment`, `src/services/social.ts`, `Comments`/`CommentThread`): objetivo como arco exclusivo de
  FKs (`artist_id`, `release_group_id`, `recording_id`, `CHECK num_nonnulls(...) = 1`); permalink
  `/comment/[commentId]` vía `getCommentPermalink` → `commentObject()`. Reportes y moderación apuntan al comentario,
  así que un objetivo nuevo no toca `content_report`.
- **Láminas de autor** (`user_list` con `kind IN ('top','tier')`, `user_list_item` con `position` y `tier`,
  `src/services/laminas/`, `/api/me/cards`, `/me/cards/[id]`, `/users/[u]/cards/[id]`): audiencia por
  `audiencesForProfile`, nacen "Solo yo" (`sharing.md` D18), paso de publicación (`lamina-publish-step`).
- **Compartir** (`src/services/share/`): un renderizador (`renderShareImage`, `next/og`), marcos por tipo, registro de
  un tipo en cuatro lugares (`SHARE_TARGET_KINDS`, `chk_share_event_target_kind`, cargador en `targets/`, y
  `OWN_SHARE_KINDS` si es solo del dueño).
- **Intenciones al autenticarse** (`src/lib/laminas/intent.ts`, ADR 0052/0076/0079): `BuildIntent` con prioridad fija.
- Convenciones: migraciones a mano (siguiente `0112`), ADR siguiente `0082`, `withErrorHandling`, `readJsonBody`,
  `requireUser` + `requireSocialActivityAllowed`, `consumeAuthAttempt` para límites, contratos `apiFetch` + manifest.

## Goals / Non-Goals

**Goals:** duelos uno contra uno creables, votables, comentables y compartibles; cuadro personal de eliminación
directa como Lámina de autor, jugable y compartible; voto protegido en la base; dejar el duelo listo para recibir votos
de torneos (fase 2).

**Non-Goals:** ver la propuesta. En particular, nada comunitario sobre los cuadros (agregado, "Arma la tuya", cara a
cara entre torneos) y ninguna superficie nueva en header, Inicio, artista o perfil más allá del botón "Enfrentar con…".

## Decisions

### D1. El duelo es un objeto compartido con tablas propias; el cuadro personal es una Lámina de autor

Resuelve T13. Un duelo no pertenece a nadie: lo vota y comenta cualquiera, y "un solo duelo por par" exige unicidad
global. No cabe en `user_list` (que es de un dueño, con audiencia). En cambio, el cuadro personal de la fase 1 es
exactamente una Lámina de autor: tiene dueño, título, ítems ordenados, audiencia, moderación de lista, Lámina y paso de
publicación. Se guarda como `user_list` con `kind = 'bracket'`.

- *Alternativa:* una tabla `tournament` propia ya en la fase 1. Se descarta: duplicaría audiencia, moderación de
  título, `/me/cards`, publicación y feed de Láminas. En la fase 2, el cuadro comunitario puede ser otra entidad que
  agrupe cuadros personales (`origin_list_id`) sin migrar los existentes.

### D2. Esquema del duelo

```
duel
  id uuid pk, entity_type text CHECK IN ('artist','release-group','recording'),
  a_artist_id / a_release_group_id / a_recording_id   (FK restrict, exactamente uno, según entity_type)
  b_artist_id / b_release_group_id / b_recording_id   (ídem)
  a_ref uuid GENERATED ALWAYS AS (coalesce(a_*)) STORED, b_ref ídem
  created_by uuid FK user ON DELETE SET NULL, created_at, updated_at (trigger)
  CHECK a_ref < b_ref            -- forma canónica: el par no tiene orden
  UNIQUE (entity_type, a_ref, b_ref)
duel_vote
  duel_id FK duel ON DELETE CASCADE, user_id FK user ON DELETE CASCADE, side text CHECK IN ('a','b'),
  created_at, updated_at (trigger), PRIMARY KEY (duel_id, user_id)
```

- La forma canónica (`a_ref < b_ref`) la aplica el servicio al crear (ordena los dos ids) y la garantiza el `CHECK`;
  `UNIQUE` hace imposible el duplicado aunque dos personas lo creen a la vez: el segundo `INSERT … ON CONFLICT DO
  NOTHING` relee el existente. Regla de negocio en SQL, no solo en la aplicación (AGENTS.md).
- El arco exclusivo por lado sigue el patrón de `comment`, `favorite` y `user_list_item` (FKs reales, no un `uuid`
  suelto), con `CHECK` que exige que el lado lleno corresponda a `entity_type`.
- El conteo se calcula al leer (`count(*) FILTER (WHERE side = 'a')`) con índice por `duel_id` (la PK). Sin columnas
  de conteo desnormalizadas en la fase 1: el volumen esperado no lo justifica y evita inconsistencias.
- *Alternativa:* una tabla `duel_side` (N participantes por lado) para preparar grupo contra grupo. Se descarta por
  ahora: complica la unicidad y todas las consultas; grupo contra grupo puede ser otra tabla cuando llegue.

### D3. Duelo en un torneo: preparado, no usado

La fase 1 no crea duelos desde los cuadros personales: un cuadro guarda sus elecciones en `bracket_pick` (D6) y no
vota en `duel`. En la fase 2, el agregado comunitario sumará esas elecciones al historial del par. Así la fase 1 no
infla el conteo de un duelo con jugadas privadas.

### D4. Visibilidad del resultado y del voto

- Los porcentajes y el total se devuelven solo a quien ya votó (`viewer.side != null`); para el resto, la API devuelve
  el total de votos como dato público, sin reparto (el total no arrastra el voto y da prueba social).
- El voto de una persona no se muestra con nombre en ningún listado. La única excepción es su propio comentario en el
  duelo, que muestra "votó por X" (como el mockup), avisado en el formulario antes de publicar. Ese aviso es parte del
  requisito y se refleja en Privacidad.
- Cambiar el voto: `PUT` reemplaza el lado; `DELETE` lo retira. Sin cierre de duelos en la fase 1.

### D5. Voto sin sesión: intención `duel`

Resuelve T5 por el lado seguro: el voto nunca cuenta sin cuenta. Tocar un lado sin sesión abre la invitación de entrar;
el lado elegido viaja como intención `duelo=<uuid>:<a|b>` (misma forma que `comentar=`, ADR 0076), con la prioridad más
baja. Al autenticarse se vuelve a `/duels/<id>?votar=<a|b>` y la página emite el voto con la sesión ya iniciada (no lo
emite el servidor de autenticación: así un enlace manipulado no vota sin que la persona vea el duelo). ADR 0082
documenta la nueva forma.

### D6. El cuadro como Lámina

- `user_list.kind` suma `'bracket'`; `entity_type` admite también `'artist'` para `bracket` (los Top N y tier lists
  siguen sin artistas). `lamina_format` lleva el tamaño (`b4`, `b8`, `b16`, `b32`, `b64`), con `CHECK` por kind.
- `user_list_item.position` es la **siembra** (1 = favorito). El cuadro se arma con la siembra estándar (1 contra N,
  2 contra N−1, colocados para que 1 y 2 solo se crucen en la final): función pura `seedBracket(n)` con tests de
  propiedades (cada siembra aparece una vez; 1 y 2 en mitades opuestas; los primeros 2^k en distintas ramas).
- `bracket_pick (list_id FK user_list ON DELETE CASCADE, round smallint, slot smallint, winner_item_id FK
  user_list_item ON DELETE CASCADE, PRIMARY KEY (list_id, round, slot))`. Las rondas y cruces se derivan de la siembra;
  el servidor valida que el ganador de `(round, slot)` sea uno de los dos que llegan a ese cruce.
- Cambiar una elección borra en la misma transacción las elecciones de rondas siguientes que dependían de ella.
- "Resolver por mis notas": el ítem con mayor nota del dueño gana; sin notas o con empate, gana la mejor siembra.
  "No conozco a ninguno" usa la misma regla. Ambas son funciones puras compartidas con el cliente.
- Armar: desde la discografía de un artista (discos de Principal) o sus canciones más valoradas, desde una lista o
  favoritos (los mismos orígenes de `sources.ts`) y agregando a mano con el buscador de las Láminas. Si hay más ítems
  que el tamaño, se toman los mejor valorados por el dueño; si hay menos, el tamaño baja a la potencia de 2 que cabe.
- Lo que hereda sin código nuevo: audiencia y nacimiento privado, moderación de la lista, paso de publicación, listado
  en `/me/cards`, exclusión de las superficies de listas comunes.

### D7. Página del duelo (dirección D)

Ruta `src/app/[locale]/duels/[id]/page.tsx` (sin slug: el título es "A vs B" y cambia con los nombres; el id basta). En
escritorio, duelo vertical de 400 px a la izquierda y contexto (comentarios) a la derecha; en el teléfono, una
columna. Componente cliente `DuelCard` (voto de un toque, flechas ↑/↓, "No conozco a ninguno" solo oculta la
invitación). Comentarios con `Comments target="duel"`. Metadatos con `buildShareMetadata("duel", id)`.

Crear: página `src/app/[locale]/duels/new/page.tsx?a=<tipo>:<id>`, que fija un lado y busca el otro con el buscador
del tipo; al confirmar, `POST /api/duels` devuelve el duelo (nuevo o existente) y redirige. Botón "Enfrentar con…" en el
menú de acciones de artista, disco y canción.

### D8. Comentarios con objetivo `duel`

`comment.duel_id` (FK `duel` ON DELETE RESTRICT) y el `CHECK` del arco pasa a cuatro columnas. `SocialTargetType` suma
`"duel"`; `resolveSocialTarget` y `commentObject()` suman su rama (`href` = `/duels/<id>`, título "A vs B"). En los
duelos no hay temas (`topic` nulo). La etiqueta del lado votado sale de un `LEFT JOIN duel_vote` en `listComments`
cuando el objetivo es un duelo, en lote (sin N+1). Límite nuevo para crear comentarios en duelos: 30 por hora por
usuario (hoy los comentarios no tienen límite; se aplica solo al objetivo nuevo para no cambiar el comportamiento
existente en esta fase).

### D9. Compartir

- `duel`: Enlace (1200×630) e Historia (1080×1920). Dos caras: foto de Commons con licencia o iniciales; carátula a
  ≤250 px sobre el color de su mitad (ADR 0049). Nunca porcentajes en la imagen pública (D4). Caché inmutable por
  contenido (los nombres y fotos cambian poco): entra en `IMMUTABLE_KINDS` con la versión por contenido existente.
- `bracket`: Publicación (1080×1350), Historia y Enlace, **solo texto** (`BracketFrame`): campeón, finalistas y rondas
  resumidas. Resuelve T11 sin ADR: ninguna carátula. Respeta audiencia como `tier` (imagen genérica si no se puede ver).
- Ambos en `SHARE_TARGET_KINDS` y en `chk_share_event_target_kind`.

### D10. Límites

`consumeAuthAttempt` por usuario: crear duelo 30/día (`duel-create:user:<id>`), votar 300/hora
(`duel-vote:user:<id>`), comentar en duelos 30/hora. Sin límite por IP adicional: todo exige sesión.

## Risks / Trade-offs

- [Duelos basura o masivos entre entidades aleatorias] → límite de creación, unicidad por par y sin listado público
  de duelos en la fase 1 (se llega por enlace o desde el catálogo).
- [El conteo al leer se vuelve caro con muchos votos] → índice por la PK; medir con el contador de consultas; un
  resumen materializado queda para cuando haya volumen (fase 2 lo necesitará igual para el agregado).
- [Mostrar "votó por X" en comentarios revela el voto] → aviso explícito en el formulario y en Privacidad; solo en
  comentarios propios que la persona decide publicar.
- [Borrar un artista/disco con duelos] → FKs `RESTRICT`, como comentarios: el catálogo no borra entidades con
  actividad social.
- [Fase grande] → las tareas se ordenan para poder commitear en dos tramos verificables: duelos (1–7) y cuadro (8–12).

## Migration Plan

Migraciones `0112_duels.sql` (tramo A) y `0113` del cuadro (tramo B), aditivas: tablas nuevas, columna nullable en `comment`, `CHECK` reconstruidos
(`comment`, `user_list.kind`, `user_list.entity_type`, `lamina_format`, `chk_share_event_target_kind`). Ninguna fila
existente cambia. Rollback: la migración inversa borra tablas y columna y restaura los `CHECK` (solo si no hay datos;
en producción se avanza con una migración nueva).

## Open Questions

- Nombre visible (T12): "Duelo" y "Cuadro" como nombres de trabajo en la UI hasta decidir la marca.
- Empate en un duelo (mismo número de votos): se muestra 50/50 sin ganador; no hace falta resolverlo en la fase 1.
