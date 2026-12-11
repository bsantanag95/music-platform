## 1. Datos

- [x] 1.1 Migración `0116`: `duel.kind/opens_at/closes_at`, índice parcial del par, trigger de la ventana; `league`, `league_season`,
      `league_division`, `league_entry`, `league_match`; `moderation_action.league_id`; `share_event` admite `league`
- [x] 1.2 `schema.ts`, `sql-model.md`, ADR 0085

## 2. Reglas puras (`src/lib/leagues/`)

- [x] 2.1 Calendario (círculo), puntos, tabla y ascenso/descenso, con tests y propiedades

## 3. Servicios y API

- [x] 3.1 `src/services/leagues/`: crear (límite, validaciones), empezar temporada, cerrar vencidos, página, estante
- [x] 3.2 Duelos: tipo, ventana, `DUEL_CLOSED`, listados solo directos, contexto de liga en `getDuel`
- [x] 3.3 Rutas `POST /api/leagues`, `POST /api/leagues/<id>/seasons`; moderación `league`; contratos y errores
- [x] 3.4 Compartir: objetivo `league`

## 4. Interfaz

- [x] 4.1 `/leagues/<id>` y `/leagues/new`
- [x] 4.2 Duelo de liga: miga, ventana, reparto al cerrar
- [x] 4.3 Jugar: estante "Ligas" y "Crea una liga"
- [x] 4.4 Mensajes es/en, `i18n:client-messages`, `api:contracts`

## 5. Cierre

- [x] 5.1 Smoke `smoke-test-leagues.ts` y su registro
- [x] 5.2 E2E: crear una liga y votar en su jornada
- [x] 5.3 Docs (`tournaments.md` T7, reglas, contratos), Ayuda y Privacidad es/en; checks completos
