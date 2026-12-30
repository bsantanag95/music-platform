# Despliegue a producción: plan y costos

Plan para el primer despliegue público (decidido el 2026-12-24): **Railway** para la app y los trabajos programados,
**Neon** para Postgres, **Cloudflare R2** para imágenes y **Resend** para el correo. Es un plan: nada de esto está
configurado todavía. Al ejecutarlo, marcar cada paso y anotar aquí lo que haya cambiado respecto de lo previsto.

## 1. Arquitectura

```
                  ┌──────────────────────── Railway (US East) ────────────────────────┐
navegador ──DNS──▶│ servicio web: next start (1 instancia, siempre encendida)          │──▶ MusicBrainz / Wikimedia / ListenBrainz
                  │ servicios cron: tsx scripts/<job>.ts (arrancan, corren y terminan) │
                  └───────────────┬───────────────────────────────┬───────────────────┘
                                  │ conexión directa (TLS)        │ S3 API / HTTPS
                                  ▼                               ▼
                        Neon Postgres (aws-us-east-1)    Cloudflare R2 (dominio público con CDN)
                                                         Resend (correo)  ·  Google OAuth
```

- **Por qué un contenedor siempre encendido y no serverless (Vercel):** la app guarda estado en el proceso. Las colas
  hacia MusicBrainz, Wikimedia y ListenBrainz (≥ 1,1 s entre peticiones, ADR 0065), el trabajo en segundo plano de
  `scheduleBackground`, el drenaje ante `SIGTERM` (ADR 0069) y las imágenes con `sharp` suponen un proceso que vive entre
  peticiones. En serverless cada invocación tiene su propia cola y el trabajo posterior a la respuesta se corta.
- **Una sola instancia al principio.** La app ya soporta varias (turnos y límites compartidos en Postgres, ADR 0067),
  pero no hace falta hasta que la latencia o la CPU lo pidan.
- **Misma región para app y base** (este de EE. UU.): cada página hace varias consultas y la latencia entre ambas se
  multiplica. Si el público principal está en Europa, mover las dos juntas (Railway EU West + Neon `aws-eu-central-1`).

## 2. Costo estimado del primer mes

Precios consultados el 2026-12-24 (fuentes al final). Supuesto: decenas a pocos cientos de personas, una instancia web
con ~0,5 GB de RAM y la base por debajo de 2 GB (la de desarrollo ocupa 321 MB con 33 mil artistas y 69 mil álbumes).

| Concepto | Precio | Estimado del mes |
|---|---|---|
| Railway Hobby | 5 USD/mes, incluye 5 USD de uso; RAM 10 USD/GB-mes, CPU 20 USD/vCPU-mes, salida 0,05 USD/GB | **7–12 USD** (web ~0,5 GB + ~0,1 vCPU; los cron solo cobran mientras corren) |
| Neon Launch | Sin mínimo; cómputo 0,106 USD/CU-hora, almacenamiento 0,35 USD/GB-mes | **6–22 USD** (0,25 CU encendido todo el mes ≈ 19 USD; menos si se apaga por inactividad) |
| Cloudflare R2 | Gratis: 10 GB-mes, 1 M operaciones clase A, 10 M clase B; salida gratis | **0 USD** |
| Resend | Gratis: 100 correos/día (≈ 3.000/mes); Pro 20 USD/mes por 50.000 | **0 USD** |
| Grafana Cloud, Sentry, UptimeRobot | Planes gratuitos (`observability.md`) | **0 USD** |
| Google OAuth, MusicBrainz, Wikimedia, ListenBrainz | Gratis | **0 USD** |
| Dominio | Pago anual | **≈ 10–15 USD** una vez |
| **Total** | | **≈ 15–35 USD/mes + dominio** |

**Lo que sube la cuenta:**

- **Resend:** con más de 100 personas suscritas al resumen semanal se supera el límite diario del plan gratis
  (pasar a Pro, 20 USD/mes, o repartir el envío).
- **Neon siempre despierta:** cualquier cosa que consulte la base cada pocos minutos impide que se apague. El monitor de
  uptime debe apuntar a `/api/health` (no toca la base), nunca a `/api/health/ready`.
- **Más RAM o una segunda instancia** en Railway: cada GB son 10 USD/mes.
- **Fuera de la infraestructura:** la revisión legal de Términos y Privacidad (`pendingLegalReview`) y la entidad
  legal siguen en "Por definir"; su costo no está estimado aquí.

### Por qué Neon y no Supabase

