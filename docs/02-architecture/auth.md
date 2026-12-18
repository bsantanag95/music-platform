# auth.md — Autenticación

Documento narrado de la arquitectura de autenticación del proyecto: qué existe, por qué se
decidió así, y cómo se extiende a futuro. Complementa, sin repetir, `02-architecture/adr/0008-auth-sesiones-y-hash-contrasena.md`
(la decisión y sus alternativas). Este documento describe _cómo funciona el sistema_, análogo
a `02-architecture/i18n.md` para internacionalización o `03-data/sql-model.md` para el esquema.

## Estado

**Implementado para autenticación local, Google OAuth/OIDC, recuperación de contraseña y
verificación de email.** Este documento describe el mecanismo que deben seguir los agentes de
ejecución. La migración, los route handlers y los tests de autenticación local forman parte de la
Fase 4; el flujo de Google se implementó como el incremento posterior definido por ADR 0010 y fue
validado manualmente; el reset de contraseña quedó definido por ADR 0014 y se implementó con
transporte de email desacoplado; la verificación de email quedó definida por ADR 0015 en modo soft.

La implementación usa Argon2id con `memoryCost=19456`, `timeCost=2` y `parallelism=1`, centralizados
en `src/services/auth/password.ts`.

La interfaz común de adaptadores externos y el adaptador de Google viven en
`src/services/auth/providers/`. Google está habilitado mediante sus rutas de inicio y callback,
con secretos únicamente en variables de entorno del servidor. El linking explícito se implementó
después desde `/me/settings/account` (ADR 0016); otros proveedores OAuth/OIDC siguen fuera de alcance.

## Por qué existe este documento aparte del ADR

Mismo criterio que separa `adr/0007-i18n-next-intl.md` de `i18n.md`: el ADR es el registro
histórico de la decisión y sus alternativas, no se reescribe. Este documento describe el
sistema tal como debe quedar construido, y se actualiza cada vez que algo del mecanismo cambia.

## Piezas del sistema

### 1. Contraseñas — Argon2id

Ninguna contraseña se guarda en texto plano ni con un hash sin salt. Se hashea con Argon2id al
registrar, y se verifica con la misma función al iniciar sesión. `app_user.password_hash` es
**nullable** desde el día uno — un usuario creado en el futuro vía OAuth no tendría contraseña
propia, y esa columna nula es justamente lo que permite eso sin migración destructiva (ver
ADR 0008, consecuencia ya prevista en `architecture.md`).

Los parámetros implementados de Argon2id son `memoryCost=19456`, `timeCost=2` y `parallelism=1`.
Si el entorno de despliegue requiere modificar el tuning, debe actualizarse esta documentación y
validarse el impacto antes de cambiar el mecanismo.

### 2. Sesión — token opaco, no JWT

Al loguearse, el servidor genera un token aleatorio, lo hashea, y guarda el hash en una tabla
`session` nueva (conceptualmente: `id`, `user_id` → `app_user.id`, `token_hash`, `created_at`,
`expires_at`). El token **en texto plano** se envía al cliente exclusivamente vía cookie
`__Host-music_session`, `httpOnly`, `secure`, `sameSite=lax`, `path=/` y sin `domain` — nunca en el body de una respuesta JSON, nunca accesible
desde JavaScript del cliente. El prefijo `__Host-` (desde 2026-12-03; antes `music_session`) obliga al navegador a
rechazarla si no es `Secure`, con `Path=/` y sin `Domain`: ni un subdominio ni una respuesta HTTP pueden plantar una
sesión. Cerrar sesión borra también la cookie con el nombre anterior.

En cada request que necesite sesión, el servidor recibe el token de la cookie, lo hashea, y
busca ese hash en `session`. Si no hay fila o `expires_at` ya pasó, no hay sesión válida.

