# ADR 0073 — Contratos de la API verificados en las pruebas, con los esquemas del cliente como fuente

## Estado

Aceptado (auditoría de testing, fase 1, 2026-12-06). Operación en `docs/06-operations/contract-testing.md`; estrategia
general en `docs/06-operations/testing-strategy.md`.

## Contexto

- El cliente parsea cada respuesta de la API con un esquema zod (`apiFetch(ruta, Schema)`). Si el servidor cambia la forma de
  una respuesta, el cliente lanza `INTERNAL_ERROR` en producción aunque el servidor respondió 200.
- De 124 archivos de tests de route handlers, solo uno validaba la respuesta contra su esquema. Los mocks de servicios
  devolvían objetos parciales (`{ id: "u1" }`), así que un cambio de forma en un handler no lo detectaba ninguna prueba.
- Lo que se consume de MusicBrainz, Wikimedia y ListenBrainz estaba descrito solo como tipos de TypeScript, que no se
  comprueban sobre datos reales.
- El job `e2e` del CI no bloqueaba (`continue-on-error`) mientras se medía su estabilidad: llevaba 22 corridas seguidas en verde.

Herramientas como Pact resuelven contratos entre equipos y servicios distintos. Aquí hay un solo consumidor, el propio cliente
del mismo repositorio, y el contrato ya existe como código ejecutable.

## Decisión

1. **El esquema del cliente es el contrato.** Un análisis estático (`src/lib/api/contracts/analysis.ts`) arma
   `manifest.json`: ruta + método → esquemas. Si hay varios esquemas para la misma ruta, son respuestas alternativas y basta
   con cumplir uno.
2. **Toda respuesta de prueba se valida.** El setup de vitest envuelve `withErrorHandling`, y los E2E guardan cada respuesta
   `/api/` y las validan al final. Un 2xx debe cumplir el esquema; un error JSON debe tener la forma `{ error, code }` del
   catálogo.
3. **Guardas sobre el manifiesto.**
   - Debe estar al día.
   - Cada llamada del cliente debe acotarse a una ruta, un método y un esquema con nombre.
   - La ruta y el método deben existir en el servidor.
   - Cada ruta del servidor debe tener contrato o un motivo en `uncovered.ts`.
4. **Fixtures desde el esquema.** `sampleOf(Schema, overrides)` (`src/test/contract-fixtures.ts`) arma fixtures válidos, para
   que los mocks tengan la forma real sin escribirla a mano.
5. **Contratos de proveedor.** Esquemas zod de los campos que se leen, atados en compilación a los tipos de `types.ts`. Se
   validan sobre las respuestas grabadas en cada `pnpm test`, y contra las APIs reales a mano
   (`scripts/check-provider-contracts.ts`), fuera del CI.
6. **El job `e2e` pasa a bloquear.**

Sin dependencias nuevas: zod, typescript (análisis), vitest y Playwright ya estaban.

## Consecuencias

- Un cambio de forma en una respuesta, un método que el cliente llama y el servidor no exporta, o un error fuera del catálogo
  fallan en `pnpm test` o en el E2E, no en producción.
- Los esquemas en línea (`z.object(...)` dentro de la llamada) dejan de estar permitidos en `apiFetch`: deben tener nombre y
  exportarse. Se movieron 8 a `src/lib/api/schemas/` y 2 se exportaron desde `share.ts`.
- 80 tests de rutas tenían fixtures que no cumplían el contrato, sobre todo ids que no son UUID v4 o campos que se sumaron al
  esquema después. Se corrigieron; ninguno ocultaba un bug del servidor.
- Los contratos de proveedor encontraron que MusicBrainz manda `artist.type: null`: el tipo y `mapArtistType` lo admiten ahora.
- La validación de los E2E corre en un proceso aparte con `tsx`, porque Playwright no resuelve el alias `@/` dentro de `src/`.
- Rutas del servidor sin llamada `apiFetch`: 31, listadas con su motivo. Se cubren a medida que el cliente las use.
