# Pruebas de contrato

La API propia y las APIs externas tienen un contrato escrito como esquema zod, y las pruebas lo comprueban sobre respuestas
reales. La decisión está en el ADR 0073; la estrategia general de testing, en `testing-strategy.md`.

## 1. Contrato cliente ↔ servidor (API propia)

**El contrato es lo que el cliente parsea.** Cada llamada `apiFetch(ruta, Schema, init)` valida la respuesta con `Schema`; si el
servidor devuelve otra forma, el cliente lanza `INTERNAL_ERROR` ("La respuesta del servidor no tiene la forma esperada") y el
usuario ve un error aunque el servidor respondió 200. `docs/04-api/contracts.md` lo describe en prosa; los esquemas de
`src/lib/api/schemas/` son su forma ejecutable.

### Manifiesto

`src/lib/api/contracts/manifest.json` dice qué esquemas usa el cliente para cada ruta y método. Lo genera un análisis estático
(`src/lib/api/contracts/analysis.ts`):

```bash
pnpm run api:contracts           # regenerar tras añadir o cambiar una llamada a apiFetch
pnpm exec tsx scripts/generate-api-contracts.ts --check   # solo comprobar
```

El análisis:

- sigue los helpers del archivo que arman la ruta (`releasePath(id)`, `const path = …`) y los wrappers locales de `apiFetch`
  (`lamina(path, init)`);
- lee el método desde un literal, un ternario, `{ method }` con un parámetro tipado (`method: "PUT" | "DELETE"`) o un helper
  `json("POST", body)`;
- solo asigna a cada llamada las rutas que exportan su método.

Varios esquemas para la misma ruta y método son **respuestas alternativas** (`/api/catalog/search` según `type`;
`/api/me/cards` según sea lámina o tier list): la respuesta debe cumplir al menos uno.

Un esquema debe tener nombre y estar exportado (no `z.object(...)` en línea ni una constante local de un componente). Si no, el
análisis no puede cargarlo y la prueba del manifiesto lo marca. `z.null()` en línea sí vale: es el 204 sin cuerpo (el código de
cliente usa `NoContentResponseSchema`, para no importar zod).

El código de cliente pasa los esquemas diferidos (ADR 0078): `const diarySchemas = lazySchemas(() => import("./schemas/diary"))` y
`apiFetch(path, diarySchemas.ListenEntryResponseSchema)`. El análisis resuelve `diarySchemas.X` al módulo del `import()`; el
argumento de `lazySchemas` debe ser una flecha que devuelve `import("…")` con una ruta literal.

### Dónde se valida

| Dónde | Qué valida | Cómo |
|---|---|---|
| **Tests de route handlers** (vitest) | Cada respuesta de un handler en cualquier prueba | `src/test/setup.ts` envuelve `withErrorHandling`. Una respuesta que incumple hace que la llamada al handler lance `Contrato de la API incumplido`, con el esquema y quién lo usa. |
| **E2E** (Playwright) | Cada respuesta `/api/` que recibe el navegador en los flujos | `e2e/lib/test.ts` guarda las respuestas en `e2e/.contracts/samples.jsonl`. El teardown global las valida con `tsx` (`e2e/lib/contracts-cli.ts`) y hace fallar la corrida si alguna incumple. Playwright no resuelve el alias `@/` de `src/`, por eso se valida en un proceso aparte. |
| **Guardas** (`src/lib/api/contracts/manifest.test.ts`) | Ver la lista siguiente | Prueba de vitest |

Las guardas comprueban que:

- el manifiesto está al día;
- toda llamada `apiFetch` se acota a una ruta, un método y un esquema con nombre;
- toda ruta y método que llama el cliente existe en el servidor (detecta un 405 o un 404 antes de producción);
- cada esquema existe;
- toda ruta del servidor tiene contrato o un motivo en `src/lib/api/contracts/uncovered.ts`, y esa lista no tiene entradas viejas.