| | Neon Launch | Supabase Pro |
|---|---|---|
| Precio base | Por uso, sin mínimo | 25 USD/mes fijo (incluye cómputo Micro) |
| Restauración a un momento (PITR) | Incluida en el plan (historial cobrado como almacenamiento) | Complemento de 100 USD/mes por 7 días |
| Sin PITR | — | Backup diario: hasta un día de pérdida |
| Ramas de la base | Sí: una rama es una copia instantánea | No en Pro |
| Conexión desde Railway | IPv4 directo | Directo solo por IPv6, o pooler en modo sesión, o IPv4 dedicado (≈ 4 USD/mes) |

`backup-restore.md` pide PITR al pasar a producción, y con Supabase eso cuadruplica la factura. Las ramas de Neon
resuelven además la **BD de scratch** que exigen los smoke tests y los E2E (`AGENTS.md`): una rama de producción para
probar un cambio sin tocar los datos reales. Supabase trae auth, storage y API propios que esta app no usa.

## 3. Variables de entorno de producción

En el servicio web y en cada servicio cron (Railway permite variables compartidas del proyecto). Ninguna va en el
repositorio.

| Variable | Valor en producción | Notas |
|---|---|---|
| `NODE_ENV` | `production` | Railway la fija al construir con Node; comprobarla. |
| `DATABASE_URL` | Cadena **directa** (sin `-pooler`) de Neon, con `sslmode=require` | El pooler de Neon es PgBouncer en modo transacción: rompe los advisory locks (`entity-sync`, resumen semanal, calendario) y los parámetros por conexión (`statement_timeout`). |
| `DATABASE_POOL_MAX` | `20` en el servicio web (el valor por defecto) | Medido en `load-testing.md` («Pool de Postgres: 5 frente a 20»): con menos, las páginas esperan conexión. Subirlo más no da capacidad: bajo estrés se agota antes la CPU del proceso de Node («Estrés y pico»), y eso se resuelve con más instancias. Límite: pool × instancias + los cron ≤ `max_connections` de Neon (comprobar con `SHOW max_connections`). Las conexiones se abren al necesitarlas y se cierran tras 60 s ociosas, así que un cron solo ocupa las que usa a la vez. |
| `NEXT_PUBLIC_APP_URL` | `https://<dominio>` | Se fija al construir: cambiarla exige un build nuevo. |
| `AUTH_TRUSTED_PROXY` | `1` (el proxy de Railway) | Obligatoria: sin ella no arranca. Si se pone Cloudflare en modo proxy delante, `2`. Confirmar en el primer despliegue mirando `X-Forwarded-For` (`auth.md` sección 4). |
| `MUSICBRAINZ_USER_AGENT`, `WIKIMEDIA_USER_AGENT`, `LISTENBRAINZ_USER_AGENT` | `<nombre>/<versión> ( <contacto> )` | Con un contacto de producción, no uno personal. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `GOOGLE_OAUTH_SCOPES` | Cliente OAuth propio de producción | Redirect `https://<dominio>/api/auth/google/callback`; scopes `openid email profile`. |
| `EMAIL_TRANSPORT`, `EMAIL_FROM`, `RESEND_API_KEY` | `resend`, `<nombre> <no-reply@<dominio>>`, clave de envío | Dominio verificado en Resend (SPF, DKIM, DMARC). |
| `EMAIL_UNSUBSCRIBE_SECRET` | `openssl rand -hex 32` | No rotarlo salvo incidente (`notification-digest.md`). |
| `STORAGE_DRIVER`, `STORAGE_S3_*`, `STORAGE_PUBLIC_DOMAIN` | `s3`, endpoint y bucket de R2, claves de un token con acceso solo a ese bucket, `img.<dominio>` | Dominio público sin listado (ADR 0018). |
| `COVER_ART_TAKEDOWN_EMAIL` | Casilla de retiros | Habilita el espejo de carátulas y publica el contacto en el pie. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Casilla de soporte | Se fija al construir. |
| `METRICS_TOKEN` | `openssl rand -hex 32` | Para que Grafana Alloy lea `/api/metrics`. |
| `SHUTDOWN_DRAIN_DELAY_MS`, `SHUTDOWN_TIMEOUT_MS` | `0`, `25000` | El plazo de gracia de Railway entre `SIGTERM` y `SIGKILL` (`RAILWAY_DEPLOYMENT_DRAINING_SECONDS`) debe superar al plazo: fijarlo en `30`. |
| `EXPLORE_ENABLED` | Sin valor (apagado) | Hasta tener contenido semilla suficiente (`explore.md`). |
| `MB_INDEX_DATABASE_URL` | Sin valor hasta el paso 12 | Índice de búsqueda de MusicBrainz, con la cuenta de solo lectura. Quitarla es la vuelta atrás. |
| `ALLOW_SMOKE_ON_REAL_DB` | **Nunca** | Ni en la web ni en los cron. |

