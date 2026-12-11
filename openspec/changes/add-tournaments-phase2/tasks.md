## 1. Datos

- [x] 1.1 `drizzle/0114_tournaments.sql`: `tournament`, `tournament_entry`, ~~`tournament_standing`~~ (el resultado va en `tournament`), `user_list.tournament_id`
      (CHECK con `kind = 'bracket'`, único parcial por dueño y torneo), `bracket_pick.automatic`; backfill de un torneo
      por cuadro existente con `automatic = true`; `share_event` admite `tournament`
- [x] 1.2 Espejo en `src/db/schema.ts` y `docs/03-data/sql-model.md`; aplicar en la BD de scratch

## 2. Reglas puras

- [x] 2.1 ~~`src/lib/brackets/preferences.ts`~~ en `community.ts`: `bracketPreferences(seeds, picks)` → `(winner, loser)[]` solo de elecciones
      no automáticas, con tests
- [x] 2.2 `src/lib/brackets/community.ts`: Bradley-Terry (MM con prior, iteraciones acotadas) y `resolveCommunityBracket`
      (directos → estimado → nota → siembra, con `directVotes` y `basis` por cruce)
- [x] 2.3 Tests de propiedades: determinismo, simetría, monotonía, siempre un campeón; casos de ejemplo de la spec

## 3. Servicios

- [x] 3.1 `brackets.ts`: crear el torneo al crear un cuadro; `automatic` por elección en `setBracketPicks` (la mano
      reescribe lo automático); ~~marcar `result_stale_at`~~ triggers de 0114 suben `change_version` en la misma transacción
- [x] 3.2 Crear un cuadro en el torneo de otro ("Arma la tuya"): visible para quien lo pide, copia participantes y
      siembra de origen, devuelve el existente si ya lo tiene
- [x] 3.3 `src/services/tournaments/`: `recomputeTournament` (advisory lock, carga cuadros que cuentan, escribe
      resultado y posiciones), `getTournamentPage` (recalcula en línea si está viejo; 404 sin cuadro público visible),
      título del torneo
- [x] 3.4 Marcar torneos como viejos al borrar un cuadro, al ocultarlo o mostrarlo por moderación y al desactivar o
      eliminar una cuenta (con triggers, no en cada servicio); la suspensión social no filtra (ADR 0083)
- [x] 3.5 `getEntityTournaments` (palmarés + presencia + duelos con el voto de quien mira) y `listProfileBrackets`, por
      lote y sin N+1

## 4. API

- [x] 4.1 ~~`POST /api/me/cards` con origen `tournament`~~ `POST /api/tournaments/[id]/play` (sirve desde un cuadro y desde la página del
      torneo); esquemas zod, cliente, `pnpm run api:contracts`
- [x] 4.2 Intención `?lamina=<id>` → `/me/cards?desde=<id>` muestra la invitación con «Arma la tuya» listo cuando la Lámina es un cuadro
      (no crea nada sin un toque con sesión, spec tournaments)
- [x] 4.3 Tests de ruta: creación, existente, cuadro no visible, sin sesión; `docs/04-api/contracts.md`

## 5. Interfaz

- [x] 5.1 Editor del cuadro: "Resolver por mis notas" y "No conozco a ninguno" mandan `automatic: true`; aviso de que no
      cuentan como voto
- [x] 5.2 Página pública del cuadro: "Arma la tuya" (o "Tu cuadro") y "Ver el torneo"
- [x] 5.3 Página `/<locale>/tournaments/[id]`: cuadro de la comunidad con votos y criterio por cruce, jugadas (o cuántas
      faltan), cuadros públicos, metadatos y Compartir
- [x] 5.4 Sección "Torneos" en artista, disco y canción
- [x] 5.5 Sección de cuadros en el perfil según audiencia
- [x] 5.6 Mensajes es/en; `pnpm run i18n:client-messages`

## 6. Compartir

- [x] 6.1 Cargador `targets/tournament.ts` (reutiliza el marco del cuadro, sin `TournamentFrame` aparte) en los tres formatos, imagen
      genérica sin página
- [x] 6.2 `tournament` en tipos de objeto, `share_event` y tests de render

## 7. Docs y páginas informativas

- [x] 7.1 ADR 0083; `domain-model.md`, `business-rules.md`, `sharing.md`, `tournaments.md` (fase 2 implementada, T10)
- [x] 7.2 Ayuda y Privacidad (elecciones anónimas en el resultado comunitario) en es/en, fecha en `INFO_PAGES`

## 8. Verificación

- [x] 8.1 `scripts/smoke-test-tournaments.ts` contra scratch (backfill, Arma la tuya, cuadro de la comunidad con 3 jugadas,
      automáticas que no cuentan, cuadro oculto que deja de contar), registrado en `ci-list.ts` y `smoke-tests.md`
- [ ] 8.2 E2E: jugar el cuadro de otra persona y ver la página del torneo; `feature-map.md`
- [ ] 8.3 `pnpm run verify -- --full` y recorrido en el navegador
