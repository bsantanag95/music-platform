# ADR 0065 — Backpressure en las colas hacia APIs externas y en el trabajo en segundo plano

## Estado

Aceptado (análisis de escalabilidad e infraestructura, 2026-12-04). Complementa la ADR 0011 (idempotencia de la ingesta), en la
que se apoya para descartar trabajo, y la ADR 0063 (transacciones cortas), que ya sacó la red de las transacciones. Resuelve el
punto C.8 de `scalability-infrastructure.md` sin la cola persistente de C.5: la cola que importa ya existe, en memoria.

## Contexto

La capacidad de la app para traer catálogo nuevo no la fija el servidor sino MusicBrainz: ~1 petición por segundo (1,1 s en el
cliente), unas 54 por minuto, y ningún escalado la sube. Un artista en frío pide hasta 20 páginas de discografía, más pertenencias;
un álbum, sus ediciones y créditos. En la práctica caben unas 5–10 entidades nuevas por minuto. Wikimedia (250 ms) y ListenBrainz
(500 ms) tienen colas del mismo tipo con menos carga.

Las tres colas eran una cadena de promesas FIFO, sin tope y sin prioridad:

1. **Sin tope ni descarte.** Con 100 tareas por delante, una página de artista en frío esperaba más de 2 minutos; la memoria crecía
   sin límite bajo una ráfaga.
2. **Sin prioridad.** Los refrescos programados con `after()` (ediciones, créditos, discografía, géneros, conciertos, perfil, espejo
   de carátulas) iban en la misma cola que la petición de alguien que espera la página.
3. **Sin plazo.** Un refresco que llevaba 10 minutos en cola se ejecutaba igual, gastando capacidad en trabajo que la próxima visita
   vuelve a programar de todos modos.
4. **Reintentos dentro del turno.** Tras un 503 o un timeout se dormía dentro de la tarea: una petición lenta bloqueaba la cola ~35 s.
5. **Sin señales.** Nada registraba la profundidad de la cola ni el trabajo perdido.

Aparte, `after()` no tenía tope de concurrencia: una ráfaga de visitas lanzaba un refresco por entidad y todos competían por el pool
de Postgres (5 conexiones) y por la CPU (`sharp`) con las peticiones.

## Decisión

**Una cola con ritmo y backpressure (`src/lib/paced-queue.ts`) para MusicBrainz, Wikimedia y ListenBrainz:**

- **Dos carriles** (`src/lib/work-lane.ts`, `AsyncLocalStorage`): `foreground` si una persona espera la respuesta (el valor por
  defecto), `background` para el trabajo programado. La cola atiende siempre primero el primer plano.
- **Primer plano que falla rápido.** Si la espera estimada (tareas de primer plano por delante × intervalo) supera 15 s, la tarea se
  rechaza al momento con `QueueBusyError`. Para quien llama equivale a la API caída: la página muestra lo que ya tiene en vez de
  quedarse colgada. El tope es por petición, no por página.
- **Segundo plano acotado y con caducidad.** Como mucho 200 tareas en cola (~4 min de capacidad de MusicBrainz); las que llegan con
  la cola llena se rechazan, y las que llevan más de 5 minutos se descartan sin ejecutarse. Descartar es seguro porque la próxima
  visita las vuelve a programar y la ingesta es idempotente (ADR 0011).
- **Promoción.** El carril es un objeto mutable: si una sincronización compartida (`singleFlight`) nació en segundo plano y una
  petición de primer plano se une a ella, sube a primer plano y sus tareas ya encoladas adelantan sin moverse.
- **Un intento por turno.** Los reintentos esperan fuera de la cola (respetando `Retry-After`, con tope de 10 s) y vuelven a pedir
  turno. Una tarea cuya `AbortSignal` se aborta sale de la cola sin gastar turno.
- **Aviso de saturación.** Cada rechazo o descarte se cuenta; como mucho una línea por minuto en el registro
  (`[musicbrainz] cola saturada: …`) con lo descartado y la cola por carril.

**`scheduleBackground` (`src/lib/background.ts`) en lugar de `after()` en los servicios que hablan con APIs externas:** programa con
`after()`, corre en el carril de segundo plano y con un tope de 3 tareas a la vez y 500 esperando; lo que no cabe se descarta y se
avisa. ESLint prohíbe importar `after` de `next/server` en `src/services/{catalog,concerts,discovery,genres,home}`. Hay dos excepciones
comentadas: `stage-covers.ts`, cuyo `after()` solo espera resoluciones de carátulas ya en curso, y `runTemplateNow`, una regeneración
que un admin pidió a mano y no debe descartarse. El resto de `after()` (marcar notificaciones, eventos de compartir, el contador de
consultas) escribe poco, no sale a la red y no se descarta.

## Consecuencias

- Bajo una ráfaga, el primer plano mantiene una espera acotada (≤ ~15 s por petición a MusicBrainz) y lo que se pierde es trabajo en
  segundo plano repetible. El catálogo tarda más en completarse, pero el sitio no se cuelga.
- Una página en frío puede fallar antes con la cola llena: se comporta como con MusicBrainz caído, un camino que ya existía.
- El ritmo sigue siendo **por proceso**. Con más de una instancia, la suma superaría el límite de MusicBrainz: antes de escalar en
  horizontal hace falta un limitador compartido (`scalability-infrastructure.md`). Las colas siguen en memoria y se pierden al
  reiniciar, lo que es aceptable por lo mismo que permite descartar.
- Los valores (15 s, 200, 5 min, 3, 500) son de partida: el aviso de saturación es la señal para ajustarlos.