Hay dos tipos de sesión según `session.remember` (ADR 0026, migración `0058`). Una sesión
**mantenida** (la casilla "Mantener la sesión iniciada en este dispositivo" del login, marcada por
defecto; también la del registro y la de todas las sesiones anteriores) dura 30 días desde su última
actividad: `resolveSession` extiende `expires_at` en la misma escritura acotada (como mucho una cada
10 minutos) que registra `last_seen_at`. Una sesión **no mantenida** usa una cookie de sesión y caduca
a las 24 horas de iniciada, sin renovarse. Como los Server Components no pueden reescribir la cookie,
la de una sesión mantenida lleva `maxAge` de 400 días (el tope de los navegadores) y la validez la
decide siempre `expires_at`: una cookie sin fila vigente no autentica. La renovación no modifica
`created_at`, que sigue siendo la base de la autenticación reciente.

El token se rota después de autenticarse y después de eventos sensibles, pero no en cada request
normal; rotar sin una elección nueva (confirmar la identidad con Google) conserva la de la sesión que
se reemplaza. Un usuario puede tener varias sesiones activas en distintos dispositivos.

La revocación puede ser individual, eliminando una sesión concreta, o global, eliminando todas las
sesiones asociadas al usuario. El cierre de sesión normal elimina la sesión actual; una acción
global de seguridad elimina todas las sesiones. No se necesita una columna `revoked_at` para
consultar la validez: la ausencia de la fila invalida el token inmediatamente.

Las sesiones expiradas se eliminan mediante un job periódico y también mediante limpieza
oportunista durante operaciones normales de autenticación o resolución de sesión. La limpieza no
debe bloquear la respuesta principal.

El job periódico se ejecuta en el monolito con `pnpm run db:cleanup-sessions` (requiere
`DATABASE_URL` en `.env`). El scheduler del entorno de despliegue debe invocarlo con la frecuencia
operativa elegida, por ejemplo cada hora. El comando es idempotente y comparte
`cleanupExpiredSessions()` con la limpieza oportunista; esta última conserva su ejecución
asíncrona y no bloqueante dentro de las requests. El job general de mantenimiento,
`pnpm run db:maintenance` (`docs/06-operations/maintenance.md`), hace esta limpieza y además la de los tokens de cambio de
email y los alias de usuario vencidos: es el que conviene programar.

**Por qué esto y no JWT:** ver ADR 0008. La razón corta es que el proyecto es un monolito de
un proceso — no hay beneficio de "stateless" que cobrar, y sí hay costo real: un JWT robado
sigue siendo válido hasta que expira, salvo que se mantenga una lista de revocación (que es
volver a tener estado, pero peor).

**Server Components leen sesión sin round-trip.** Igual que `01-frontend-architecture.md` ya
decidió que la carga inicial de página llama directo a `src/services/catalog/*` en vez de a la
propia API, la resolución de sesión en un Server Component consulta la cookie + la tabla
`session` directamente — nunca hace un `fetch` a un endpoint propio de "¿quién soy?".

### 3. CSRF

La defensa principal es `sameSite=lax` en la cookie de sesión: un request de mutación (POST,
PATCH, DELETE) originado desde otro sitio no lleva la cookie, así que no hay sesión que
falsificar. Esto cubre el alcance actual del proyecto (mismo origen siempre, sin necesidad de
embeds cross-site ni integraciones de terceros que posteen a la API).

`lax` no cubre el **CSRF de login** (el atacante no necesita la cookie de la víctima: la hace iniciar sesión en su
cuenta) ni un sitio hermano del mismo *site*. Dos capas más, desde la auditoría de 2026-12-03:

- `withErrorHandling` llama a `assertSameOrigin` (`src/lib/http/same-origin.ts`) en toda petición que no sea
  GET/HEAD/OPTIONS: si trae `Origin` y su host no es el de la petición (`X-Forwarded-Host`, `Host`) ni el de
  `NEXT_PUBLIC_APP_URL`, responde 403 `CSRF_ORIGIN_MISMATCH`. Compara solo el host, como las server actions de Next.
  Sin `Origin` (curl, scripts) pasa: los navegadores lo envían siempre en un POST.
