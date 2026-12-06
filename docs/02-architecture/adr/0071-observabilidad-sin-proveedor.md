# ADR 0071 — Observabilidad sin proveedor: registro estructurado, métricas Prometheus y captura de errores

## Estado

Aceptado (auditoría de observabilidad y monitoreo, 2026-12-06). Parte del inventario de
`docs/02-architecture/scalability-infrastructure.md` ("Observabilidad actual"), que constató que solo había `console.*`
sueltos. Operación y herramientas en `docs/06-operations/observability.md`.

## Contexto

La app es un único servicio Next.js con Postgres; todavía no hay un despliegue compartido ni un hosting elegido. Antes de esta
decisión:

- **Registro:** ~80 `console.error/warn/info` en 50 archivos, en texto libre. Una línea no decía a qué petición pertenecía ni
  se podía filtrar por campos. El filtro de `src/db/errors.ts` evitaba que un fallo de consulta imprimiera sus parámetros, pero
  solo para `console.error(error)`.
- **Errores:** `withErrorHandling` imprimía el error no controlado de la API; los fallos de páginas y server actions solo
  quedaban en la salida que imprime Next. El código de referencia de la pantalla de error (`digest`) se buscaba a mano en la
  consola, y un 500 de la API no traía ninguno.
- **Métricas:** ninguna. Las colas hacia APIs externas y el limitador de segundo plano tenían su estado en memoria sin
  publicarlo; el checklist de salida de `scalability-infrastructure.md` (profundidad de cola, p95 de rutas en frío) no se
  podía medir.

Integrar ya un SaaS (Sentry, Datadog, New Relic) suma dependencias, un proveedor que recibe datos personales (cambia la
política de privacidad) y una cuenta, sin que haya dónde desplegar todavía.

## Decisión

Instrumentar la app con **formatos estándar y sin dependencias nuevas**, de modo que cualquier herramienta los consuma al
desplegar:

1. **Registro estructurado** (`src/lib/log.ts`): `log.debug/info/warn/error(msg, campos)`. En producción, una línea JSON por
   evento (`time`, `level`, `msg`, contexto, campos); en desarrollo, texto legible; `LOG_LEVEL` y `LOG_FORMAT` lo ajustan. Un
   `Error` en los campos sale con el mensaje seguro de `safeErrorMessage`, su código de Postgres, el `digest` de Next y la pila
   sin las líneas del mensaje. Las claves con nombre de secreto o dato personal (`password`, `token`, `cookie`, `email`,
   `authorization`…) se reemplazan por `[redactado]`. **ESLint prohíbe `console` en `src/`** (salvo los tests, el script de
   migraciones y la bandeja de correo de desarrollo): no depende de que alguien se acuerde.
2. **Identificador de petición** (`src/lib/request-context.ts`): `withErrorHandling` abre un contexto con `AsyncLocalStorage`
   (`requestId`, método y **plantilla** de ruta, `/api/catalog/album/[id]`, derivada de los `params` que Next pasa al
   handler). Toda línea de registro dentro de la petición lo lleva. Se acepta el `x-request-id` de un proxy si tiene forma
   válida; si no, se genera. Vuelve en la cabecera `x-request-id` de toda respuesta de la API y en el cuerpo de un 500 como
   `requestId` (docs/04-api/errors.md). Las páginas no pasan por aquí: su código de referencia sigue siendo el `digest`.
3. **Registro de acceso de la API**: una línea `info` por petición con estado y duración, `warn` si supera
   `LOG_SLOW_REQUEST_MS` (1 s). Las rutas de salud y de métricas no dejan línea de acceso (las consulta una máquina cada
   pocos segundos).
4. **Captura de errores del servidor**: `onRequestError` en `src/instrumentation.ts` registra con `log.error` todo error que
   Next no atrapó (render, server components, server actions) con su `digest`, ruta y tipo, y lo cuenta. Es el punto donde se
   engancharía un servicio de seguimiento de errores.
5. **Métricas en formato Prometheus** (`src/lib/metrics.ts`, `GET /api/metrics`): contadores, histogramas y medidores
   calculados al leer, en `globalThis` (cada paquete de Next tiene su copia del módulo). Latencia y peticiones de la API por
   plantilla de ruta y estado; errores del servidor; líneas `warn`/`error`; colas hacia MusicBrainz, Wikimedia y ListenBrainz
   (tareas en cola, espera, rechazos por motivo); segundo plano (en curso, en espera, descartadas, terminadas); proceso
   (memoria, CPU, retraso del event loop, inicio, apagado). Las etiquetas solo toman valores de conjuntos pequeños: nunca un
   id ni una URL concreta. La ruta exige `Authorization: Bearer <METRICS_TOKEN>` (comparación en tiempo constante, mínimo 32
   caracteres); sin la variable responde 404.

**Quedan fuera, para el despliegue:** el servicio de seguimiento de errores, el colector de logs, Prometheus/Grafana, el
monitoreo de uptime, las alertas y el tracing con OpenTelemetry. `docs/06-operations/observability.md` recomienda opciones y
deja escritas las reglas de alerta.

## Alternativas descartadas

- **`pino` para el registro.** Más rápido y con más funciones, pero el volumen de líneas de esta app es bajo y lo que hace
  falta (JSON, niveles, contexto, ocultar claves) cabe en un módulo pequeño. Sin dependencia nueva.
- **`prom-client` para las métricas.** Es el estándar, pero solo se usan contadores, histogramas y medidores; el formato de
  texto es simple y estable. Si un día hace falta algo más (resúmenes, métricas por defecto completas), se cambia sin tocar a
  quienes llaman (`defineCounter`, `defineHistogram`, `registerGauge`).
- **Sentry ahora.** Recomendado para el despliegue (ver la guía), pero requiere cuenta, DSN y actualizar Privacidad: es una
  decisión de despliegue, no de código. El registro estructurado y `onRequestError` dejan el gancho listo.
- **OpenTelemetry ahora.** Next ya emite spans si se registra `@vercel/otel`, pero con un solo servicio y sin un backend de
  trazas no hay a dónde mandarlos. El `requestId` cubre la correlación de logs mientras tanto.
- **Identificador de petición también en las páginas desde el middleware.** El middleware de `next-intl` devuelve su propia
  respuesta y pasar una cabecera nueva a los server components exige reescribir sus cabeceras de override. El `digest` ya
  identifica los fallos de página.

## Consecuencias

- Cada petición a la API deja una línea más en producción. A unas decenas de peticiones por segundo, el volumen sigue siendo
  pequeño; `LOG_LEVEL=warn` lo reduce a lo importante.
- Las métricas son **por instancia**: con varias, el recolector lee cada una (descubrimiento de destinos de Prometheus o el
  agente del hosting). Se reinician con el proceso, como es habitual en Prometheus.
- Una clave con un nombre parecido a un secreto (`emailSent`, `tokenCount`) también se oculta: es preferible a filtrar uno.
- Los registros no llevan dirección IP ni id de cuenta. La ruta sí puede nombrar un perfil o un elemento (como la URL que se
  ve en el navegador). El plazo de conservación de los registros técnicos sigue en "Por definir" de Privacidad.