## 4. Plan paso a paso

### Paso 0 — Cuentas y dominio

1. Comprar el dominio (Cloudflare Registrar cobra el precio de costo) y dejar el DNS en Cloudflare.
2. Crear cuentas de Railway (Hobby), Neon (Launch), Cloudflare (R2) y Resend, con un correo del proyecto, no personal.
3. Crear las casillas de soporte y de retiro de carátulas.

### Paso 1 — Base de datos (Neon)

1. Proyecto en `aws-us-east-1`, Postgres de la misma versión mayor que la local.
2. Cómputo: autoescalado 0,25–1 CU; apagado por inactividad a los 5 minutos (subirlo o desactivarlo si el primer
   acceso tras la pausa se nota lento). Ventana de restauración: 7 días.
3. Copiar la cadena directa (sin `-pooler`). Comprobar `SHOW max_connections`.
4. Crear una rama `scratch` para smoke tests y E2E contra producción simulada; nunca correrlos contra `main`.

### Paso 2 — Imágenes (R2)

1. Bucket `music-platform-media`, dominio público `img.<dominio>` sin listado.
2. Token de API con lectura y escritura **solo** de ese bucket.
3. Probar una subida de avatar en el primer despliegue (Paso 5).

### Paso 3 — Correo (Resend)

1. Agregar el dominio y cargar en Cloudflare los registros SPF, DKIM y DMARC que pida.
2. Clave de API con permiso solo de envío.

### Paso 4 — Google OAuth

1. En Google Cloud Console, cliente OAuth de producción separado del de desarrollo, con el redirect del dominio.
2. Pantalla de consentimiento con nombre, logo, enlaces a `/privacy` y `/terms`. Con solo `openid email profile` no
   hace falta la verificación de Google.

### Paso 5 — Servicio web (Railway)

1. Servicio desde el repositorio de GitHub, rama `main`, región US East.
2. Node 22: lo fija `.nvmrc`, que leen tanto Railpack (el builder de Railway) como el CI (`node-version-file`). No se
   usa `engines.node` a propósito: Railpack lo leería antes que `.nvmrc` y pnpm avisaría en cada instalación local con
   otra versión. No definir `RAILPACK_NODE_VERSION`, que pisa a `.nvmrc`. En el primer build, confirmar en el registro
   que instaló Node 22.
3. Construcción `pnpm install --frozen-lockfile && pnpm run build`; arranque `pnpm start`.
4. **Comando previo al despliegue** (pre-deploy): `pnpm exec tsx src/db/migrate.ts`. Sin `--env-file` (`db:migrate`
   lo lleva y fallaría sin `.env`). `tsx` está en `dependencies` (no en `devDependencies`) porque producción lo usa
   para las migraciones y los cron: sigue ahí aunque se active la poda de dependencias de desarrollo
   (`RAILPACK_PRUNE_DEPS`, apagada por defecto). Si una tabla está ocupada, falla a los 10 s sin dejar nada a medias: volver a desplegar
   (`migrations.md`).
5. Healthcheck de despliegue: `/api/health/ready` (llega a la base; si falla, Railway no cambia el tráfico).
6. `RAILWAY_DEPLOYMENT_DRAINING_SECONDS=30` y las variables de la sección 3.
7. Dominio propio `<dominio>` y `www` (redirige). Cloudflare en modo **solo DNS** para no sumar un salto de proxy.

### Paso 6 — Carga inicial de datos

La base de producción empieza **vacía**: el catálogo es un espejo reconstruible (`data-classification.md`) y se llena
solo al navegar. No se copia la base local (tiene cuentas de prueba y pudo recibir fixtures de smoke tests).

Desde un shell con las variables del servicio (`railway run …` o un cron de una sola vez):

1. Migraciones: las aplica el pre-deploy.
2. `pnpm exec tsx scripts/load-genre-taxonomy.ts` — géneros desde `data/genres/taxonomy.json`.
3. `pnpm exec tsx scripts/load-awards.ts` — premios desde `data/awards/` (crea stubs, no consulta MusicBrainz).
4. Visitar las páginas de los artistas del muro de Inicio (`src/lib/config/hero-covers.ts`) para precalentar el catálogo
   y las carátulas, o correr `backfill-artist-discography.ts` con esa lista (`catalog-scripts.md`).
