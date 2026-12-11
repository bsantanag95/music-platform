## 1. Datos

- [x] 1.1 Migración `0115`: `tournament.format`, formatos `g8`…`g64`, ronda 0 y slots hasta 95 en `bracket_pick`; espejo en `schema.ts`
- [x] 1.2 `docs/03-data/sql-model.md` y ADR 0084

## 2. Reglas puras

- [x] 2.1 `src/lib/brackets/groups.ts`: grupos por bombos, duelos, tabla con desempate, clasificados
- [x] 2.2 `seed.ts`: `bracketRounds` y compañía según el formato (fase de grupos + eliminación); búsqueda de ronda por número
- [x] 2.3 `community.ts`: preferencias y cuadro de la comunidad con grupos
- [x] 2.4 Tests unitarios y de propiedades

## 3. Servicios y API

- [x] 3.1 `brackets.ts`: crear con formato, validar elecciones de grupo, "Arma la tuya" con el formato
- [x] 3.2 `recompute.ts` y `tournaments.ts`: resultado y página con grupos; campeones de cuadros de grupos
- [x] 3.3 Esquemas de la API (formato, ronda 0, slots), `api:contracts`
- [x] 3.4 Imágenes del cuadro y del torneo con el antetítulo del formato

## 4. Interfaz

- [x] 4.1 `BracketCreateForm`: elegir formato y tamaño
- [x] 4.2 `BracketEditor`: jugar la fase de grupos (pila y quiniela por grupo), resolver por grupo
- [x] 4.3 `BracketRoundsView`: tablas de grupos + eliminación; página del torneo (la comunidad pasa sus duelos de grupo como ronda 0
      y la misma vista arma las tablas)
- [x] 4.4 Mensajes es/en; `i18n:client-messages`

## 5. Cierre

- [x] 5.1 Smoke test `smoke-test-bracket-groups.ts` y su registro
- [x] 5.2 E2E: armar y jugar un cuadro de grupos
- [ ] 5.3 Docs (`tournaments.md`), Ayuda es/en; `pnpm run verify -- --full`
