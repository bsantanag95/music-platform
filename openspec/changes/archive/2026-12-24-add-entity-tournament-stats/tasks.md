## 1. Servicio

- [x] 1.1 `getEntityTournaments`: `players` (sumas de `tournament.stats` por siembra, D2) en torneos con página y ≥ 3 jugadas
- [x] 1.2 `crownedBy`: cuadros visibles para quien mira con la final ganada por la entidad (D4), hasta 6, y su total visible
- [x] 1.3 Smoke `tournaments`: cifras sumadas entre dos torneos, privados incluidos; lista según seguidor / no seguidor / sin sesión

## 2. Interfaz

- [x] 2.1 `EntityTournamentsSection`: bloque «Lo que dicen los cuadros» y «Lo coronaron» (también en el bloque de Comunidad del artista)
- [x] 2.2 Textos es/en en `laminas.json`; tests del componente

## 3. Textos públicos y docs

- [x] 3.1 Privacidad y Ayuda (es/en): los cuadros que alguien puede ver aparecen también en la ficha de su campeón; fechas en `info-pages.ts`
- [x] 3.2 `docs/05-features/tournaments.md`: sección de la fase 2

## 4. Verificación

- [x] 4.1 `pnpm run verify` con smokes, `npx vitest run src/test src/i18n scripts`, E2E y recorrido en el navegador