5. `pnpm exec tsx scripts/backfill-cover-mirror.ts` — espeja en R2 las carátulas ya ingeridas.
6. **No** correr ningún `seed-*.ts` ni smoke test contra producción.

### Paso 7 — Trabajos programados (servicios cron de Railway)

Cada uno es un servicio del mismo repositorio con su comando de arranque y su horario (UTC). El proceso debe terminar
al acabar; Railway no lanza una corrida nueva si la anterior sigue viva.

| Trabajo | Comando | Horario (UTC) | Documento |
|---|---|---|---|
| Mantenimiento (sesiones, tokens, retenciones) | `pnpm exec tsx scripts/db-maintenance.ts` | Diario 08:00 | `maintenance.md` |
| Resumen semanal por correo | `pnpm exec tsx scripts/send-notification-digests.ts` | Lunes 10:00 | `notification-digest.md` |
| Invitación al año en discos | `pnpm exec tsx scripts/send-year-invitations.ts` | Diario 09:00 | `year-invitations.md` |
| Calendario de lanzamientos (respaldo; Inicio ya lo dispara cada 24 h) | `pnpm exec tsx scripts/sync-release-calendar.ts` | Diario 06:00 | `home.md` |
| Imágenes huérfanas de tier lists | `pnpm exec tsx scripts/sweep-orphan-images.ts --apply` | Semanal, domingo 07:00 | ADR 0094 |
| Revalidar el espejo de carátulas | `pnpm exec tsx scripts/revalidate-cover-mirror.ts --older-than=90d` | Mensual, día 1 05:00 | ADR 0018 |

El backup lo cubre la ventana de restauración de Neon. Un volcado lógico semanal a R2 queda como mejora opcional.

### Paso 8 — Observabilidad (planes gratuitos)

1. **UptimeRobot** sobre `https://<dominio>/api/health` cada 5 minutos, aviso por correo.
2. **Grafana Cloud**: Alloy como servicio de Railway leyendo `/api/metrics` con `METRICS_TOKEN`; cargar
   `observability-alerts.yml`. Puede esperar a la segunda semana: los registros de Railway (7 días en Hobby) bastan al
   principio.
3. **Sentry**: no integrado todavía (`observability.md`); al integrarlo, actualizar Privacidad (recibe datos personales).

### Paso 9 — Páginas legales (antes de abrir al público)

Privacidad dice hoy que el alojamiento y la base "todavía no está definido". Con los proveedores elegidos, en el mismo
cambio y en ambos idiomas (`messages/{es,en}/legal.json`, fecha en `src/lib/info-pages.ts`, `info-pages.md`):

- Nombrar a Railway y Neon como encargados del tratamiento, y confirmar Resend y R2 (hoy figuran como "previstos").
- Ubicación de los datos (EE. UU.) y transferencias internacionales. Dejar en "Por definir" los acuerdos de
  tratamiento hasta firmarlos.
- Cookies: confirmar que Railway y R2 no ponen cookies propias en el dominio de la app.
- Retención de los registros de Railway (7 días en Hobby) en el punto de registros técnicos.

### Paso 10 — Comprobación tras el primer despliegue

- [ ] `/api/health` y `/api/health/ready` responden 200.
- [ ] Alta con correo: llega la verificación (Resend) y el enlace usa el dominio, no `localhost`.
- [ ] Inicio de sesión con Google y vuelta a `/<locale>/search`.
- [ ] Buscar un artista que no esté en la base: se ingiere desde MusicBrainz y la carátula sale de `img.<dominio>`.
- [ ] Subir un avatar: queda en R2.
- [ ] Imagen de compartir (`/api/share/image/...`) con las fuentes de la marca.
- [ ] Tres intentos de login fallidos desde dos redes distintas: el rate limit los cuenta por separado
      (`AUTH_TRUSTED_PROXY` bien puesto).
- [ ] Redesplegar con tráfico: los registros muestran el drenaje y ninguna petición termina en 502.
- [ ] Cada servicio cron corrido a mano una vez, con salida 0.

### Paso 11 — Volver atrás

- **Código:** Railway permite volver a un despliegue anterior con un clic. Las migraciones no se revierten solas: una
  migración que no sea compatible con la versión anterior del código se despliega en dos pasos (primero el esquema
  aditivo, después el código).
- **Datos:** restaurar en Neon a un momento previo **en una rama nueva**, comprobarla y solo entonces moverle el tráfico.
  Nunca restaurar encima de `main` a ciegas.

### Paso 12 — Índice de búsqueda de MusicBrainz (después del primer despliegue)

