## Why

Los "mundiales" de votación son uno de los formatos de música más compartidos en TikTok y X, y encajan con lo que ya
funciona en la plataforma (Láminas, tier list). `docs/05-features/tournaments.md` fija la dirección y la auditoría con
mockups (`mockups/torneos-2026-12/`, dirección D) eligió el diseño. Esta es la fase 1: lo que funciona sin comunidad
grande, con un usuario solo, y deja la base (el duelo como objeto) para el voto comunitario de la fase 2.

## What Changes

- **Enfrentamientos directos (duelos):** cualquier persona con sesión enfrenta dos artistas, dos discos o dos canciones.
  Un solo duelo por par (sin orden): si ya existe, se lleva al existente. Votos de una cuenta por duelo, cambiables;
  los porcentajes se ven después de votar.
- **Página propia del duelo** `/<locale>/duels/<id>`: duelo vertical de un toque (dirección D), resultado tras votar,
  comentarios con el sistema existente (respuestas, likes, moderación), botón Compartir e imagen del enlace.
- **Votar sin sesión:** quien no tiene cuenta toca un lado, se le invita a entrar y, al autenticarse, su voto se emite
  (intención `duelo`, como las intenciones de Lámina y de comentario). El voto nunca cuenta sin cuenta.
- **Cuadro personal (torneo de eliminación directa en modo personal):** una Lámina de autor nueva, `user_list` con
  `kind = 'bracket'`, de 4, 8, 16, 32 o 64 artistas, discos o canciones, armada desde una discografía, una lista o a
  mano, con siembra por la nota del dueño. Se juega duelo por duelo (pila en el teléfono) o por ronda (quiniela en
  escritorio), con "Resolver por mis notas" y "No conozco a ninguno". Nace privada, como toda Lámina.
- **Lámina del cuadro solo con texto** (sin carátulas: vale igual para 16 que para 64) y su página pública.
- Entradas: "Enfrentar con…" en artista, disco y canción; "Cuadro" entre los formatos de `/me/cards`.
- Registro: ADR nuevo (duelo como objeto compartido, cuadro como Lámina de autor, intención de voto), migración nueva,
  docs de dominio, datos, API y Ayuda/Privacidad.

## Goals

- Que un duelo se pueda crear, votar, comentar y compartir desde el primer usuario.
- Que el cuadro personal se pueda jugar completo y compartir como Lámina.
- Dejar el voto protegido en la base (uno por cuenta y duelo) y el duelo listo para sumar votos de torneos en la fase 2.

## Non-Goals

- Resultado comunitario agregado, "Arma la tuya" sobre un cuadro, historial cara a cara entre torneos (fase 2).
- Hub "Jugar" en el header, presencia en Inicio, sección Torneos en artista y perfil (fases 2 y 3).
- Grupo contra grupo, fase de grupos, ligas, modo en vivo, video (fases posteriores).
- Imagen "Mi voto" y formato Publicación del duelo (fase 3).
- Cuadros de 128 (el formato y la Lámina lo admitirían; se deja fuera por el volumen de juego).
- Entradas del feed por duelos o votos.

## Capabilities

### New Capabilities
- `duels`: creación de enfrentamientos directos, unicidad por par, voto, visibilidad del resultado, límites.
- `duel-page`: la página del duelo (votar, resultado, comentarios, compartir, sin sesión) y sus entradas desde el catálogo.
- `duel-vote-intent`: conservar el voto de quien entra para votar y emitirlo al autenticarse.
- `bracket-laminas`: el cuadro personal como Lámina de autor (armar, sembrar, jugar, página pública, imagen).

### Modified Capabilities
- `comment-permalink`: un comentario puede pertenecer a un duelo; su página enlaza al duelo.
- `comment-box`: el formulario y la fila admiten el duelo como objeto y muestran el lado votado por el autor.
- `share-images`: imágenes por objeto para `duel` (Enlace e Historia) y `bracket` (Publicación, Historia, Enlace).
- `share-events`: `duel` y `bracket` entre los tipos aceptados.

## Impact

- **Base:** migración `0112` (tablas `duel`, `duel_vote`; `comment.duel_id` y su CHECK; `user_list.kind` y
  `entity_type` para `bracket`; tabla `bracket_pick`; `chk_share_event_target_kind`). Espejo en `src/db/schema.ts`.
- **Servicios:** `src/services/duels/` nuevo; `src/services/laminas/` (cuadro); `src/services/social.ts` (objetivo
  `duel`); `src/services/share/` (cargadores y marcos `DuelFrame`, `BracketFrame`); `src/lib/laminas/intent.ts`.
- **API:** `/api/duels` (crear, leer, votar), `/api/me/cards` (cuadro), comentarios con objetivo `duel`; contratos.
- **UI:** página `/duels/[id]`, creación de duelo, editor y juego del cuadro, botón "Enfrentar con…", mensajes es/en.
- **Docs:** ADR 0082, `tournaments.md`, `domain-model.md`, `business-rules.md`, `sql-model.md`, `04-api/contracts.md`,
  `sharing.md`; páginas Ayuda y Privacidad (es/en).