- `readJsonBody` exige `Content-Type: application/json` (o `*+json`), si no 415 `UNSUPPORTED_MEDIA_TYPE`: un formulario
  HTML solo puede mandar `text/plain`, `urlencoded` o `multipart`, y JSON obliga al preflight de CORS, que la API no
  concede. `apiFetch` agrega la cabecera a todo cuerpo de texto.

Un token de doble-submit (header custom + cookie, ambos deben coincidir) queda anotado como
escalón futuro — se agrega solo si aparece una necesidad concreta (por ejemplo, si en Fase 5
un flujo de scrobbling externo empieza a postear directo a la API desde otro origen), no antes.

### 4. Rate limiting de login/registro

El login tarda lo mismo exista o no la cuenta: `verifyPasswordUniformly` (`src/services/auth/password.ts`) corre Argon2
contra un hash ficticio cuando no hay usuario o no tiene contraseña, para no revelar por tiempo qué emails están
registrados. Cada intento fallido contra una cuenta que existe queda en `security_event` (`login_failed`).

Un limitador por IP y/o por identificador de usuario, con ventana deslizante, **compartido entre instancias en
Postgres** (ADR 0067, migración `0105`): la tabla `UNLOGGED` `auth_rate_limit` y la función atómica
`consume_rate_limit`, que admite el intento si en la ventana hubo menos del máximo y solo entonces lo anota. La clave
(`login:ip:…`, `login:identifier:…`, `register:email:…`) se guarda como SHA-256 —retención mínima, no anonimización: una
IPv4 se recupera probando— y solo mientras dura su ventana: `expires_at` marca el final y la app borra las vencidas
cada 100 consultas. `consumeAuthAttempt` (`src/services/auth/rate-limit.ts`) mira primero la clave principal (la IP)
y, si la admite, anota todas; es asíncrona y ESLint exige el `await` (una promesa sin esperar es siempre verdadera).
Con varias instancias, los intentos se suman en la base y el límite nominal es el real.

**IP del cliente.** Next 15 no expone la IP en los route handlers (`request.ip` ya no existe), así que
la única fuente es `X-Forwarded-For` y solo detrás de proxies de confianza. `AUTH_TRUSTED_PROXY` es el
**número** de proxies de confianza delante de la app (`0` si ninguno) y la IP es la entrada de la
cabecera en esa posición contando desde la derecha: cada proxy añade la IP de quien le habló, así que
las entradas de la izquierda las escribe el cliente y se pueden falsificar (`getAuthClientIp`).

- **IP desconocida no es una clave** (`ipAttemptKeys`): sin proxy, sin cabecera o con un valor que no es
  una IP, el endpoint cuenta solo por usuario o identificador. Si la IP desconocida fuera una clave, todos
  esos clientes compartirían un contador y el intento número 11 de cualquiera bloquearía a todos (pasó
  hasta 2026-11-28: con `request.ip` siempre vacío, todo el login contaba en `login:ip:unknown`). Los
  endpoints que solo cuentan por IP (verificar email, restablecer contraseña, OAuth, Compartir) no
  tienen límite cuando no hay IP.
- **En producción hay que decidirlo**: sin `AUTH_TRUSTED_PROXY`, `src/instrumentation.ts` hace fallar el
  arranque del servidor (y `getAuthClientIp` lanza `AuthProxyConfigError`), igual que el email y el
  almacenamiento. Fuera de producción, sin valor equivale a `0`.
- **Un éxito nunca borra el contador por IP**: un login correcto borra solo el del identificador, y
  restablecer la contraseña o completar OAuth no borran nada. Si no, quien prueba contraseñas contra otras
  cuentas reiniciaría su contador iniciando sesión en la suya entre intento e intento.

### 5. Autorización en mutaciones

