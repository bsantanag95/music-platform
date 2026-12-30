# Estrategia de testing

Qué tipo de prueba cubre qué, dónde corre y qué falta. Esta página parte de la auditoría de testing del 2026-12-06: no basta con
probar que las funcionalidades funcionan, también hay que probar que **siguen funcionando bajo presión y cuando algo falla**.
El detalle de cada pieza está en `verification.md` (verify, E2E, propiedades, CI), `smoke-tests.md` y `contract-testing.md`.

## Estado por tipo

| Tipo | Objetivo | Estado | Dónde |
|---|---|---|---|
| **Unit** | Comportamiento individual | ✅ ~870 archivos de vitest y 17 de propiedades (`fast-check`, semilla fija) | `pnpm test`, job `build` del CI |
| **Integration** | Integración entre componentes | ✅ 41 smoke tests contra un Postgres 18 efímero, con `fetch` mockeado | `pnpm run smoke:ci`, job `integration` (bloquea) |
| **E2E** | Flujos completos | ✅ 9 flujos en Playwright contra un build de producción. **Bloquea desde 2026-12-06**: llevaba 22 corridas seguidas en verde con `continue-on-error`. Desde 2026-12-30 los flujos corren también en Android y iPhone simulados (ver «Dispositivos de los E2E») | `pnpm run test:e2e`, job `e2e` |
| **Contract** | Compatibilidad entre servicios | ✅ Desde 2026-12-06: cliente↔servidor (cada respuesta de los tests de rutas y de los E2E contra el esquema del cliente) y proveedores (MusicBrainz, Wikimedia, ListenBrainz) | `contract-testing.md` |
| **Chaos** | Tolerancia a fallos | ✅ Desde 2026-12-06 (ADR 0074): `chaos-external` (MusicBrainz 503, sin red o colgado; Wikimedia caído; cola saturada) y `chaos-db` (pool agotado, `statement_timeout`, `lock_timeout`, conexiones terminadas), con los route handlers reales y Postgres real | `smoke-tests.md`, job `integration` (bloquea) |
| **Permisos** | Que nadie lea ni cambie lo de otra persona | ✅ Desde 2026-12-29: toda ruta y método de la API clasificado por quién puede llamarlo; dos cuentas reales prueban cada recurso con dueño, con el pedido del propio dueño como control | `access-matrix.md`, job `integration` (bloquea) |
| **Accesibilidad** | Que la aplicación se pueda usar con lector de pantalla, con la voz o con baja visión | ✅ Desde 2026-12-30: axe (WCAG 2.2 AA) en las páginas con contenido, sin y con sesión, en escritorio y móvil, y en los menús y diálogos abiertos. No prueba el teclado ni el lector de pantalla | `accessibility.md`, job `e2e` (bloquea) |
| **Load** | Rendimiento bajo carga | ✅ Desde 2026-12-24 (ADR 0095): k6 contra un build de producción sobre una base dedicada con catálogo sintético; línea base medida (30 usuarios, 0 errores; la búsqueda, limitada por la cola de MusicBrainz) | `load-testing.md`, `pnpm run load -- load` (a mano) |
| **Stress** | Encontrar límites | ✅ Medido el 2026-12-29: hasta 200 usuarios virtuales sin errores; una instancia va cómoda hasta unos 50 y lo primero que se agota es la CPU del proceso de Node | `load-testing.md` (a mano) |
| **Spike** | Aumentos repentinos | ✅ Medido el 2026-12-29: de 5 a 150 usuarios en 10 s, sin errores; lenta durante el pico y se recupera sola | `load-testing.md` (a mano) |
| **Soak** | Degradación prolongada | ✅ Medido el 2026-12-24: 60 min con 20 usuarios, sin errores ni fuga de memoria | `load-testing.md` (a mano) |

## Plan

1. **Contratos y E2E bloqueante**: hecho (2026-12-06, ADR 0073). Ver `contract-testing.md`.
2. **Tolerancia a fallos (chaos)**: hecho (2026-12-06, ADR 0074). Ver la sección siguiente.
3. **Carga, estrés, pico y resistencia**: hecho (2026-12-24, ADR 0095). Escenarios de **k6** (binario aparte, sin dependencias
   npm) contra `next start` sin salida a internet, sobre una base dedicada `…loadtest…` (no la de scratch) con un catálogo
   sintético grande, leyendo `/api/metrics` durante la prueba. Se lanzan a mano o con el workflow `load.yml`
   (`workflow_dispatch`), nunca en cada PR: son lentos, y en un runner compartido los tiempos no son fiables. Primero la línea
   base, después los umbrales. Ver `load-testing.md`.

## Tolerancia a fallos

Dos smoke tests en el job `integration` inyectan fallos dentro del proceso (`scripts/smoke-lib/chaos.ts`: un `fetch` con un
modo por proveedor y una cola que reemplaza `after()`) y con SQL real desde una conexión aparte. No miden milisegundos: comparan
el resultado y el orden en que terminan las peticiones.