La app funciona sin él: buscar espera el turno de MusicBrainz. Activarlo cuando lo demás esté estable, para poder ver su efecto (ADR 0108).

1. **Corrida de prueba**, sin nada configurado: Actions → «Índice de MusicBrainz» → *Run workflow* sin marcar «Publicar». Informa velocidad, disco, tiempo y aciertos.
2. **Base y cuentas**, por SQL y no desde la consola de Neon, que da a sus roles permiso para leer todas las bases. Conectado a la rama principal como dueño del proyecto:

   ```sql
   CREATE ROLE mbindex_loader LOGIN PASSWORD '<una>';
   CREATE ROLE mbindex_reader LOGIN PASSWORD '<otra>';
   GRANT mbindex_loader TO CURRENT_USER;
   CREATE DATABASE music_platform_mbindex OWNER mbindex_loader;
   REVOKE CONNECT ON DATABASE <base principal> FROM PUBLIC;   -- el dueño conserva su acceso
   ```

   Dentro de `music_platform_mbindex`, para que valga en los esquemas que cree cada recarga:

   ```sql
   CREATE EXTENSION IF NOT EXISTS pg_prewarm;   -- opcional: precarga lo más usado antes del cambio
   GRANT EXECUTE ON FUNCTION pg_prewarm(regclass, text, text, int8, int8) TO mbindex_loader;
   ALTER DEFAULT PRIVILEGES FOR ROLE mbindex_loader GRANT USAGE ON SCHEMAS TO mbindex_reader;
   ALTER DEFAULT PRIVILEGES FOR ROLE mbindex_loader GRANT SELECT ON TABLES TO mbindex_reader;
   ```
3. **GitHub:** entorno `mb-index` limitado a la rama `main`, con el secreto `MB_INDEX_PUBLISH_URL` (cadena **directa** de `mbindex_loader`, con `sslmode=require`).
4. **Primera publicación:** el mismo flujo, marcando «Publicar».
5. **Activar:** `MB_INDEX_DATABASE_URL` en el servicio web, con `mbindex_reader`, y la variable de repositorio `MB_INDEX_RELOAD=on`, que enciende el horario (domingos 07:23 UTC).
6. **Decidir tras una semana.** Se queda si menos del 5 % de las búsquedas se pierde por tiempo (`catalog_search_source_total`) y Neon no pasa de 0,5 CU de media. Si no, quitar la
   variable de la web: vuelve a MusicBrainz sin desplegar código.

| Costo del índice (precios del 2026-12-30) | Al mes |
|---|---|
| Almacenamiento: 3,2 GB a 0,35 USD | 1,1 USD |
| Historial de restauración de cada recarga: unos 4 GB a 0,20 USD | 0,8 USD |
| Cómputo de la publicación semanal | 0,2 USD |
| GitHub Actions (repositorio público) | 0 USD |
| Si las búsquedas mantienen Neon en 0,5 o 1 CU en vez de 0,25 | 19 o 58 USD más |

La corrida de prueba en GitHub tardó 2 h 52 min, sin publicar (2026-12-30). Si algún día el trabajo no cabe en sus 6 h, el mismo comando corre en un cron de Railway con un Postgres temporal al lado: estimar entonces su costo.

## 5. Por confirmar en el primer despliegue

- Que el build use Node 22 desde `.nvmrc` (hay reportes de Railway ignorando la versión pedida; si pasa, fijarla con
  un `mise.toml`).
- El valor por defecto de `RAILWAY_DEPLOYMENT_DRAINING_SECONDS` (se fija en 30 de todos modos).
- El número de saltos de `X-Forwarded-For` que añade Railway.
- `max_connections` de Neon con 0,25 CU frente a `DATABASE_POOL_MAX` (20) × instancias + los cron. Si no alcanza, bajar el pool del servicio web antes que subir el cómputo, y mirar `db_pool_queries_in_flight` en `/api/metrics`.
- El costo del historial de restauración en Neon: 0,20 USD/GB-mes de cambios guardados (consultado el 2026-12-30).

## Fuentes de precios (consultadas el 2026-12-24)

- Railway: <https://docs.railway.com/pricing/plans>, <https://railway.com/pricing>
- Neon: <https://neon.com/pricing>, <https://neon.com/docs/introduction/plans>
- Supabase: <https://supabase.com/pricing>, <https://supabase.com/docs/guides/platform/billing-on-supabase>
- Cloudflare R2: <https://developers.cloudflare.com/r2/pricing/>
- Resend: <https://resend.com/docs/knowledge-base/what-is-resend-pricing>
- Railpack (versión de Node y poda de dependencias): <https://railpack.com/languages/node>
