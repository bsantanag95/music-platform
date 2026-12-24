## Why

La auditoría de testing (2026-12-06, `docs/06-operations/testing-strategy.md`) dejó la carga como el único tipo de prueba sin cubrir:
no sabemos cuántas personas a la vez aguanta la aplicación, qué se degrada primero (el pool de Postgres, la cola de las APIs externas, el
render de páginas, las imágenes para compartir) ni si algo crece sin parar en una sesión larga. Las fases 1 (contratos y E2E) y 2
(tolerancia a fallos) ya están hechas; esta es la 3, y conviene tenerla antes de un lanzamiento.

## What Changes

- Escenarios de **k6** (binario aparte, sin dependencias npm) en `load/`: humo, carga, estrés, pico y resistencia, sobre un mismo recorrido
  mixto de visitantes sin sesión y personas con sesión.
- Una **BD aparte** `music_platform_loadtest`, creada y migrada por script, con un **catálogo sintético grande** (artistas, discos,
  canciones, personas, valoraciones, listas, torneos) sembrado con prefijo propio. Ni `music_platform_scratch` ni la BD real se tocan.
- Un **orquestador** (`pnpm run load -- <escenario>`): compila, levanta `next start` sin salida a internet (el mismo entorno que los E2E),
  corre k6, lee `/api/metrics` durante la prueba y guarda el resumen en `load/.results/`.
- Tráfico realista para los **límites de entrada**: el servidor confía en un proxy (`AUTH_TRUSTED_PROXY=1`) y cada usuario virtual manda su
  propio `X-Forwarded-For`, así los límites compartidos en Postgres trabajan como en producción en lugar de saltarse.
- **Línea base primero**: la primera corrida no falla por tiempos, solo por errores 5xx y por checks de contenido. Con sus números se
  proponen umbrales (p95 por grupo de rutas) y los decide el dueño en un cambio posterior.
- Un workflow de GitHub Actions **solo a mano** (`workflow_dispatch`), nunca por PR.

## Goals

- Saber la capacidad actual y qué recurso se agota primero, con datos medidos y repetibles.
- Poder repetir la medición tras un cambio que afecte rendimiento, con un solo comando.
- No contaminar ninguna base que usen otras pruebas ni salir a internet.

## Non-Goals

- Fijar umbrales de tiempo o SLOs ahora (se deciden con la línea base).
- Probar la infraestructura de producción (balanceador, CDN, autoescalado, réplicas): siguen pendientes en la auditoría de escalabilidad.
- Medir las APIs externas (MusicBrainz, Wikimedia, ListenBrainz): sin user agent fallan cerrado, como en los E2E.
- Optimizar lo que se encuentre: cada hallazgo va en su propio cambio.

## Capabilities

### New Capabilities
- `load-tests`: escenarios de carga reproducibles (humo, carga, estrés, pico, resistencia) contra un build de producción aislado, con su
  BD y catálogo sintético propios, sin salida a internet, línea base antes de umbrales y ejecución manual o por `workflow_dispatch`.

### Modified Capabilities
<!-- Ninguna: no cambia el comportamiento de la aplicación. -->

## Impact

- Nuevo: `load/` (escenarios k6 en JavaScript, sin dependencias npm), `scripts/load/` (crear la BD, sembrar, orquestar),
  `.github/workflows/load.yml`, `load/.results/` en `.gitignore`.
- `package.json`: script `load` (sin dependencias nuevas). k6 se instala aparte (winget en Windows, `grafana/setup-k6-action` en CI).
- Docs: `docs/06-operations/testing-strategy.md` (fase 3 hecha), nueva `docs/06-operations/load-testing.md`, ADR 0095.
- La aplicación no cambia. Si la siembra o el recorrido necesitan algo del código, solo se reutiliza (servicios, `serverEnv`).