En cualquiera de esos puntos, una respuesta de error (4xx/5xx) JSON debe tener la forma `{ error, code }` con un código del
catálogo (`docs/04-api/errors.md`). Un error sin cuerpo solo se acepta en rutas que el cliente no llama (`/api/metrics` responde
404 vacío a propósito), y un 499 (el cliente abortó) no se revisa.

### Fixtures que cumplen el contrato

Como los tests de route handlers validan la respuesta, el mock de un servicio debe devolver algo con la forma real. Para no
escribir objetos enormes a mano:

```ts
import { sampleOf, testUuid } from "@/test/contract-fixtures";
import { LaminaDetailSchema } from "@/lib/api/schemas/laminas";

const lamina = sampleOf(LaminaDetailSchema, { id: ID, title: "Mis discos" });
mocks.createLamina.mockResolvedValue(lamina);
expect(await response.json()).toEqual({ lamina });
```

`sampleOf` arma el valor mínimo válido (opcionales fuera, `nullable` en `null`, arrays vacíos o de su largo mínimo, textos y
números que respetan sus mínimos) y le mezcla los overrides en profundidad. Si un refinamiento no se puede adivinar, lanza con
los motivos y se completa con overrides. `testUuid(n)` da un UUID v4 válido: zod 4 rechaza ids como
`00000000-0000-0000-0000-000000000001` o `"u1"`, así que un fixture con esas ids incumple el contrato aunque el código sea
correcto. Una prueba (`src/test/contract-fixtures.test.ts`) comprueba que `sampleOf` sabe armar cada esquema del manifiesto.

### Al cambiar la API

1. Cambiar el handler y el esquema de `src/lib/api/schemas/` en el mismo cambio (y `docs/04-api/contracts.md`).
2. Si cambia una llamada del cliente: `pnpm run api:contracts`.
3. Una ruta nueva que el cliente no llama con `apiFetch` va a `uncovered.ts` con su motivo (`no-json`, `fetch-directo` o
   `sin-llamador`).

## 2. Contratos de proveedor (MusicBrainz, Wikimedia, ListenBrainz)

`src/services/{musicbrainz,wikimedia,listenbrainz}/provider-contract.ts` describen, como esquemas zod, **solo los campos que la
app lee** de cada respuesta. Cada esquema se declara con el tipo de `types.ts` (`z.ZodType<MBArtistDetail>`): si uno cambia
sin el otro, no compila. Las claves que no se leen se ignoran, así que el proveedor puede sumar campos sin romper nada.

- **Respuestas grabadas** (`src/services/provider-contracts.test.ts`, en `pnpm test`): cada JSON de `__fixtures__/` debe
  cumplir el esquema que le toca según su nombre, y todo fixture nuevo debe caer en una regla. ListenBrainz todavía no tiene
  fixture grabado; solo lo cubre la comprobación en vivo.
- **APIs reales** (`scripts/check-provider-contracts.ts`): pide los mismos objetos de los fixtures (Pink Floyd, *The Dark
  Side of the Moon*) a través de los clientes de la app (mismo user agent y cola) y los valida. No corre en CI porque depende
  de servicios externos. Correrlo a mano antes de tocar un mapper o si una ingesta empieza a fallar:

  ```bash
  pnpm exec tsx --env-file=.env scripts/check-provider-contracts.ts
  ```

  Si falla, el proveedor cambió un campo que la app lee: regrabar el fixture, adaptar `types.ts`, el esquema y el mapper.

Primer hallazgo (2026-12-06): MusicBrainz manda `artist.type: null` en relaciones de artistas sin tipo (fixture de Mötley Crüe),
y `types.ts` lo declaraba `string`. El tipo pasó a `string | null` y `mapArtistType` acepta `null`; antes funcionaba solo
porque la comparación con `"Person"` no distingue `null` de `undefined`.
