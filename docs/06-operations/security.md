# security.md — Seguridad de la aplicación

Qué defensas tiene la aplicación fuera de la autenticación (que vive en `02-architecture/auth.md`), cómo se mantienen y qué
quedó pendiente de la auditoría de 2026-12-03.

## Dependencias

- **CI.** El job `audit` de `.github/workflows/ci.yml` corre `pnpm audit --prod --audit-level=high`. Es un job aparte del
  `build`: un aviso nuevo aparece sin que cambie el código, así que no debe frenar un PR ajeno, pero el CI queda en rojo
  hasta actualizar.
- **Dependabot** (`.github/dependabot.yml`) abre cada semana un PR agrupado para producción y otro para desarrollo (menores y
  parches), y uno al mes para las GitHub Actions. Las versiones mayores se actualizan a mano.
- **Overrides** (`pnpm-workspace.yaml`). Parchean dependencias transitivas que el paquete que las trae fija a una versión
  vulnerable. El más importante es `sharp`: Next trae su propio `sharp` para el optimizador de imágenes, que procesa
  imágenes remotas. Antes de quitar un override, comprobar con `pnpm why <paquete>` que el padre ya pide una versión parchada.

Estado al 2026-12-03 tras la actualización: `pnpm audit --prod` sin avisos (antes 21, 4 críticos: RCE en el optimizador de
imágenes de Next 15.5.22 con AVIF y SVG).

**Errores de la base tras drizzle-orm 0.44.** Un fallo de consulta llega envuelto en `DrizzleQueryError`: el código SQLSTATE
(`23505`, `23514`…) queda en `cause` y el mensaje trae la consulta **con sus parámetros**. Por eso (`src/db/errors.ts`):

- Los códigos se leen con `pgErrorCode` / `isUniqueViolation`. Una regla de ESLint rechaza comparar `.code` con un SQLSTATE
  fuera de ese archivo. Antes del arreglo (main 7b662005), un email o usuario repetido respondía 500 en vez de 409.
- `src/db/index.ts` instala un `util.inspect.custom` en `DrizzleQueryError`: cualquier `console.error` muestra la consulta y
  el error de Postgres, nunca los parámetros (emails, hashes, tokens).
- Lo que se guarda en la base (estado de un job) usa `safeErrorMessage`, que da el mensaje de Postgres.

## Headers de seguridad

`src/lib/http/security-headers.mjs`, aplicado a todas las rutas desde `headers()` de `next.config.mjs`:

