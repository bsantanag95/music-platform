## 1. Contexto en el modo de elección

- [ ] 1.1 `songs.ts`: para cada grupo sin apariciones conocidas, elegir de las ediciones de su grabación identidad (de la respuesta ya recibida) el release-group en el orden de las apariciones (estudio primero, luego el año más antiguo)
- [ ] 1.2 Una consulta local en lote por `mbid`: si existe, va en `albums` (carátula vía `withAlbumCovers`); si no, `releaseContext: { title, year }`
- [ ] 1.3 Tipo y esquema (`SongGroupResult.releaseContext`); tests del servicio (local conocido, contexto de texto, prefiere estudio, sin solicitudes extra)

## 2. Bienvenida

- [ ] 2.1 `useTargetSearch` lleva `releaseContext` al contexto de la canción (sin carátula) y `NowPlayingPicker` lo muestra; test

## 3. Documentación, medición y verificación

- [ ] 3.1 Spec `catalog-search` (delta), `docs/04-api/contracts.md`, `docs/05-features/onboarding.md`
- [ ] 3.2 Medir `GET /api/catalog/search?type=song&purpose=pick` antes y después (mismas consultas) y anotarlo en `design.md`
- [ ] 3.3 `pnpm run verify`
