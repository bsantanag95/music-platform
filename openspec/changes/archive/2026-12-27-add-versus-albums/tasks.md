## 1. Reglas puras

- [x] 1.1 `versus` en `BracketLayout`, formatos `v3`…`v20`, cruces independientes en `bracketRounds`, `applyPick` y `livePicks`
- [x] 1.2 `src/lib/brackets/versus.ts`: marcador, fin, empate, ventaja irremontable y resultado de la comunidad (D3, D4, D9)
- [x] 1.3 Propuesta de canciones fuera, armado por orden, fuerza y azar, e intercambio a mano (D5, D6)
- [x] 1.4 `versusPalette` con contraste mínimo y color de reserva (D8)
- [x] 1.5 Tests unitarios y de propiedades: nadie repetido, un cruce no altera otro, la suma del marcador y los saltos es el número de cruces, contraste siempre suficiente

## 2. Base de datos

- [x] 2.1 Migración (D2), espejo en `src/db/schema.ts` y `docs/03-data/sql-model.md`; aplicarla en scratch

## 3. Servidor y API

- [x] 3.1 Canciones de un disco con duración, nota propia y nota de la casa en `POST /api/me/game-entrants`, trayendo las pistas si faltan
- [x] 3.2 Alta con `layout: "versus"`, lados y pares validados; editar los cruces antes de jugar
- [x] 3.3 Elecciones, empate, «Arma la tuya» y juego sin cuenta, con el empate incluido en lo guardado
- [x] 3.4 Recálculo y página del torneo (D9)
- [x] 3.5 Listado, contadores, actividad, perfil, Mis juegos y ficha del disco; exclusiones de D10
- [x] 3.6 Tests de servicio y de ruta, `api:contracts`, `contracts.md`; smoke nuevo `versus` en la lista del CI

## 4. Alta

- [x] 4.1 `/versus/new` sobre `GameCreateLayout`: dos discos, canciones que compiten, cuántos cruces, armado e intercambio
- [x] 4.2 Aviso del duelo ya existente del mismo par (D11)
- [x] 4.3 Elección «El disco entero» o «Canción por canción» en «Enfrentar con…», y opción en «Crear» de Torneos y de Mis juegos

## 5. Jugar

- [x] 5.1 `VersusPlay`: campos, marcador, salto, cruce anterior, teclado, anuncios, movimiento reducido y «Escuchar»
- [x] 5.2 Pregunta final con empate
- [x] 5.3 Tests de componentes con 3, 12 y 20 cruces y títulos largos

## 6. Páginas

- [x] 6.1 `VersusRows` («Dos listas»): resultado propio y reparto de la comunidad
- [x] 6.2 Página de la partida, propia y pública, y página del torneo
- [x] 6.3 Vista `/tournaments/versus`, pestaña y filas de la lista

## 7. Compartir

- [x] 7.1 Imagen tipográfica de la partida y del torneo, sin opción de video

## 8. Textos y documentación

- [x] 8.1 Textos es/en e `i18n:client-messages`; tests de `src/test` y `src/i18n`
- [x] 8.2 ADR nuevo; `tournaments.md`, `business-rules.md`, `feature-map.md`; Ayuda en ambos idiomas con su fecha

## 9. Verificación

- [x] 9.1 E2E: crear desde una ficha, jugar con empate, ver la comunidad y jugar sin cuenta; correr los E2E completos antes de integrar
- [x] 9.2 `pnpm run verify` con smoke `versus`, `winner-stays`, `brackets`, `bracket-groups` y `tournaments`; navegador a 390 y 1280 px
