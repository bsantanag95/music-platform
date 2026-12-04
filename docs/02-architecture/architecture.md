# Arquitectura — music-platform

## Vista general

```
Frontend (PWA, Next.js)
        ↓
API (route handlers REST, Next.js App Router)
        ↓
Servicios de aplicación (ingesta/cache, auth, ratings)
        ↓
Base de datos (PostgreSQL)
        ↓
Servicios externos (MusicBrainz, Cover Art Archive, APIs de streaming)
```

## Responsabilidades por capa

**Frontend (Next.js, PWA).** Renderiza catálogo, perfiles, formularios de valoración/comentario. Responsable de la instalabilidad (manifest, service worker) y del shell offline definido en la Fase 6. No contiene lógica de negocio más allá de validación de UX — toda regla de negocio real (coherencia estrellas/detallada, unicidad de valoración por usuario) se valida también del lado del servidor y de la base de datos, nunca solo en el cliente.

**API (route handlers REST, Next.js App Router).** Expone los procedimientos que el frontend consume: búsqueda, lectura de catálogo, mutaciones de valoración/comentario, autenticación. Ver ADR 0006 sobre por qué REST en vez de tRPC (decisión original de este documento, corregida para reflejar lo efectivamente construido en Fases 1 y 2) y `04-api/contracts.md`/`04-api/errors.md` para el contrato detallado.

**Servicios de aplicación.**

- _Servicio de ingesta y cache_: implementa el patrón de cacheo bajo demanda contra MusicBrainz y Cover Art Archive (ver Fase 2 del roadmap). Es la única capa que habla con las APIs externas de datos del catálogo — el resto del sistema solo consulta la base propia. Esta exclusividad no aplica al flujo OAuth/OIDC del servicio de autenticación.
- _Servicio de auth_: registro, login local, sesión, autorización e identidades externas. Vive en
  `src/services/auth/`; los adaptadores OAuth/OIDC viven en `src/services/auth/providers/` y sus
  route handlers en `src/app/api/auth/`. La autenticación local y el login/alta con Google OAuth/OIDC
  están implementados y desembocan en la misma sesión server-side. Los flujos OAuth/OIDC utilizan
  Authorization Code con state y PKCE, y nonce cuando se utiliza OIDC. El frontend no implementa el
  flujo OAuth/OIDC ni valida tokens del proveedor. El linking explícito se agregó desde Ajustes (ADR 0016); otros
  proveedores quedan diferidos; el scrobbling de servicios de streaming sigue siendo una función posterior de Fase 5.
- _Servicio de ratings/comentarios_: aplica las reglas de negocio de `01-domain/business-rules.md` antes de escribir en la base.

**Base de datos (PostgreSQL).** Fuente de verdad del catálogo curado y de los datos generados por usuarios. Las reglas de coherencia más críticas (estrellas/detallada, unicidad por usuario y objetivo) están reforzadas con constraints a nivel de base, no solo en la capa de aplicación — ver `03-data/sql-model.md`.

**Servicios externos.** MusicBrainz (metadata), Cover Art Archive (carátulas), y más adelante las APIs de Spotify/Apple Music para resolver "qué está escuchando" un usuario en tiempo real.

## Comunicación entre capas

Las llamadas externas de datos del catálogo pasan exclusivamente por el servicio de ingesta/cache — ningún otro componente del sistema llama directo a MusicBrainz o Cover Art Archive. Esta regla no aplica a las llamadas del flujo OAuth/OIDC, que pertenecen al servicio de autenticación y se realizan exclusivamente en el backend. La separación centraliza el cumplimiento del rate limit (1 request/segundo) y del `User-Agent` identificable que exige MusicBrainz, y facilita migrar a un espejo auto-hospedado de la base si el proyecto llega a necesitar uso comercial de la API (ver `03-data/data-licensing.md`).

## Escalabilidad

El catálogo no se precarga: crece con el uso real vía el patrón de cacheo bajo demanda. Esto evita tener que replicar de entrada una base de millones de artistas/álbumes/canciones, y mantiene el costo de infraestructura proporcional a la adopción real del producto.

### Cachés y protección contra estampidas

No hay Redis (diferido mientras haya una sola instancia, `scalability-infrastructure.md` C.3): todas las cachés viven en
Postgres o en la memoria del proceso, detrás de pocas piezas comunes para que el cambio a una caché distribuida sea en un
solo sitio. Cada una aplica estas estrategias:

| Capa | Pieza | Estrategias |
|---|---|---|
| Catálogo (Postgres como caché de MusicBrainz y Wikimedia) | `findOrIngest*`, `entity-sync.ts` | Cache aside; stale-while-revalidate (se sirve lo guardado y se refresca con `after()`); request coalescing (`singleFlight`); cache locking entre procesos (`pg_advisory_xact_lock`); TTL con jitter determinista por entidad (`@/lib/ttl-jitter`). |
| Lecturas pesadas de páginas públicas (Explorar, popularidad, tendencias) | `createTtlCache` (`@/lib/ttl-cache`) | Cache aside en memoria; stale-while-revalidate; request coalescing; último valor bueno ante errores; TTL con jitter aleatorio (±10 %). |
| Búsquedas de MusicBrainz | `cachedSearch` (`musicbrainz/client.ts`) | TTL de 10 min; request coalescing con cancelación. |
| Colas hacia APIs externas | `@/lib/paced-queue` (MusicBrainz, Wikimedia, ListenBrainz) | Backpressure (ADR 0065): primer plano antes que segundo plano, primer plano que falla rápido, segundo plano acotado y con caducidad. El trabajo en segundo plano se programa con `scheduleBackground` (`@/lib/background`), con tope de concurrencia. El turno se reserva además en Postgres (`reserve_rate_slot`, ADR 0067): el límite del servicio se respeta sumando todas las instancias. Al apagarse la instancia (`SIGTERM`, ADR 0069) el segundo plano que no empezó se descarta. |
| Carátulas bajo demanda | `findOrResolveCover` | Request coalescing por álbum; negativos recordados 7 días. |
| Dentro de una petición | `cache()` de React | Deduplicación por render. |
| HTTP | `@/lib/http/cache-control` | Las páginas salen `private, no-store` (dependen de la sesión). Caché solo en APIs: carátulas `public` con `stale-while-revalidate`, búsqueda y sugerencias `private` cortas, estáticos de Next `immutable`; el espejo de carátulas en storage, `immutable`; las imágenes subidas por usuarios, `public, max-age=86400` (clave única por subida, pero un borrado o una moderación deben dejar de verse); `public/hero/`, un día con `stale-while-revalidate` (`next.config.mjs`). |

Un TTL fijo hace que lo que se cargó junto venza junto (todas las cachés de memoria nacen al arrancar; una importación
trae muchos artistas a la vez): por eso los TTL llevan jitter. Y un vencimiento no debe hacer esperar a nadie: se sirve el
valor anterior y se recalcula una sola vez en segundo plano.

## Autenticación

Se define en `auth.md`, ADR 0008 y ADR 0010. La autenticación local y la futura autenticación
OAuth/OIDC desembocan en la misma sesión server-side. `app_user.password_hash` es nullable y las
identidades externas se almacenan en `auth_identity`, sin columnas específicas por proveedor.
