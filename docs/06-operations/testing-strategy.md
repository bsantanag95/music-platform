# Estrategia de testing

Qué tipo de prueba cubre qué, dónde corre y qué falta. Esta página parte de la auditoría de testing del 2026-12-06: no basta con
probar que las funcionalidades funcionan, también hay que probar que **siguen funcionando bajo presión y cuando algo falla**.
El detalle de cada pieza está en `verification.md` (verify, E2E, propiedades, CI), `smoke-tests.md` y `contract-testing.md`.

## Estado por tipo

| Tipo | Objetivo | Estado | Dónde |
|---|---|---|---|
| **Unit** | Comportamiento individual | ✅ ~870 archivos de vitest y 17 de propiedades (`fast-check`, semilla fija) | `pnpm test`, job `build` del CI |
| **Integration** | Integración entre componentes | ✅ 40 smoke tests contra un Postgres 18 efímero, con `fetch` mockeado | `pnpm run smoke:ci`, job `integration` (bloquea) |
| **E2E** | Flujos completos | ✅ 9 flujos en Playwright contra un build de producción. **Bloquea desde 2026-12-06**: llevaba 22 corridas seguidas en verde con `continue-on-error` | `pnpm run test:e2e`, job `e2e` |
| **Contract** | Compatibilidad entre servicios | ✅ Desde 2026-12-06: cliente↔servidor (cada respuesta de los tests de rutas y de los E2E contra el esquema del cliente) y proveedores (MusicBrainz, Wikimedia, ListenBrainz) | `contract-testing.md` |
| **Chaos** | Tolerancia a fallos | ⚠️ Las protecciones existen (backpressure ADR 0065, timeouts de BD, límites compartidos ADR 0067, drenaje ADR 0069, guarda de transacciones ADR 0063); solo hay pruebas unitarias sueltas, ninguna de punta a punta | Fase 2 |
| **Load** | Rendimiento bajo carga | ❌ Sin pruebas | Fase 3 |
| **Stress** | Encontrar límites | ❌ No se conoce el límite real (peticiones por segundo, pool, memoria) | Fase 3 |
| **Spike** | Aumentos repentinos | ❌ El backpressure no se ha probado con un pico real | Fase 3 |
| **Soak** | Degradación prolongada | ❌ No se ha medido; `/api/metrics` (ADR 0071) ya publica memoria, event loop y colas | Fase 3 |

## Plan

1. **Contratos y E2E bloqueante**: hecho (2026-12-06, ADR 0073). Ver `contract-testing.md`.
2. **Tolerancia a fallos (chaos)**: smoke tests con fallos inyectados en el CI. MusicBrainz lento, con 503 o con timeout;
   Wikimedia caído; una conexión de Postgres terminada (`pg_terminate_backend`); un bloqueo que dispare `lock_timeout`; el pool
   agotado. En cada caso se comprueba que la app degrada bien: respuesta `{ error, code }`, sin 500 en cascada, la cola
   descarta trabajo en segundo plano y no lo que espera una persona, y readiness y health siguen respondiendo. Se hace dentro
   del proceso, sin dependencias nuevas; Toxiproxy queda como opción si hace falta simular la red.
3. **Carga, estrés, pico y resistencia**: escenarios de **k6** (binario aparte, sin dependencias npm) contra `next start` y un
   catálogo sintético grande en la BD de scratch, sin salida a internet, leyendo `/api/metrics` durante la prueba. Se lanzan a
   mano o en un workflow nocturno (`workflow_dispatch`), no en cada PR: son lentos, y en un runner compartido los tiempos no son
   fiables.

## Herramientas

| Herramienta | Para qué | Estado |
|---|---|---|
| vitest + Testing Library | Unit, componentes, route handlers | En uso |
| fast-check | Propiedades de funciones puras | En uso |
| Playwright | E2E | En uso |
| zod (esquemas del cliente y de proveedor) | Contratos | En uso; no hace falta Pact: hay un solo consumidor (el propio cliente) y el contrato ya vive en el código |
| k6 | Carga, estrés, pico, resistencia | Recomendada (fase 3) |
| Toxiproxy | Fallos de red reales | Opcional (fase 2), solo si la inyección dentro del proceso no alcanza |
