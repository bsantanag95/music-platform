# ADR 0096 — Tope de espera propio para las búsquedas en MusicBrainz

## Estado

Aceptado (2026-12-24). Amplía el ADR 0065 (backpressure en las colas salientes) sin cambiar sus valores. Medición en
`docs/06-operations/load-testing.md`, sección «Búsqueda: primer byte y tope de espera».

## Contexto

- **La búsqueda es la única página que ya tiene algo que mostrar mientras espera a MusicBrainz.** `/search` envía primero lo
  local, en el primer trozo de la respuesta (≈ 120 ms), y completa por streaming con MusicBrainz (openspec: speed-up-search).
- **MusicBrainz admite una petición por segundo para todo el sitio** (ADR 0067), y ninguna instancia más sube esa capacidad.
- **Con varias búsquedas a la vez, la parte remota esperaba su turno hasta el tope general de 15 s** del primer plano
  (ADR 0065). Medido con 15 búsquedas distintas a la vez: p50 de 8 s y p95 de 16 s hasta el último byte.
  - Mientras tanto, la página ya mostraba lo local, pero sin la lista completa ni el salto directo al artista.
  - Esas búsquedas además retenían turnos que necesitan las páginas de artista o disco que se abren en frío, y esas páginas
    no tienen nada que mostrar sin MusicBrainz.

## Decisión

- **Tope por llamada.** La cola (`src/lib/paced-queue.ts`) acepta `maxWaitMs` en cada tarea de primer plano.
  - Se rechaza al encolar si la espera estimada lo supera.
  - Sale de la cola si sigue esperando cuando se cumple: la estimación no ve el turno compartido entre instancias.
  - Una tarea que ya tiene turno termina aunque tarde más.
- **Las búsquedas por texto usan 4 s** (`SEARCH_MAX_WAIT_MS` en `src/services/musicbrainz/client.ts`): `searchArtist`,
  `searchReleaseGroup` y `searchRecording`.
  - Al cortarse, la búsqueda degrada como con MusicBrainz caído: muestra lo local con el aviso `RemoteFailedNotice`.
  - El resto del primer plano conserva los 15 s.
- **Motivo propio en la métrica.** Esos rechazos cuentan como `capped_wait` en `external_api_queue_rejections_total`, no
  como `foreground_wait`.
  - La alerta `ExternalApiQueueSaturated` sigue midiendo solo las páginas que se quedan sin datos.
  - Una búsqueda que se queda con lo local es una degradación prevista.

## Consecuencias

- **El peor caso de una búsqueda bajo carga queda en ≈ 4 s más la respuesta de MusicBrainz**, en vez de 15 s.
  - A cambio, bajo carga algunas búsquedas no traen lo remoto: ni los resultados que aún no están en el catálogo ni el salto
    directo cuando hay una coincidencia exacta única.
  - La persona puede repetir la búsqueda, y una búsqueda que sí obtuvo respuesta queda 10 minutos en la caché del proceso.
- **Las búsquedas descartadas dejan turnos libres** para las páginas en frío, que no tienen alternativa local.
- **No resuelve la capacidad.** Con más búsquedas distintas por segundo que turnos, una parte siempre se quedará sin lo
  remoto.
  - La solución de fondo es no depender de la cola para buscar artistas y discos: un índice local a partir del volcado de
    MusicBrainz. Queda como exploración aparte.