| Fallo | Qué se exige | Script |
|---|---|---|
| MusicBrainz responde 503 o sin red | Búsqueda con coincidencia local: 200 `remoteFailed` y sin caché. Sin coincidencia: 502 `{ error, code }`. 3 intentos, no más | `chaos-external` |
| MusicBrainz colgado | La búsqueda termina por el timeout del cliente y degrada. La ficha de un artista cacheado responde antes, sin esperarla | `chaos-external` |
| MusicBrainz y Wikimedia caídos | La ficha cacheada responde 200. La actualización del perfil en segundo plano termina sin lanzar ni escribir, y sin rechazos sin atrapar | `chaos-external` |
| Cola de MusicBrainz saturada | Lo que no cabe en la espera de primer plano responde al momento con `{ error, code }` y no llega a MusicBrainz | `chaos-external` |
| Pool agotado | Readiness 503 y liveness 200. Una petición normal espera su conexión y responde 200 al liberarse. Readiness vuelve a 200 | `chaos-db` |
| Sentencia descontrolada | Se cancela (`57014`) y la conexión vuelve a servir | `chaos-db` |
| Tabla bloqueada por otra transacción | La ficha falla con `{ error, code }` (`lock_timeout`, `55P03`) en vez de colgarse. Readiness sigue en 200. Al soltar el bloqueo, la ficha vuelve | `chaos-db` |
| Conexiones terminadas por Postgres | Lo que cae en una conexión muerta falla con la forma estándar, y el pool se cura solo en pocas rondas, también si se corta a mitad de una transacción (parche de postgres.js, ADR 0087) | `chaos-db` |

Hallazgo: postgres.js no reintenta tras un failover. Las peticiones que llegan antes de que detecte el cierre fallan (en
Windows, `ECONNRESET` y luego `57P01`) hasta que abre conexiones nuevas. Se acepta, porque reintentar a ciegas podría repetir
escrituras. Detalle en el ADR 0074.

Ya tenían prueba propia: el drenaje ante `SIGTERM` (`pnpm run check:shutdown`, ADR 0069) y el tope del segundo plano
(`src/lib/background.test.ts`).

## Dispositivos de los E2E

`E2E_DEVICE` elige el dispositivo (`e2e/lib/device.ts`). Va uno por corrida: los flujos dejan rastro en la cuenta de prueba (un duelo
descartado no vuelve), así que cada dispositivo necesita sus datos recién sembrados.

| `E2E_DEVICE` | Motor | En el CI |
|---|---|---|
| `chromium` (por defecto) | Chromium de escritorio | Sí |
| `android` | Chromium, pantalla y toque de un Pixel 7 | Sí |
| `iphone` | WebKit, pantalla y toque de un iPhone 15 | Sí |
| `safari` | WebKit de escritorio | No, a mano: comparte motor con `iphone` |

En local, WebKit se instala una vez con `pnpm exec playwright install webkit`. No es Safari ni un iPhone real: detecta diferencias del motor,
no las del sistema (teclado en pantalla, barras del navegador, permisos).

- **HTTPS:** el build de producción manda `upgrade-insecure-requests` y cookies `Secure`. Chrome exceptúa `localhost`, WebKit no: por http
  la página queda sin estilos, sin JavaScript y sin sesión. Los dispositivos con WebKit pasan por `e2e/lib/https-proxy.ts`, con un certificado
  de un día creado con `openssl`, en vez de relajar las cabeceras. Por lo mismo, un build de producción en `http://localhost` no se puede
  probar a mano en Safari.
- **Video:** el WebKit de Playwright puede no traer `MediaRecorder`. Ahí el test comprueba que la app no ofrezca crear el video.
- **Contrato de la API:** WebKit entrega vacío el cuerpo de una respuesta que descartó al cambiar de página; esas no se validan.
- **Límite conocido:** al recargar un cuadro en juego, «Atrás» pulsado antes de que la página termine de arrancar no sale del juego: todavía no
  lo escuchan ni Next ni `usePlayView`. Medido en WebKit, son unas centésimas de segundo tras hidratar. Después funciona.

## Herramientas

| Herramienta | Para qué | Estado |
|---|---|---|
| vitest + Testing Library | Unit, componentes, route handlers | En uso |
| fast-check | Propiedades de funciones puras | En uso |
| Playwright | E2E | En uso |
| zod (esquemas del cliente y de proveedor) | Contratos | En uso; no hace falta Pact: hay un solo consumidor (el propio cliente) y el contrato ya vive en el código |
| k6 | Carga, estrés, pico, resistencia | En uso (ADR 0095), binario aparte, a mano o por `workflow_dispatch` |
| Inyección dentro del proceso (`scripts/smoke-lib/chaos.ts`) | Tolerancia a fallos | En uso (ADR 0074) |
| Toxiproxy | Fallos de red reales entre procesos | Opcional, solo si la inyección dentro del proceso no alcanza |