Toda mutación sobre `rating` o `comment` (crear, editar, borrar) resuelve el `user_id` desde la
sesión del servidor — **nunca** desde un campo que venga en el body o los params de la request.
Esto no es una preferencia de estilo: es la única forma de que la unicidad de `rating` por
usuario/objetivo (`sql-model.md`) y el borrado físico (ADR 0009) sigan siendo garantías reales
y no solo convenciones que un cliente malicioso podría sortear.

### 6. Identidades externas — Google y futuros proveedores

La identidad dentro del producto (`app_user`) se separa de la identidad entregada por un
proveedor OAuth/OIDC. Una tabla `auth_identity` relaciona ambas mediante un `provider` y el
`provider_account_id` estable que entrega ese proveedor, con unicidad por la pareja. Para
proveedores OIDC, `provider_account_id` corresponde al claim sub y provider identifica
inequívocamente al issuer.

Google será el primer proveedor externo previsto. Su flujo vive en el backend de la misma
aplicación Next.js, con adaptadores bajo `src/services/auth/providers/` y route handlers bajo
`src/app/api/auth/`. El flujo utiliza Authorization Code con state y PKCE; para OIDC utiliza
además `nonce`. El authorization code se intercambia exclusivamente en el backend.

Después de validar el callback y la identidad del proveedor, el flujo resuelve una identidad
externa existente o crea una nueva y desemboca en la misma sesión server-side de token opaco
definida para la autenticación local. Ratings y comentarios no distinguen el método de inicio de
sesión.

No se vinculan cuentas automáticamente por email. La vinculación de una identidad externa con un
`app_user` existente es una operación explícita iniciada desde una sesión autenticada y requiere
un flujo OAuth/OIDC completo; la coincidencia de email por sí sola no es suficiente.

En el callback OIDC se validan `issuer`, `audience`, firma, expiración y `nonce`, además de
`state`, PKCE, `redirect_uri` y el authorization code conforme al flujo implementado.

No se almacenan tokens OAuth cuando no sean necesarios para consumir APIs del proveedor. Los
secretos y credenciales de proveedor viven solo en variables de entorno del servidor.

La Fase 4 implementó la autenticación local y dejó preparada la persistencia y la interfaz de
proveedores externos. El incremento posterior de Google implementó el login y el alta mediante
OAuth/OIDC sin cambiar el modelo de sesión ni el modelo de usuario. Su validación manual se
completó correctamente; el linking explícito se agregó después desde Ajustes (ADR 0016).

**Username para altas nuevas vía Google.** Cuando el flujo crea un `app_user` nuevo a partir de
una identidad de Google, el username se deriva del local-part del email (la parte antes de `@`),
saneado al mismo patrón que ya rige el registro local: `^[a-zA-Z0-9_]+$`, entre 3 y 32 caracteres.
Si el resultado queda por debajo de 3 caracteres se completa; si excede 32 se trunca. Si el
username saneado ya existe, se agrega un sufijo numérico incremental (`nombre`, `nombre2`,
`nombre3`, ...) hasta encontrar uno libre. Esta resolución vive en el mismo servicio que ya
valida `USERNAME_TAKEN` para el registro local (`src/services/auth/users.ts` o equivalente para
el adaptador de Google), no en el adaptador de proveedor.

**Email de Google que ya pertenece a una cuenta local.** Si el email que entrega Google coincide
con el de un `app_user` existente que no tiene esa identidad vinculada, el flujo no crea una
cuenta nueva ni ofrece vinculación implícita — devuelve un error machine-readable indicando que
ya existe una cuenta con ese email y que debe iniciar sesión con contraseña para, opcionalmente,
vincular Google después desde una sesión autenticada. No se expone un flujo de merge ni de
auto-link en este punto.

