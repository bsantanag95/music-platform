## 1. Datos

- [x] 1.1 Migración `duel_skip` (confirmar el número), espejo en `schema.ts` y `sql-model.md`; aplicarla solo a la BD de scratch
- [x] 1.2 Servicio de descarte (idempotente, solo duelos directos); votar borra el descarte; `unvotedBy` excluye lo descartado
- [x] 1.3 `POST /api/duels/[id]/skip` con esquema, cliente, límites, tests, `contracts.md` y `pnpm run api:contracts`
- [x] 1.4 `getDuels(ids, viewerId)` en lote, compartiendo la lógica de `getDuel`
- [x] 1.5 Elección del cuadro destacado: jugadas de 7 días, rotación diaria (función pura con tests y fecha inyectada) y cuadros ya jugados
- [x] 1.6 Vista previa ligera del cuadro: primeros cruces, quién pasó y formato de grupos
- [x] 1.7 `getPlayHub`: tanda, lugar destacado, estantes sin repetir y qué formatos faltan; revisar el aviso de N+1

## 2. Zona destacada

- [x] 2.1 `imageCredit` con enlaces al archivo y a la licencia; línea de créditos y desplegable «Créditos de las fotos»
- [x] 2.2 `DuelCard`: crédito en todos sus usos, disposición ancha, ← y →, y acciones de descartar y seguir
- [x] 2.3 Tanda de duelos: posición, avance, foco, anuncios y final
- [x] 2.4 Cuadro destacado dibujado, con su botón según sesión; 2 cruces en el teléfono
- [x] 2.5 Torneo en vivo destacado

## 3. Resto de la página

- [x] 3.1 `SectionHeading` con tamaño menor y estantes sin lo destacado
- [x] 3.2 Formatos sin contenido, compartiendo las opciones de «Crear»
- [x] 3.3 Página del torneo: una sola invitación a jugar
- [x] 3.4 Textos es/en y `pnpm run i18n:client-messages`

## 4. Pruebas y documentación

- [x] 4.1 Tests de componente y de página: con y sin sesión, un solo duelo, todo votado, sin cuadro, en vivo, grupos y error al descartar
- [x] 4.2 `smoke-test-duels.ts` y `smoke-test-play.ts` ampliados, contra la BD de scratch
- [x] 4.3 E2E: recorrer la tanda con sesión en `play.e2e.ts`, y F9 en `feature-map.md`
- [x] 4.4 Privacidad y Ayuda en es/en con su fecha en `INFO_PAGES`; `tournaments.md` y `data-licensing.md`
- [x] 4.5 `openspec validate --strict`, `pnpm run verify` y build
- [x] 4.6 Recorrido en el navegador a 1440, 820 y 390 px: hoy, con torneo en vivo, con y sin sesión
