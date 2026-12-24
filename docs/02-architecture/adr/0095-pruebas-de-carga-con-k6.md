# ADR 0095 — Pruebas de carga con k6, base dedicada y línea base antes de umbrales

## Estado

Aceptado (auditoría de testing, fase 3, 2026-12-24; change `add-load-tests`). Cómo correrlas y la línea base medida en
`docs/06-operations/load-testing.md`; estrategia general en `docs/06-operations/testing-strategy.md`.

## Contexto

- Las fases 1 (contratos y E2E, ADR 0073) y 2 (tolerancia a fallos, ADR 0074) dejaron la carga como el único tipo de prueba sin
  cubrir. No se sabía cuántas personas a la vez aguanta una instancia ni qué se agota primero: el pool de Postgres, la cola de
  las APIs externas (ADR 0065), el render de páginas o las imágenes para compartir.
- Los tiempos no se pueden medir en los smoke tests (`ci-list.test` prohíbe `performance.now`): en un runner compartido no son
  fiables y harían inestable el CI.
- La app ya publica lo necesario para ver qué pasa por dentro durante una prueba: `/api/metrics` (ADR 0071) con peticiones y
  latencia por ruta, trabajo en segundo plano, cola de APIs externas, memoria y retraso del event loop.
- Los E2E ya levantan un build de producción sin salida a internet (`serverEnv()` en `e2e/lib/env.ts`).

## Decisión

1. **k6 como binario aparte.** Los escenarios (`load/*.js`) son JavaScript plano que solo importa módulos de k6; no hay
   dependencia npm ni paso de build. Se instala aparte (winget en Windows, `grafana/setup-k6-action` en CI).
2. **Un recorrido, cinco perfiles.** `load/lib/journey.js` mezcla visitantes sin sesión (~80 %) y personas con sesión (~20 %)
   que entran, valoran, añaden a su lista y miran la actividad. `smoke`, `load`, `stress`, `spike` y `soak` solo cambian el
   perfil de usuarios virtuales. Cada petición lleva una etiqueta `group` para leer los percentiles por grupo de rutas.
3. **Base dedicada.** La prueba corre sobre una base cuyo nombre lleva la palabra `loadtest` (por defecto
   `music_platform_loadtest`, en el mismo servidor que `DATABASE_URL`). El orquestador la crea, la migra y aborta con cualquier
   otro nombre. Ni la BD real ni `music_platform_scratch` (smoke tests y E2E) se tocan, y la siembra no distorsiona a las demás
   pruebas.
4. **Catálogo sintético determinista y grande.** `scripts/load/seed.ts` inserta por lotes 3 000 artistas, 30 000 discos,
   300 000 canciones, 1 000 personas y 150 000 valoraciones (tamaño `m`; `s` es un sexto para iterar rápido). Usa semilla fija,
   MBID con prefijo `10ad0000-` y catálogo marcado como sincronizado, así ninguna página intenta completarlo desde MusicBrainz.
5. **Límites de entrada reales.** El servidor confía en un proxy (`AUTH_TRUSTED_PROXY=1`) y cada usuario virtual manda su propia IP
   en `X-Forwarded-For`, de modo que los límites compartidos en Postgres (ADR 0067) trabajan y pesan como en producción. Las 429 se
   cuentan aparte (`rate_limited`) y no fallan la corrida.
6. **Línea base antes de umbrales.** Una corrida falla solo por respuestas 5xx, errores de red y checks de contenido. Los
   percentiles por grupo se registran y no fallan nada hasta que el dueño fije umbrales con los números medidos (cambio posterior).
7. **Solo a mano.** `pnpm run load -- <escenario>` en local, o el workflow `load.yml` con `workflow_dispatch`. Nunca en un push,
   un PR ni un horario: un test lo exige. Cada corrida guarda en `load/.results/` (fuera de git) el resumen de k6, una lectura de
   `/api/metrics` cada 10 s, el stderr del servidor y los datos de la máquina.

## Consecuencias

- Medir la capacidad tras un cambio que afecte rendimiento cuesta un comando, y el resultado se puede comparar con la línea base
  porque el catálogo y el recorrido son los mismos.
- Los tiempos son de la máquina donde corren y k6 le quita CPU al servidor si comparten equipo. Para números finos, k6 corre
  desde otra máquina contra `LOAD_BASE_URL`. Los del runner de GitHub son orientativos.
- Mide una sola instancia. Varias réplicas, el balanceador y la CDN quedan fuera (auditoría de escalabilidad).
- Las rutas que dependen de MusicBrainz, Wikimedia o ListenBrainz se miden en su modo degradado: sin user agent fallan cerrado,
  como en los E2E.
- La contraseña de las personas sintéticas está en el script: solo vale en la base desechable que la guarda exige por nombre.

## Alternativas descartadas

- **Artillery o autocannon (npm).** Serían una dependencia nueva, y autocannon no modela recorridos con sesión.
- **Sembrar en `music_platform_scratch` con prefijo.** Es más simple, pero mezcla miles de filas con las de los smoke tests y los E2E
  y cambia sus planes de consulta.
- **`AUTH_TRUSTED_PROXY=0`, como los E2E.** Apaga las claves por IP y mide un servidor más liviano que el de producción.
- **Umbrales de tiempo desde el principio.** Sin una medición propia serían números inventados; la línea base va primero.