**Vinculación explícita — implementada después (ADR 0016).** El incremento inicial de Google no
implementó la vinculación desde una cuenta autenticada, prevista por ADR 0010. Con el área de ajustes
(`/me/settings/account`, change `rework-account-settings`) se agregó: el flujo OAuth gana las
intenciones `link` y `reauth` (exigen sesión, retorno **fijo** a Ajustes, sin `returnTo`), la
vinculación enlaza por el identificador de la cuenta de Google y no por el email, y desvincular exige
que la cuenta conserve otro método de acceso. La vinculación **implícita** por coincidencia de email
sigue prohibida.

**Retorno post-autenticación.** El destino tras un login o alta exitosa vía Google es fijo: tras el
**alta** (cuenta recién creada, con `onboarded_at` nula), `/<locale>/welcome`; tras un **login**, `/<locale>` (Inicio),
aunque la bienvenida siga pendiente —Inicio ofrece retomarla— (cambio `redesign-welcome-phase1`:
`resolveOrCreateOAuthUserOutcome` dice si creó la cuenta). El locale es el de la cuenta o, sin él, el validado y
persistido en el estado del flujo. No se acepta un
parámetro `returnTo` dinámico ni ninguna URL de retorno controlada por el cliente, para evitar
abrir una redirección abierta. Las únicas intenciones que cambian el destino son cerradas: el id validado de una Lámina
(`lamina=<uuid>`) o de un artista (`discografia=<uuid>`), de "Arma la tuya". Con ellas el código arma
`/<locale>/me/cards?desde=<uuid>` (que redirige al editor del tipo de esa Lámina, ADR 0092) o `/<locale>/users/<usuario>/artist/<uuid>?valorar=1`, con el usuario ya
autenticado, tanto en el alta local y el login como en Google, donde viajan en el estado del flujo (ADR 0052 y 0054). El año
(`anio=<año>`, ADR 0055) lleva a `/<locale>/users/<usuario>/year/<año>`, y la intención de comentar (`comentar=<tipo>:<uuid>`, con tipo
`artist`, `album` o `song`, ADR 0076) vuelve a esa página con `#comentar`, que abre el formulario de comentario. Si llegan varias, manda
Lámina, después discografía, año y por último comentar.

**Dependencia `jose`.** Se aprueba `jose` como dependencia para la validación de ID tokens y JWKS
del flujo OIDC, en lugar de implementar esa criptografía manualmente. Ver `package.json` /
`.env.example` para las variables de configuración de Google asociadas.

**`email_verified` es requisito para las altas nuevas.** El claim `email_verified` del ID token
se propaga en la identidad externa y **se exige `true` para crear una cuenta nueva**: si Google
entrega el token con `email_verified=false`, el flujo no crea la cuenta y responde
`OAUTH_EMAIL_NOT_VERIFIED`. Esto evita que alguien se registre reclamando un email que no controla
en su cuenta de Google. Para una identidad ya vinculada (login recurrente) no se vuelve a exigir:
la identidad existe y autentica al `app_user` asociado sin re-validar el claim.

**Colisión de email con cuenta local.** La columna `app_user.email` tiene restricción `UNIQUE`; un
intento de alta con un email que ya pertenece a una cuenta local conflictúa a nivel de base de
datos sin importar el valor de `email_verified` del ID token — no hay forma de crear la cuenta
nueva igual sin violar esa restricción. Por lo tanto, ante colisión de email con una cuenta local
existente, el flujo siempre responde `EMAIL_TAKEN_BY_LOCAL`, tenga o no `email_verified=true`. Se
acepta como limitación conocida que alguien puede inferir, a través del intento de login, si un
email tiene cuenta local — el mismo tipo de señal que ya expone el propio registro local
(`EMAIL_TAKEN` en `POST /api/auth/register`) para credenciales locales, así que no introduce una
superficie nueva.

