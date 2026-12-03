## 1. Consulta

- [x] 1.1 `withWideReleaseBoost` en `mb-query.ts`; `recordingFreeQuery` y la frase exacta sin artista lo usan
- [x] 1.2 Tests de `mb-query.test.ts` (forma, escape, filtros envolviendo la consulta entera)

## 2. Orden

- [x] 2.1 `groupPopularity` y `rank.popularity` en `songs.ts`
- [x] 2.2 Tests en `songs.test.ts`: `blinding lights` (búsqueda normal y modo de elección), nivel antes que notoriedad, `groupPopularity`

## 3. Documentación y verificación

- [x] 3.1 `docs/04-api/contracts.md` (orden de `type=song`)
- [x] 3.2 `pnpm run verify` + `smoke-test-recording-search.ts` contra la BD de scratch
