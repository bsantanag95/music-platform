# ADR 0069 — Drenaje ante SIGTERM

## Estado

Aceptado (análisis de escalabilidad e infraestructura, 2026-12-04). Completa la ADR 0065 (backpressure: carriles y
`scheduleBackground`) y la ADR 0067 (health checks): el readiness pasa a reflejar el apagado.

## Contexto

Un orquestador (Kubernetes, Docker, una plataforma gestionada) apaga una instancia mandándole `SIGTERM` y, pasado un plazo
de gracia (30 s por defecto en Kubernetes y Docker), `SIGKILL`. `next start` ya atiende la señal: cierra el servidor HTTP (no
acepta conexiones nuevas), espera las peticiones en curso, espera todo el trabajo registrado con `after()` y sale con código 0.
Faltaba:

1. **Avisar al balanceador.** El readiness seguía en 200 hasta el final. En plataformas donde el balanceador deja de enrutar
   en paralelo a la señal (Kubernetes), hay una ventana en la que llegan peticiones a una instancia que ya no acepta
   conexiones.
2. **No esperar trabajo que nadie espera.** `scheduleBackground` corre sobre `after()` y Next espera todo `after()` antes de
   salir, incluidas las hasta 500 tareas en espera de turno. Cada una necesita turnos de MusicBrainz (~1 por segundo entre
   todas las instancias): el apagado podía tardar minutos y acabar en `SIGKILL` a mitad de una escritura.
3. **Un plazo propio.** Si algo se colgaba, nada lo cortaba: el proceso moría por `SIGKILL` sin dejar rastro de qué quedó
   pendiente.

## Decisión

**Estado de apagado compartido** (`src/lib/shutdown.ts`): un flag de proceso con avisos. Vive en `globalThis` y no en el
módulo, porque `instrumentation.ts` y las rutas se compilan en bundles distintos y cada uno tendría su propia copia.

**Al llegar `SIGTERM`** (`src/lib/graceful-shutdown.ts`, instalado desde `instrumentation.ts` solo en producción):

- **Readiness 503** (`{ "status": "shutting_down" }`) sin consultar la base. La liveness sigue en 200: la instancia no está
  rota, se está yendo, y un orquestador no debe reiniciarla.
- **El segundo plano que no empezó se descarta**: las tareas en espera de `scheduleBackground` y las de segundo plano en las
  colas hacia APIs externas (`QueueBusyError` con motivo `shutting_down`), y no se acepta trabajo nuevo de segundo plano. Es
  seguro por la misma razón que el descarte bajo carga de la ADR 0065: la ingesta es idempotente (ADR 0011) y la próxima visita
  lo vuelve a programar. Lo que ya está corriendo termina, y el primer plano no cambia: alguien espera esa respuesta.
- **Aviso previo opcional** (`SHUTDOWN_DRAIN_DELAY_MS`, por defecto 0): el manejador de Next se aparta y se llama pasado ese
  tiempo. Mientras tanto la instancia sigue atendiendo con el readiness en 503, para que el balanceador la saque antes de que
  rechace conexiones. Con 0 se mantiene el orden de Next, adecuado para plataformas que dejan de enrutar antes de mandar la
  señal.
- **Plazo** (`SHUTDOWN_TIMEOUT_MS`, por defecto 25 s, por debajo de los 30 s habituales de gracia): si Next no terminó, el
  proceso sale con código 1 y lo deja en el registro. El temporizador no mantiene vivo el proceso. La configuración se valida
  al arrancar: un plazo que no supera al aviso, o un valor que no es un entero ≥ 0, impide arrancar.

**El orden respecto de Next se comprueba contra el servidor real** (`pnpm run check:shutdown`, en el job `build` del CI): si
una versión de Next cambia cuándo registra su manejador, el drenaje dejaría de funcionar sin que ningún test unitario lo note.

## Alternativas descartadas

- **`NEXT_MANUAL_SIG_HANDLE` y un manejador propio completo.** Sin acceso al servidor HTTP de Next no se puede cerrar ni
  esperar las peticiones en curso; habría que reimplementar lo que Next ya hace bien.
- **Servidor propio (`server.js`) en lugar de `next start`.** Da control total, pero cambia cómo se arranca y despliega la
  app y pierde optimizaciones del servidor de Next, por un problema que se resuelve ordenando un manejador.
- **Esperar todo el segundo plano.** Es lo que hacía Next: correcto en teoría, pero en la práctica lo corta `SIGKILL`.
- **Cerrar el pool de Postgres al final.** Next sale con `process.exit` justo después de cerrar; las conexiones se cierran
  con el proceso y Postgres lo registra como desconexión normal. No vale la pena interponerse en esa salida.

## Consecuencias

- Una instancia apagándose deja de recibir tráfico nuevo (si el balanceador mira el readiness) y sale en segundos: el tiempo
  de las peticiones en curso, como mucho el plazo.
- El trabajo en segundo plano descartado se pierde hasta la próxima visita, igual que bajo saturación.
- Con Kubernetes conviene `SHUTDOWN_DRAIN_DELAY_MS` ≈ 5–10 s (el tiempo de que el readiness falle y el balanceador lo note) y
  `terminationGracePeriodSeconds` mayor que `SHUTDOWN_TIMEOUT_MS`.
- En Windows `SIGTERM` no llega a los manejadores de Node; el chequeo lo emula emitiendo la señal dentro del proceso.