**Creación de alta nueva transaccional.** El alta crea `app_user` + `auth_identity` dentro de una
única transacción de base de datos: si el insert de la identidad falla, se revierte el `app_user`
y no queda un usuario huérfano. Ante una violación de unicidad por carrera (dos altas concurrentes
con el mismo username derivado), el flujo reintenta la derivación con el siguiente sufijo numérico
dentro de la misma operación; si la colisión es de email, responde `EMAIL_TAKEN_BY_LOCAL`.

**Rate limiting del flujo OAuth.** El flujo aplica el mismo limitador compartido que login/registro
(`src/services/auth/rate-limit.ts`): `GET /api/auth/google/start` limita por IP
(`oauth:start:ip:...`) y `GET /api/auth/google/callback` limita el intercambio por IP
(`oauth:callback:ip:...`), limpiando el contador al completar el flujo con éxito. Al superar el
límite, ambos redirigen a la página de error localizada con `RATE_LIMITED`.

**Locale del flujo.** `GET /api/auth/google/start` acepta el query param `locale` (validado contra
la lista de locales soportados en `src/i18n/routing.ts`, con default `es`) y lo persiste dentro de
las cookies del flujo (`oauth_state`). `GET /api/auth/google/callback` usa el `locale` persistido
para redirigir el éxito a `/<locale>/search` y los errores a la página localizada
`/<locale>/auth/error?code=...`, sin volver a confiar en un query param controlable. Google no
incluye `locale` en su redirect al callback, de modo que persistirlo en el estado es lo que
preserva el idioma desde el que se inició el flujo.

**Elección de mantener la sesión.** `GET /api/auth/google/start` acepta `remember` (`0` desmarca; todo
lo demás mantiene) y lo persiste en `oauth_state` junto al `locale`. El callback crea o rota la sesión
con ese valor y nunca lee `remember` de su propio query; una cookie del flujo anterior a este campo se
consume como sesión mantenida. El botón de Google del login refleja la casilla del formulario (ADR 0026).

### 7. Autorización de plataforma y suspensión social

La autenticación y la autorización son capas separadas. `app_user` puede tener varias asignaciones
en `user_role`; los roles son `moderator`, `admin` y `editorial_curator`, y la ausencia de
asignaciones deja al usuario con sus permisos normales. Los permisos se derivan en backend y no se
guardan en la cookie ni en la sesión persistida, para que una revocación tenga efecto en la
siguiente operación sensible.

`moderator` puede revisar reportes, ocultar/restaurar comentarios, reseñas y listas, y aplicar una
restricción temporal `social_activity`. La suspensión se puede ejecutar desde la consola de
moderación, desde el perfil del usuario o desde un comentario/reseña ajeno (acción visible solo con
el permiso `moderation.suspend_social`). `editorial_curator` autoriza contenido editorial: con el
permiso `editorial.author` crea, edita y propone listas editoriales, pero no puede publicarlas ni
retirarlas. `admin` hereda los permisos de moderación, tiene los dos permisos editoriales
(`editorial.author` y `editorial.publish`) y además gestiona roles mediante operaciones internas.
Ninguno de estos roles edita el catálogo de MusicBrainz.

`editorial_curator` es el rol de las **personas** que autoran contenido; no debe confundirse con la
**cuenta curadora** `@exploracion` (la identidad pública de las listas oficiales, sin
`password_hash`, que no inicia sesión). Las listas editoriales siguen siendo propiedad de
`@exploracion`; `user_list.editorial_author_id` registra a la persona que las creó y las acciones
del flujo (crear/editar/proponer/publicar/retirar) quedan en `editorial_action`. Ver ADR 0013.

Una restricción social activa bloquea nuevas mutaciones públicas o sociales (comentarios, reseñas,
ratings, actividad compartible, seguimientos, favoritos/guardados y listas visibles), pero permite
login, lectura, perfil propio, diario privado, colección y privatización/borrado propio cuando la
superficie ya lo permite. No oculta ni borra automáticamente contenido previo; la moderación de ese
contenido es una acción separada y auditable. Ver ADR 0012.

