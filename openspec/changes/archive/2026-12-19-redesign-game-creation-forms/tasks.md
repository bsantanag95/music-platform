## 1. Datos

- [x] 1.1 Mover `proposeSeeds` y `scoreValue` a `src/lib/brackets/` como funciones puras, usadas por el servicio sin cambiar resultados, con tests
- [x] 1.2 `POST /api/me/game-entrants`: participantes por ids o por discografía, con imagen, crédito y nota, en lote; validación, sesión y tests de la ruta
- [x] 1.3 `GET /api/me/game-entrants/suggestions`: hasta 12, valorados y luego favoritos, solo base propia; tests
- [x] 1.4 Cliente tipado y esquemas, `pnpm run api:contracts`, y `docs/04-api/contracts.md`
- [x] 1.5 Comprobar con `countQueries` que resolver 64 participantes no repite consultas

## 2. Piezas compartidas

- [x] 2.1 `HelpTip`: puntero, toque, teclado, Escape, posición en el borde y anuncio, con tests
- [x] 2.2 Marco del alta: ruta, título con ayuda, columnas, barra inferior en pantallas angostas y un solo botón
- [x] 2.3 Selector de participantes: buscador, imágenes en un pedido, sugerencias, errores y créditos de las fotos
- [x] 2.4 Lista de elegidos: simple u ordenable, con flechas, arrastre y anuncio
- [x] 2.5 Estado de cada formato como funciones puras con tests: cuadro, grupos, músicos, en vivo y liga
- [x] 2.6 Vistas previas de eliminación (con fechas opcionales), grupos y liga sobre las funciones del juego; tests de 4 a 64 participantes

## 3. Formularios

- [x] 3.1 Cuadro: las cinco fuentes, discografía editable, filtros de valoraciones, favoritos y listas, formato y nombre propuesto
- [x] 3.2 Cuadro de músicos: instrumento, sugerencias debajo del buscador, bandas y orden
- [x] 3.3 En vivo: orden, duración, inicio validado, calendario y motivos cuando no se puede crear
- [x] 3.4 Liga: participantes por división, cadencia, plazas, tablas y confirmación al quitar una división con participantes
- [x] 3.5 La invitación de `?from=` en `/brackets/new` sigue funcionando sobre el marco nuevo
- [x] 3.6 Textos es/en, sin notas ni claves sin uso, y `pnpm run i18n:client-messages`

## 4. Pruebas y documentación

- [x] 4.1 Tests de los tres formularios: vacío, incompleto, listo, rechazo del servidor, cambio de tipo y nombre editado
- [x] 4.2 Test que compara la primera ronda de la vista previa con la del cuadro creado
- [x] 4.3 E2E F7, F11 y F12 con el flujo nuevo, y `feature-map.md`
- [x] 4.4 Smoke tests de cuadros, en vivo y ligas contra la BD de scratch
- [x] 4.5 `tournaments.md`, y Ayuda en es/en con su fecha si describe la creación
- [x] 4.6 Recorrido en el navegador de los tres formularios a 1440, 820 y 390 px, en es/en y con teclado
- [x] 4.7 `openspec validate --strict`, `pnpm run verify` y build
