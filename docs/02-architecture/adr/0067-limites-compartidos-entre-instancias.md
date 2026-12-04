# ADR 0067 — Límites compartidos entre instancias en Postgres y health checks

## Estado

Aceptado (análisis de escalabilidad e infraestructura, 2026-12-04). Completa la ADR 0065 (backpressure en las colas salientes),
que dejó el ritmo por proceso, y reemplaza el limitador en memoria de `auth.md` §4. No introduce Redis (C.3 de
`scalability-infrastructure.md` sigue diferido).

## Contexto

Para correr más de una instancia detrás de un balanceador faltaban tres cosas:

1. **El ritmo hacia las APIs externas era por proceso.** Cada cola (`src/lib/paced-queue.ts`) espaciaba sus peticiones según su
   propio reloj: con dos instancias, MusicBrainz recibiría ~2 peticiones por segundo, el doble de su límite, y bloquearía la IP.
   Lo mismo con Wikimedia y ListenBrainz.
2. **El rate limiting de entrada era por proceso.** Los intentos de login, registro, recuperación de contraseña y demás se
   contaban en un `Map` en memoria: con N instancias, un atacante tenía N veces el límite nominal y el contador se perdía en
   cada reinicio.
3. **No había health checks.** Un balanceador o un orquestador no tenía cómo saber si una instancia estaba viva ni si podía
   atender (llegar a la base).

## Decisión

**Postgres es el estado compartido.** Las instancias ya comparten la base, así que los dos límites viven ahí (migración `0105`),
en tablas `UNLOGGED` (sin WAL: más baratas, y un corte las vacía, lo mismo que un reinicio vaciaba la memoria) y con la lógica en
funciones SQL atómicas que la app solo llama (`src/db/shared-limits.ts`):

- **`reserve_rate_slot(service, interval_ms)`** sobre `external_rate_slot`: reserva el próximo turno del servicio
  (`next_slot_at = greatest(next_slot_at, ahora) + intervalo`, en un upsert que serializa a quienes reservan a la vez) y devuelve
  cuántos ms esperar. El reloj es el de la base, el mismo para todas las instancias. La cola de cada cliente
  (`reserveSlot` de `createPacedQueue`) reserva justo antes de emitir cada petición, después de su propio intervalo local; solo si
  hay una tarea esperando, así que una cola vacía no consulta la base. Las prioridades, los topes y la caducidad de la ADR 0065
  siguen siendo por instancia: el turno compartido solo reparte el ritmo.
- **`consume_rate_limit(key_hash, max, window_ms)`** sobre `auth_rate_limit`: ventana deslizante como la anterior; admite el
  intento si en la ventana hubo menos del máximo y solo entonces lo anota. `consumeAuthAttempt` pasó a ser asíncrona; ESLint exige
  el `await`, porque una promesa sin esperar es siempre verdadera y el límite dejaría de existir sin que `tsc` lo note.

**Las claves de rate limiting se guardan como SHA-256 y solo mientras dura su ventana.** Pueden llevar una IP o un email. El hash
es retención mínima, no anonimización (una IPv4 se recupera probando): la protección real es que la fila se borra al vencer
(`expires_at`; la app borra las vencidas cada 100 consultas). La política de privacidad lo dice así.

**Si la base falla:**

- *Ritmo saliente:* la cola sigue con su ritmo local y avisa como mucho cada 10 minutos (`src/lib/shared-pacing.ts`). Correcto con
  una instancia; con varias, una caída de la base ya deja la app sin servir, así que el exceso sobre la API externa es breve.
- *Rate limit de entrada:* la consulta lanza y la ruta responde 500. Es fail-closed: sin base tampoco hay login.

**Health checks** (`docs/04-api/contracts.md`):

- `GET /api/health` (liveness): 200 mientras el proceso responde. No toca la base: si la base cae, reiniciar la instancia no lo
  arregla, y un liveness que dependa de ella provoca reinicios en cascada.
- `GET /api/health/ready` (readiness): `SELECT 1` con tope de 2 s; 503 si falla o tarda. Con el pool agotado también tarda, y es
  correcto que el balanceador deje de mandarle tráfico a esa instancia hasta que se libere.

## Alternativas descartadas

- **Redis (token bucket).** Resuelve lo mismo con menos latencia, pero suma un servicio que operar, respaldar y monitorear por dos
  contadores de pocas filas. Postgres ya está, cada consulta cuesta ~1 ms y el volumen es bajo: como mucho una reserva por petición
  saliente (≤ ~6 por segundo entre las tres APIs) y una por intento de autenticación. Se revisa si el rate limit se extiende a
  rutas de alto tráfico (C.3).
- **Dividir el intervalo entre el número de instancias.** Exige saber cuántas hay en cada momento y falla con el autoescalado.
- **Una sola instancia "líder" que hable con MusicBrainz.** Mueve el problema a la elección de líder y añade un salto de red a
  cada petición en frío.
- **Advisory locks de Postgres.** Sirven para la exclusión mutua, no para espaciar en el tiempo; habría que dormir con el lock
  tomado, ocupando una conexión del pool.

## Consecuencias

- Cada petición a una API externa suma una consulta a la base antes de emitirse, y cada intento de autenticación suma una o dos.
  Ninguna corre dentro de una transacción (ADR 0063).
- La migración `0105` tiene que estar aplicada antes de desplegar el código: sin las funciones, el ritmo saliente cae al local
  con un aviso, y el rate limit de entrada responde 500.
- Pendiente para escalar en horizontal (`scalability-infrastructure.md`, C.8): drenar en `SIGTERM`, balanceador y autoescalado,
  límites de recursos del contenedor (pool × instancias ≤ `max_connections`), réplicas de lectura y CDN.