Las superficies web protegidas viven fuera del área de ajustes del dueño (`/me/settings`): `/[locale]/moderation` requiere
`moderation.review_content` para la cola y usa `moderation.suspend_social` para restricciones;
`/[locale]/admin` requiere `editorial.author` y muestra los controles de publicar/retirar solo con
`editorial.publish` (una sola superficie permission-aware, sin página paralela para curadores). La
navegación solo muestra esos enlaces cuando el permiso efectivo está presente, pero cada página y
endpoint vuelve a comprobarlo server-side. La asignación y revocación de roles sigue siendo interna
y no existe una UI para editar roles. La superficie administrativa opera únicamente sobre las listas
de la cuenta curadora `@exploracion` (`/explore`), no sobre listas personales de usuarios comunes.

### 8. Recuperación de contraseña

Implementada por ADR 0014. Un usuario con contraseña local puede pedir un link de restablecimiento y
definir una contraseña nueva sin intervención manual.

`POST /api/auth/password/forgot` recibe `{ email, locale? }` y responde **siempre `202`** para un
email bien formado —exista o no la cuenta y sea local o solo-Google— para no permitir enumerar
cuentas. Solo cuando existe un `app_user` con `password_hash` no nulo genera un token opaco de 32
bytes, guarda su hash SHA-256 en `password_reset_token` (nunca el token en claro), invalida los
tokens previos de esa cuenta y envía un correo con el link
`/<locale>/auth/reset-password?token=...` (TTL de 30 minutos). Las cuentas creadas con Google no
tienen contraseña local y **no** pueden restablecer por esta vía: la coincidencia de email no basta
para vincular (ADR 0010), así que no se crea contraseña local alguna.

`POST /api/auth/password/reset` recibe `{ token, password }`. Consume el token de forma atómica
(`DELETE ... RETURNING`), aplica la misma política de contraseña que el registro (Argon2id,
`min(8).max(128)`) y, si es válido, actualiza `app_user.password_hash`, borra todos los tokens de
restablecimiento y **todas las sesiones** del usuario (sin autologin: se exige login explícito). Un
token inexistente, expirado o ya usado responde `400 INVALID_RESET_TOKEN` sin distinguir el caso.

El envío de correo pasa por una interfaz de transporte (`src/services/email/`). El adaptador
`console` (desarrollo) escribe el mensaje por consola y está prohibido en producción; el adaptador
`resend` (`src/services/email/resend-transport.ts`, único punto de salida a Resend, por HTTP sin
dependencia nueva) se activa con `EMAIL_TRANSPORT=resend` y exige `RESEND_API_KEY` y `EMAIL_FROM`.
Sin transporte real configurado, el flujo falla cerrado con `503 EMAIL_CONFIG_MISSING` para no
exponer un flujo que no entrega correo ni filtrar el token por logs. Un error de entrega lanza
`EmailDeliveryError` con el estado HTTP y nunca registra el cuerpo de la respuesta (puede repetir el
destinatario y el contenido). Los tests mockean `fetch`; nunca se envía correo real.

El locale del correo se valida contra `src/i18n/routing.ts` (default `es`) y no se persiste, porque
el envío es sincrónico al pedido. La página `/<locale>/auth/reset-password` pre-valida el token sin
consumirlo y aplica `Referrer-Policy: no-referrer` para no filtrarlo por `Referer`. Los tokens
vencidos se limpian con el mismo job que las sesiones (`pnpm run db:cleanup-sessions`).

### 8b. Aceptación de los Términos al crear la cuenta (ADR 0061)

El registro con email exige la casilla de los Términos (`acceptTerms: true`, validada en el cliente y en `RegisterRequestSchema`).
El alta con Google, que se crea en el callback sin formulario nuestro, se apoya en un aviso junto al botón (en el registro y en el
login, porque ambos pueden crear cuentas). En los dos casos se guardan fecha, versión (`TERMS_VERSION`) y modo (`checkbox` o
`notice`) en `app_user`; las cuentas anteriores y los fixtures quedan sin aceptación (nulos). `registerUser(input, acceptance)`
recibe el modo como argumento explícito: solo el handler de registro lo pasa.

