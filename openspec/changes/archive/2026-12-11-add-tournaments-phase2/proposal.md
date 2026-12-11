## Why

La fase 1 (`add-tournaments-phase1`) dejó el cuadro personal: cada persona juega sola su torneo y comparte su campeón.
El bucle viral de `docs/05-features/tournaments.md` (§8) necesita el paso siguiente: que quien ve un cuadro compartido
pueda **jugar el mismo torneo** ("Arma la tuya") y que todas esas jugadas sumen un **resultado de la comunidad**. Es la
fase 2 del plan (§12), y también la que lleva los torneos a las páginas del catálogo y al perfil, donde hoy no se ven.

## What Changes

- **Torneo como objeto compartido:** cada cuadro pertenece a un torneo (sus participantes). El cuadro original lo crea; los
  que nacen con "Arma la tuya" se suman a él con los mismos participantes y la misma siembra, y cada persona lo juega
  entero por su cuenta. Los cuadros de la fase 1 pasan a tener cada uno su torneo.
- **"Arma la tuya" sobre un cuadro:** desde la página pública de un cuadro (y desde la nueva página del torneo), con sesión
  abre un cuadro propio nuevo, privado y sin elecciones; sin sesión, la intención de Lámina existente lleva al registro y
  vuelve al mismo lugar.
- **Resultado de la comunidad:** cada elección hecha a mano es una preferencia por pares ("A le ganó a B"). El cuadro de la
  comunidad resuelve cada cruce con los votos directos entre esos dos; si no hay, con un modelo de comparación por pares
  (Bradley-Terry) sobre todas las preferencias del torneo; si tampoco alcanza, con la nota media de la casa y, al final, la
  siembra. Se muestra desde 3 jugadas y siempre dice cuántos votos respaldan cada cruce.
- **"Resolver por mis notas" y "No conozco a ninguno" no votan:** la elección queda marcada como automática y no cuenta
  para la comunidad (`tournaments.md` §5.4). **Cambio de comportamiento** respecto de la fase 1, donde no se distinguían.
- **Página del torneo** `/<locale>/tournaments/<id>`: el cuadro de la comunidad como planilla, cuántas personas lo jugaron,
  "Arma la tuya" y los cuadros públicos de quienes lo jugaron. Se puede compartir: imagen solo texto con el campeón de la
  comunidad.
- **Sección "Torneos" en artista, disco y canción:** palmarés (campeón o finalista de la comunidad en torneos públicos con
  3 jugadas o más), en cuántos torneos aparece y sus duelos ("Vota ahora"), con el reparto solo para quien votó.
- **Perfil:** los cuadros que la persona armó o jugó, con su campeón, respetando la audiencia de cada uno.
- Registro: migración nueva, ADR nuevo (torneo como agregado de cuadros personales, qué cuenta como voto), docs de
  dominio, datos, API, Ayuda y Privacidad (las elecciones cuentan de forma anónima en el resultado comunitario).

## Goals

- Que un cuadro compartido se pueda jugar por otra persona con un toque y que su jugada sume.
- Que el resultado de la comunidad sea explicable (votos por cruce visibles) y estable con pocas jugadas.
- Que los torneos se vean donde ya se mira la música: la ficha del artista, el disco, la canción y el perfil.

## Non-Goals

- Hub "Jugar" en el header, Inicio con y sin sesión, imagen "Mi voto" y formatos verticales del duelo (fase 3).
- Fase de grupos, ligas, temporadas, modo en vivo y video (fases 4 a 6).
- Torneos con calendario o rondas que se cierran: la comunidad suma jugadas personales, sin fecha de cierre.
- Notificaciones y entradas del feed por jugadas ("tu torneo ya tiene 10 jugadas"): fase 3, con Inicio.
- Que el copiador cambie los participantes: un torneo tiene participantes fijos (sí puede cambiar su siembra).
- Porcentaje de duelos ganados en la ficha de una entidad (T10 se resuelve como "solo historial cara a cara").

## Capabilities

### New Capabilities
- `tournaments`: el torneo como conjunto fijo de participantes al que pertenecen los cuadros; "Arma la tuya"; qué cuenta
  como voto; cómo se resuelve el cuadro de la comunidad y desde cuántas jugadas se muestra.
- `tournament-page`: la página pública del torneo, su visibilidad, título, imagen para compartir y moderación.
- `entity-tournaments-section`: la sección "Torneos" de artista, disco y canción (palmarés, presencia en torneos, duelos).
- `profile-tournaments`: los cuadros armados y jugados en el perfil, según su audiencia.

### Modified Capabilities
- `bracket-laminas`: "Resolver por mis notas" y "No conozco a ninguno" marcan la elección como automática; el cuadro
  pertenece a un torneo y su página ofrece "Arma la tuya" y el enlace al torneo.
- `share-images`: nuevo objeto compartible `tournament` (imagen solo texto con el campeón de la comunidad).
- `share-events`: `tournament` entre los tipos de objeto válidos.

## Impact

- **Base de datos:** migración `0114`: tablas `tournament` y `tournament_entry`, `user_list.tournament_id`,
  `bracket_pick.automatic`, resultado materializado por torneo; `share_event` admite `tournament`.
- **Código:** `src/lib/brackets/` (agregación y Bradley-Terry, puros), `src/services/laminas/brackets.ts`, servicio nuevo de
  torneos, rutas `/api/tournaments/*` y `POST /api/me/cards` con origen torneo, páginas de torneo, secciones en artista,
  disco, canción y perfil, cargador y marco de imagen `tournament`.
- **Docs:** ADR nuevo, `domain-model.md`, `business-rules.md`, `sql-model.md`, `contracts.md`, `sharing.md`,
  `tournaments.md` (fase 2 y T10), `feature-map.md`; Ayuda y Privacidad en es/en.
- **Sin dependencias nuevas.** Bradley-Terry se implementa a mano (iteración MM, pocas decenas de líneas).
