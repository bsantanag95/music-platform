## 1. Reglas puras

- [x] 1.1 `winner_stays` en `BracketLayout`, formatos `w4`…`w64`, tamaño libre de 4 a 64 y `bracketFinalRound` = N − 1 en `src/lib/brackets/seed.ts`
- [x] 1.2 Duelos del formato en `bracketRounds` (el ganador conserva su lado) y corte de todo lo posterior en `applyPick` (D2)
- [x] 1.3 `src/lib/brackets/winner-stays.ts`: racha, mejor racha, cadena, quiénes cayeron y cuántos faltan
- [x] 1.4 Orden de entrada: sorteo, los fuertes al final y a mano
- [x] 1.5 Tests unitarios y de propiedades: N − 1 duelos, nadie que perdió vuelve, el código para compartir va y vuelve, la suma de victorias es el número de duelos

## 2. Base de datos

- [x] 2.1 Migración `0129` (D3), espejo en `src/db/schema.ts` y `docs/03-data/sql-model.md`; aplicarla en scratch
- [x] 2.2 Ronda final en SQL en un solo lugar, usada por el feed y Mis juegos, con test sobre todos los formatos

## 3. Servidor y API

- [x] 3.1 `createBracket` con `layout: "winner_stays"` y `entryOrder`; esquemas zod y cliente; rechazar instrumento y cuenta oficial
- [x] 3.2 `setBracketPicks`, `joinTournament` y juego sin cuenta con el formato; `setBracketSeeds` lo rechaza; `setBracketParticipants` vuelve a sortear con `random`
- [x] 3.3 Recálculo: `bestRun`, terminadas y campeón más repetido, con `result` y `finalist_seed` nulos (D7)
- [x] 3.4 Listado, contadores, vista previa, palmarés, perfil y Mis juegos; fuera de «Los más coronados», de «Lo que dicen los cuadros» y del cuadro destacado (D8)
- [x] 3.5 Tests de servicio y de ruta, `api:contracts`, `contracts.md`; smoke nuevo `winner-stays` en la lista del CI

## 4. Alta

- [x] 4.1 `/winner-stays/new` sobre `GameCreateLayout` y `EntrantPicker`: orden de entrada con su «?», vista previa tapada o en orden
- [x] 4.2 Opción en «Crear» de Torneos y de Mis juegos

## 5. Jugar

- [x] 5.1 Extraer de `BracketPlay` las piezas comunes (lado, foto y crédito, «Escuchar», foco) sin cambiar su comportamiento
- [x] 5.2 `WinnerStaysPlay`: duelo, racha, «No conozco a…», «Duelo anterior» con aviso, teclado, anuncios y movimiento reducido
- [x] 5.3 `WinnerStaysTower`: completa hasta 14, resumida desde 15, línea en el teléfono y lista de los que cayeron
- [x] 5.4 Tests de componentes, con 4, 14, 15 y 64 participantes

## 6. Páginas

- [x] 6.1 Página de la partida: antes (quiénes, sin el orden si es al azar), a medias y final con campeón, mejor racha y cadena; editar participantes
- [x] 6.2 Página pública de la partida y página del torneo con «Con quién termina la gente» y las rachas
- [x] 6.3 Vista `/tournaments/winner-stays`, pestaña y filas de la lista
- [x] 6.4 Actividad, perfil y ficha: textos con el nombre del formato

## 7. Compartir

- [x] 7.1 Imagen de la partida (una foto o carátula con crédito, D11) y del torneo; sin opción de video en este formato

## 8. Textos y documentación

- [x] 8.1 Textos es/en e `i18n:client-messages`; tests de `src/test` y `src/i18n`
- [x] 8.2 ADR nuevo; `tournaments.md`, `business-rules.md`, `feature-map.md`; Ayuda en ambos idiomas con su fecha en `src/lib/info-pages.ts`

## 9. Verificación

- [x] 9.1 E2E: crear, jugar hasta el campeón, cambiar un duelo anterior y jugar sin cuenta; correr los E2E completos antes de integrar
- [x] 9.2 `pnpm run verify` con smoke `winner-stays`, `brackets`, `bracket-groups` y `tournaments`; navegador a 390 y 1280 px con 12 y 32 participantes
