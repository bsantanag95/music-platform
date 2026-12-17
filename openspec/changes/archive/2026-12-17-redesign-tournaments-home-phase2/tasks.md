## 1. Datos

- [x] 1.1 Parámetros de la lista (`q`, `type`, `state`, `genre`, `sort`, `page`): lectura, valores por defecto y direcciones, con tests
- [x] 1.2 Servicio que une los cuatro formatos: visibilidad de cada uno, estado, cierre de la ronda o jornada en curso, orden, páginas y conteo por formato
- [x] 1.3 Búsqueda por título visible y participantes, y familias de género (al menos la mitad de los participantes)
- [x] 1.4 Medir en scratch con 2.000 torneos sembrados (D9) y aplicar índices o la tabla de familias solo si no cumple; borrar lo sembrado
- [x] 1.5 Completar las filas de la página por lotes: lados, voto de quien mira y ganador; sin avisos de N+1
- [x] 1.6 `getPlayHub` sin estantes; quitar los listados y conteos que nadie use

## 2. Interfaz

- [x] 2.1 Fila de torneo con miniaturas, datos, acción y créditos de las fotos
- [x] 2.2 Barra de búsqueda, filtros y orden: formulario `GET` con mejora en el cliente, «Quitar filtros» y anuncio del total
- [x] 2.3 Pestañas con número y filtros conservados
- [x] 2.4 Portada con la lista en lugar de los estantes, sin repetir lo destacado; la tanda de duelos conserva los suyos
- [x] 2.5 Las cuatro vistas con la misma lista, y sus estados vacíos
- [x] 2.6 Textos es/en y `pnpm run i18n:client-messages`; quitar las fichas y textos sin uso

## 3. Pruebas y documentación

- [x] 3.1 Tests de componente y de página: sin torneos, pocos, muchos, sin resultados, otro estado con resultados, terminados y sin JavaScript
- [x] 3.2 Smoke tests `play`, `live` y `leagues` contra la BD de scratch: los cuatro formatos, búsqueda, género, estados y título privado
- [x] 3.3 E2E: buscar, filtrar y abrir un torneo en `play.e2e.ts`, y F9 en `feature-map.md`
- [x] 3.4 `tournaments.md`, `business-rules.md` (género deducido) y Ayuda en es/en con su fecha en `INFO_PAGES`
- [x] 3.5 `openspec validate --strict`, `pnpm run verify` y build (R04 da falso positivo: la fecha de la Ayuda ya era la del día; los demás pasos, corridos a mano)
- [x] 3.6 Recorrido en el navegador a 1440, 820 y 390 px, sin sesión; con sesión lo cubren los E2E (teclado: controles nativos, sin recorrido aparte)