### 9. Verificación de email

Implementada por ADR 0015. `app_user.email_verified_at` registra si el email está verificado. La
migración de este cambio hizo backfill de las cuentas preexistentes (`email_verified_at =
created_at`) y las altas de Google se marcan al crearse (el flujo ya exige `email_verified=true`);
las altas locales nuevas quedan nulas hasta consumir un token.

Al registrarse con email local, el alta dispara en **best-effort** el envío de un correo con un token
de un solo uso (hash SHA-256 en `email_verification_token`, TTL de 24 h, único por usuario): si el
envío falla o no hay transporte configurado, la cuenta y la sesión se crean igual y solo se registra
el fallo. `POST /api/auth/email/verify` consume el token y fija `email_verified_at`; la página
`/<locale>/auth/verify-email` pre-valida el token sin consumirlo (el consumo ocurre al presionar el
botón, para que un escáner de correo no verifique solo) y evita la fuga del token por `Referer`
mediante el metadata `referrer: "no-referrer"` (renderiza `<meta name="referrer">`).
`POST /api/auth/email/verify/resend` requiere sesión y reenvía solo al email de la cuenta autenticada;
cada reenvío cuenta contra el rate limit (no se limpia al enviar).

La verificación funciona en **modo soft**: no bloquea login ni acciones; se muestra un aviso con
reenvío en `/<locale>/welcome`, `/<locale>` (Inicio autenticado) y `/<locale>/me/settings` mientras
`email_verified_at` sea nulo. El aviso en bienvenida explica que la cuenta puede usarse antes de
verificar; el aviso en Inicio es compacto; el aviso en Ajustes se mantiene en todas sus pantallas.
Consecuencia deliberada: el modo soft **no** impide que alguien reserve un email ajeno (`EMAIL_TAKEN`
sigue aplicando) — solo registra el estado y avisa; el cierre real de ese caso llega con el
enforcement duro, que se activa cambiando el helper centralizado `isEmailVerified`. El email
verificado no habilita por sí solo la vinculación automática por email (ADR 0010).

## Qué no decide este documento

Deliberadamente fuera de alcance acá:

- Otros proveedores OAuth/OIDC distintos de Google y la vinculación explícita de una identidad
  externa con una cuenta local — se implementarán en cambios posteriores usando la interfaz y la
  persistencia preparadas en esta fase (ver ADR 0010).
- El scrobbling con proveedores de streaming sigue siendo Fase 5+ (`architecture.md`).

## Relación con otros documentos

- **`adr/0008-auth-sesiones-y-hash-contrasena.md`**: la decisión y sus alternativas. No se
  reescribe si este documento cambia.
- **`adr/0010-identidades-externas-y-proveedores-oauth.md`**: separación entre usuario e
  identidad externa y ubicación de los adaptadores OAuth/OIDC.
- **`adr/0009-borrado-fisico-rating-comment.md`**: decisión relacionada pero independiente —
  borrado de `rating`/`comment`, no de sesión ni de usuario.
- **`adr/0014-recuperacion-contrasena-y-transporte-email.md`**: token de un solo uso, anti-enumeración
  y transporte de email desacoplado del flujo de restablecimiento.
- **`adr/0015-verificacion-de-email.md`**: estado de verificación del email, token de un solo uso y
  modo soft sin bloqueo.
- **`conventions.md`**: resumen normativo de uso diario, con puntero acá para el detalle.
- **`01-frontend-architecture.md`**: el patrón de Server Components sin round-trip a la propia
  API, que la resolución de sesión hereda directamente.
- **`04-api/errors.md`**: documenta los códigos de error de autenticación y su forma estable para
  el cliente.