| Header | Valor | Por qué |
|---|---|---|
| `Content-Security-Policy` | `default-src 'self'`, scripts y estilos propios (`'unsafe-inline'`), imágenes `https:`, `media-src 'self' blob:` (la vista previa del video que se graba en el navegador, ADR 0086), `connect-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` | Corta scripts de otros orígenes, plugins, `<base>` ajeno, formularios que envían a otro sitio y que la app se cargue en un iframe ajeno |
| `X-Frame-Options` | `DENY` | Clickjacking en navegadores sin `frame-ancestors` |
| `X-Content-Type-Options` | `nosniff` | Que el navegador no reinterprete una respuesta como script |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | No filtrar rutas (usuarios, listas) a sitios externos |
| `Permissions-Policy` | cámara, micrófono, geolocalización, pagos y USB desactivados | La app no los usa |
| `Cross-Origin-Opener-Policy` | `same-origin` | Aísla la ventana de las que abre otro origen |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains`, solo en producción | HTTPS obligatorio; sin `preload` hasta decidir el dominio definitivo |

En `next dev` el CSP admite `'unsafe-eval'` y WebSocket (HMR) y no hay HSTS (marcaría `localhost` como solo-HTTPS dos años).

**Límite conocido:** los scripts admiten `'unsafe-inline'`, porque Next inyecta scripts en línea para hidratar. Quitarlo pide un
CSP con *nonce* por petición, que obliga a renderizar toda página por petición (hoy casi todas ya lo hacen porque el layout
lee la sesión). Es el siguiente escalón; hasta entonces la defensa contra XSS es que React escapa todo y no hay
`dangerouslySetInnerHTML`.

## Tamaño de los cuerpos

Los route handlers de Next, a diferencia de las Server Actions, no limitan el cuerpo: `request.json()` lee en memoria lo que
llegue, también en endpoints sin sesión como el login.

- `src/lib/http/request-body.ts`: `readJsonBody(request)` (tope 128 KB), `readBodyText` y `readBodyBytes`. Leen el stream y
  cortan al pasar el tope, sin fiarse de `Content-Length` (una subida *chunked* no lo manda). Responden `PAYLOAD_TOO_LARGE`
  (413).
- El avatar lee el cuerpo con tope de 10 MB más 64 KB de margen para el multipart, antes de `formData()`, y responde
  `IMAGE_TOO_LARGE`.
- Una regla de ESLint (`no-restricted-syntax` en `src/app/**/route.ts`) rechaza `request.json()`, `.text()`, `.formData()`,
  `.arrayBuffer()` y `.blob()`.

128 KB cubre el texto más largo que se acepta (reseñas de 10 000 caracteres) y las listas de ids. Un endpoint que necesite más
pasa su propio tope a `readJsonBody`.

## Registros y métricas

(ADR 0071, `docs/06-operations/observability.md`.)

- **`/api/metrics`** solo responde con `Authorization: Bearer <METRICS_TOKEN>` (comparación en tiempo constante, mínimo 32
  caracteres). Sin la variable, 404. No trae datos personales, pero sí rutas, volumen y estado interno: el recolector debe leerla
  por la red interna y el token, guardarse como secreto.
- **Registros:** el mensaje seguro de un fallo de consulta (nunca los parámetros), claves de secretos y datos personales
  reemplazadas por `[redactado]`, la ruta sin la consulta en los errores de página. Sin IP ni id de cuenta.
- **`x-request-id` de entrada:** se acepta solo con forma válida (8–128 caracteres `A-Za-z0-9._:-`); si no, se genera otro.
  Es un dato de correlación, no de autorización.

## Auditoría 2026-12-03

Revisión de autenticación, autorización, OWASP Top 10, inyección SQL, XSS, CSRF, CORS, validación, secretos, contraseñas,
auditoría, dependencias, tamaños, subidas, fuerza bruta, tokens y SSRF.

**Resuelto en este cambio:** dependencias vulnerables y su escaneo en CI, headers de seguridad, tope de cuerpos y del avatar.

**Correcto, sin cambios:** sesión con token opaco hasheado y cookie `httpOnly`/`secure`/`lax`; Argon2id; tokens de reset,
verificación y cambio de email aleatorios, hasheados, de un uso y con caducidad; RBAC por permisos; las mutaciones toman el
usuario de la sesión y los servicios filtran por dueño; ningún `sql.raw` con datos del usuario; sin
`dangerouslySetInnerHTML`; enlaces de perfil solo `https`; `withErrorHandling` no filtra trazas; sin CORS (un solo origen);
sin secretos en el repositorio; `sharp` con `limitInputPixels`; rate limiting de entrada (2026-11-28).

**Resuelto (prioridad media, `fix/security-medium-priority`):**

- CSRF de login y de mutaciones: `Origin` de otro host → 403 `CSRF_ORIGIN_MISMATCH`, y cuerpo JSON obligatorio → 415
  `UNSUPPORTED_MEDIA_TYPE` (`docs/02-architecture/auth.md` §3).
- Enumeración por tiempo en el login: Argon2 contra un hash ficticio cuando la cuenta no existe o no tiene contraseña
  (`verifyPasswordUniformly`). El registro sigue respondiendo `EMAIL_TAKEN`: decisión de producto.
- Imágenes de Compartir (`src/services/share/images.ts`): redirecciones a mano (máximo 4) revalidando el host en cada
  salto, y lectura en streaming cortada a 5 MB.
- Registro de eventos de seguridad de la cuenta en `security_event` (`docs/03-data/sql-model.md`): inicios de sesión
  (también fallidos contra una cuenta existente y con Google), cambio y restablecimiento de contraseña, cambio de email,
  sesiones cerradas, vinculación con Google y desactivación, con IP y user agent; 90 días de retención
  (`db:maintenance`) y borrado con la cuenta. La eliminación de cuenta no se registra: borra los eventos con ella. Las
  acciones con privilegios siguen en sus tablas `*_action`.

**Prioridad baja (`fix/security-low-priority`):**

- Longitud máxima de la contraseña: la auditoría se equivocó, todos los schemas de la API ya la limitaban a 128
  (`PASSWORD_MAX`). Se agregó el mismo tope en `hashPassword`/`verifyPassword` por si un llamador nuevo se salta la
  validación.
- Cookie de sesión con prefijo `__Host-` (`__Host-music_session`). El cambio de nombre cerró una vez todas las sesiones
  abiertas; la cookie anterior no autentica y cerrar sesión la borra.
- **Pendiente:** chequeo de contraseñas filtradas (Have I Been Pwned por k-anonimato: sería un proveedor externo nuevo, a
  declarar en la política de privacidad) y una CSP con nonce para quitar `'unsafe-inline'` de `script-src` (obliga a
  renderizar todas las páginas por petición: pierde el HTML estático y el ISR).

**Autorización por recurso (revisión completa, 2026-12-03):** las 61 rutas que mutan un recurso por id, siguiendo cada
llamada hasta el servicio. Sin hallazgos:

- Objetos con dueño (comentarios, reseñas, Caminos, Láminas y tier lists, colección, deseados, conciertos, diario, listas y
  sus ítems, fijar, sesiones, valoraciones destacadas, recorridos, año, Compartir): la consulta filtra `id` y dueño de la
  sesión, o el servicio carga la fila y compara el dueño antes de escribir; si no es suyo, 404 o 403.
- Seguimiento: aprobar, rechazar y quitar seguidores exigen que la relación apunte a quien llama; seguir una lista ajena
  respeta su audiencia.
- Admin, moderación y curaduría (15 rutas): `requirePermission` en la ruta y de nuevo en el servicio.
- El resto (valorar, comentar, seguir, bloquear, votar géneros, asistir) escribe solo filas de la propia sesión.
- Por diseño (ADR 0013): con `editorial.author` cualquier autor edita o borra un borrador editorial ajeno; las listas son de
  `@exploracion` y `editorial_action` audita cada acción.

**No cubierto:** el flujo OAuth con Google no se auditó más allá de sus cookies (el smoke test cubre alta, identidad
existente, email colisionado, email sin verificar y reautenticación).
