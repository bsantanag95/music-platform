## 1. Servicio

- [x] 1.1 `src/services/tournaments/crowned.ts`: `listMostCrowned(type, limit)` con la consulta agregada (D1), orden y puestos (D2), filas resueltas (D3)
- [x] 1.2 Tests del orden y de los puestos compartidos (función pura); smoke `tournaments`: umbral de 2 torneos, orden, privados cuentan

## 2. Interfaz

- [x] 2.1 `MostCrownedBlock` en `TournamentsView` (vista `brackets`, sin filtros, página 1) con selector por `crowned` (D4)
- [x] 2.2 Página `/tournaments/brackets/crowned?type=…` con 50 filas; metadatos; `pnpm run i18n:client-messages`
- [x] 2.3 Textos es/en en `duels.json`; tests del componente y de la página

## 3. Textos públicos y docs

- [x] 3.1 Ayuda (es/en) y fecha en `info-pages.ts`
- [x] 3.2 `docs/05-features/tournaments.md`

## 4. Verificación

- [x] 4.1 `pnpm run verify` con smoke, `npx vitest run src/test src/i18n scripts`, recorrido en el navegador (es/en, móvil)
