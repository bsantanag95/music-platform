# Convenciones — music-platform

## Nombres

- **Base de datos**: nombres de tablas y columnas en `snake_case`, en singular (`artist`, no `artists`; `release_group`, no `release_groups`).
- **TypeScript/frontend**: `camelCase` para variables y funciones, `PascalCase` para componentes y tipos.
- **Rutas de API**: `kebab-case` (`/api/release-group/:id`).
- **Archivos de documentación**: `kebab-case.md`.

## Identificadores

- Todas las entidades usan `UUID` como clave primaria, no IDs autoincrementales (ver ADR correspondiente).
- Las entidades sincronizadas desde MusicBrainz guardan además su `mbid` (UUID de MusicBrainz) como columna separada y única, para poder hacer upsert idempotente sin duplicar registros.

## Timestamps

- Toda tabla con datos generados por usuarios incluye `created_at` (`TIMESTAMPTZ`, default `now()`).
- Las tablas mutables (ej. `rating`) incluyen además `updated_at`, mantenido por trigger, nunca actualizado manualmente desde la aplicación.

## Borrado

**Decisión confirmada** — ver ADR 0009. `rating` y `comment` usan borrado físico (`DELETE`
real), no soft-delete. Ningún query ni migración nueva debe agregar una columna `deleted_at`
a estas tablas sin reabrir el ADR.

## Autenticación

**Decisión confirmada** — ver ADR 0008, ADR 0010 y `02-architecture/auth.md` para el detalle completo.
Resumen normativo:

- Sesiones server-side con token opaco en cookie `httpOnly`/`secure`/`sameSite=lax`, nunca JWT.
- Contraseñas con Argon2id, nunca un hash débil ni texto plano.
- `app_user.password_hash` es nullable — deja espacio para OAuth futuro sin migración destructiva.
- El `user_id` de toda mutación de `rating`/`comment` sale de la sesión, nunca del body/params.
- Las identidades de proveedores OAuth/OIDC viven en `auth_identity`, nunca en columnas específicas
  de `app_user` como `google_id` o `apple_id`.
- Para proveedores OIDC, `provider_account_id` representa el sub y provider identifica
  inequívocamente el issuer. La pareja (`provider`, `provider_account_id`) es única.
- Los adaptadores de proveedores viven en `src/services/auth/providers/`; los route handlers OAuth
  viven en `src/app/api/auth/`. El frontend nunca recibe secretos, intercambia authorization codes
  ni valida tokens del proveedor.
- Los flujos OAuth/OIDC utilizan Authorization Code con `state` y PKCE; los flujos OIDC utilizan
  además `nonce`.
- La vinculación de identidades externas con usuarios existentes es explícita y no se realiza
  automáticamente por coincidencia de email.
- La sesión usa expiración fija, permite sesiones múltiples, rota tras autenticación y eventos
  sensibles, y no rota en cada request normal. La revocación puede ser individual o global.
- Las sesiones expiradas se limpian mediante job periódico y limpieza oportunista no bloqueante.

## Errores HTTP

- Los route handlers devuelven `{ error, code }` ante errores y los códigos estables se documentan
  en `docs/04-api/errors.md`. El frontend usa `code` para localizar el mensaje y nunca muestra el
  texto crudo de `error`.
- **Una página solo responde `notFound()` ante un rechazo del servicio.** En el `catch` va primero `rethrowUnexpected(error)`
  (`src/lib/api/expected-error.ts`): deja pasar los `ApiError` 4xx y vuelve a lanzar lo demás, que llega al límite de error y al
  registro. Sin eso, una base caída respondía «no existe» (404). ESLint lo exige.
- **Un error que se absorbe a propósito se registra** (`log.warn` si es una degradación esperable, `log.error` si no), salvo que el
  comentario diga por qué no importa (almacenamiento del navegador, cancelar un cuerpo que ya no se lee).
- **Toda salida a otro servicio lleva timeout** (`AbortSignal.timeout`, o el del SDK): el de `fetch` por defecto es de 5 minutos.

## Internacionalización (i18n)

**Decisión confirmada** — ver ADR 0007 y `02-architecture/i18n.md` para el detalle completo de
la arquitectura. Resumen normativo para uso diario:

- **Rutas de página**: slugs neutros en inglés, iguales para todos los locales (`/search`, no
  `/buscar`; `/artist/[slug-id]`, no `/artista/[slug-id]`). El locale vive exclusivamente como
  segmento de ruta (`src/app/[locale]/...`), nunca traducido en el slug mismo. Esto corrige la
  propuesta original de `03-best-practices.md`, que sugería slugs en español antes de que se
  confirmara soporte multi-idioma.
- **Segmento dinámico del catálogo**: `/artist`, `/album` y `/song` (y `/users/{usuario}/lists`,
  `/review`) usan `<slug>-<id>`, donde `<id>` es el UUID interno codificado en base58 y `<slug>`
  es texto decorativo derivado del nombre (ver ADR 0022). El id es la verdad: el segmento canónico
  se arma con los helpers de `src/lib/catalog-links.ts` y las páginas redirigen con `308` al
  canónico si el recibido (UUID viejo, slug desactualizado o id pelado) no coincide. Los enlaces
  internos **no** se escriben a mano: un test de cumplimiento lo impide.
- **Rutas de API**: sin cambios — siguen en inglés (`/api/catalog/...`) y reciben el UUID interno
  pelado, no el segmento `slug-id`.
- **Catálogos de mensajes**: `messages/{locale}/{namespace}.json`, namespaces por dominio
  (`common`, `catalog`, `errors`), nunca por página. Ver `i18n.md` §6 para la estructura completa.
- **`components/ui/`** nunca importa `useTranslations` ni conoce el locale activo — recibe texto
  ya traducido vía props requeridas (nunca defaults hardcodeados). Ver `i18n.md` para el
  razonamiento.
- **Navegación programática** (`useRouter`, `Link`) siempre se importa desde
  `src/i18n/navigation.ts`, nunca directo de `next/navigation` — de lo contrario se pierde el
  prefijo de locale al navegar.
- **Datos del catálogo musical** (nombre de artista, título de álbum/canción, biografía) nunca
  se traducen — se muestran tal cual llegan de MusicBrainz. i18n aplica solo al _chrome_ de la
  interfaz.
- **Título de la pestaña**: toda página de `src/app/[locale]` declara su título (`generateMetadata`, o
  `metadata` con `title`, en la página o en un layout de su ruta); sin él la pestaña solo dice el nombre de la
  aplicación. Sale del mismo texto que el encabezado. Si la página carga datos propios para el título (una
  lista, un cuadro), los carga una sola vez por petición con `cache()` de React, compartido entre
  `generateMetadata` y la página. Las que solo redirigen o responden 404 van en la lista de excepciones de
  `src/app/[locale]/page-titles.test.ts`, con su motivo; ese test lo exige.

## Tailwind — nombres de clases canónicos (v4)

**Decisión confirmada.** Se usan siempre los nombres canónicos de Tailwind v4, no los alias
de compatibilidad heredados de v3. El editor los marca vía `suggestCanonicalClasses`
(`tailwindcss(suggestCanonicalClasses)`); esa sugerencia se acepta.

- Caso frecuente: `bg-gradient-to-*` → **`bg-linear-to-*`** (además existen `bg-radial`,
  `bg-conic`). Es un rename puro: el CSS generado es idéntico, sin riesgo visual.
- **Cuidado — no todos los renames son inocuos.** Algunas utilidades de v3 se renombraron
  *y* se recalibraron en v4, así que aplicar la sugerencia a ciegas cambia el resultado:
  - `shadow-sm` (v3) → `shadow-xs` (v4); `shadow` (v3) → `shadow-sm` (v4).
  - Ídem para `blur-*`, `rounded-*` en el escalón `sm`, y `outline-none` → `outline-hidden`
    (el `outline-none` de v4 significa `outline-style: none`, otra cosa).
  - En estos casos se decide clase por clase revisando el render, no con un reemplazo global.
- No se folda en trabajo de feature: la migración de nombres va en su propio commit chico.
- Sin dependencia de lint nueva para esto por ahora (regla de PRODUCT.md: toda dependencia
  nueva necesita justificación explícita). Si más adelante se quiere enforcement en CI,
  evaluar `eslint-plugin-better-tailwindcss` (`no-deprecated-classes`) como decisión aparte.
  Mientras tanto: la pista del editor + corrección oportunista al tocar cada archivo.

## Cambiar la URL sin navegar

Los filtros y los parámetros de un solo uso se escriben con `replaceUrl` / `replaceSearchParams` de `src/lib/router-url.ts`.
`history.replaceState(history.state, …)` no sirve: Next reconoce su propio estado, no se entera del cambio y repone la URL
anterior en su próxima actualización (`router.refresh()`); ESLint lo prohíbe. En un efecto que corre al montar, la escritura va
dentro de `afterRouterMount`, porque Next instala su `replaceState` después de los efectos de los hijos. Un listado con filtros en la URL arranca
de ella con `useUrlFilters` (`src/lib/use-url-filters.ts`), no de las props: al volver atrás Next monta la página guardada con las
props de cuando se pidió. La función que valida los parámetros es la misma en la página y en el listado, y los datos iniciales
solo se usan si se resolvieron con esos filtros. En las pruebas,
`NextHistory` y `refreshNextRouter` (`src/test/next-history.tsx`) imitan ese comportamiento.

## Rendimiento del frontend

Medición, resultados y pendientes en `docs/06-operations/frontend-performance.md` (auditoría del 2026-12-04).

- **Las clases de Tailwind se escriben en archivos de `src/`.** `globals.css` limita la búsqueda de clases a `src/`
  (`source("../")`, ADR 0075): una clase que solo aparece en `openspec/`, `docs/`, `mockups/` o `scripts/` no se genera.
- **La imagen principal sobre el pliegue lleva `priority`** (portada del álbum o la canción, foto del héroe): sin él sale con
  `loading="lazy"` y el navegador no la pide hasta tener el diseño, lo que retrasa el LCP.
- **Un diálogo o panel pesado que solo se monta al abrirlo se carga con `next/dynamic`** y un envoltorio `Lazy…` junto al
  componente (ejemplo: `LazyQuickActionsDialog`), sobre todo si su disparador está en el Header o en otro componente de todas las
  páginas. Los tests mockean el envoltorio, no el módulo real.
- **Sin anchos en `ch` en bloques cortos sobre el pliegue** (invitaciones, botones con nota): el `ch` cambia con la fuente y el
  texto cambia de líneas al cargarse la fuente web (CLS). Usar `rem`.
- **Sin `<Suspense fallback={null}>` alrededor de algo que ocupa espacio sobre el contenido:** llega en un trozo posterior del
  stream y empuja lo de abajo. En una página dinámica `useSearchParams` no necesita el límite; si hace falta uno, el fallback
  reserva la misma altura.
- **Los esquemas zod se importan del módulo de su dominio** (`@/lib/api/schemas/<dominio>`); no hay barril. Lo que comparten
  varios dominios va en `schemas/common.ts`.
- **El JavaScript de cliente del layout común no importa zod ni esquemas de forma estática** (Header, campana, buscador y lo
  que cuelgue de ellos): la llamada que valida con un esquema se pide con `import()` al usarse (`loadApi` en `NotificationBell`,
  `loadCatalogApi` en `ScopedSearchField`). `apiFetch` lee el cuerpo de error sin zod. Lo comprueba
  `src/app/[locale]/layout-client-imports.test.ts`.
- **Ninguna página importa zod ni esquemas de forma estática en el cliente** (ADR 0078), salvo los formularios de `auth/`. Las
  llamadas pasan un esquema diferido a `apiFetch` (`const xSchemas = lazySchemas(() => import("@/lib/api/schemas/x"))`,
  `apiFetch(path, xSchemas.XSchema)`); los tipos van con `import type`, un 204 con `NoContentResponseSchema`, y los topes,
  patrones y listas de valores que usa la interfaz se importan de `src/lib/api/rules/` (sin zod). Lo comprueba
  `src/app/[locale]/layout-client-imports.test.ts`.
- **El armazón de `[locale]` no comparte referencias de cliente con la página de Inicio.** Una referencia de cliente es un
  módulo "use client" (o un paquete con componentes cliente: `next-intl`, `next-intl/navigation`, `next/link`, `next/image`…)
  que se renderiza desde código de servidor. Next 15 funde en el manifiesto de cada página los de todas las entradas del grupo
  `app/[locale]` (layout, `not-found`, `error`, la ruta comodín e Inicio) y, si una está también en Inicio, puede ganar la de
  Inicio: las páginas que no la usan por su cuenta descargan el JavaScript de Inicio. Esos archivos (y lo que renderizan desde el
  servidor, como el pie) enlazan con `ShellLink` (`src/components/layout/ShellLink.tsx`) en vez de `Link`, y el layout entrega
  los textos con `LayoutMessagesProvider`. Lo comprueba `src/app/[locale]/layout-client-imports.test.ts`
  (docs/06-operations/frontend-performance.md).
- **Sin cálculos en el nivel superior de un módulo que importan los esquemas** (listas de `Intl`, `Set` grandes): se hacen la
  primera vez que se piden (`getTimezones` en `src/lib/music-identity.ts`).
- **Manejadores de `scroll` o `resize` que leen el diseño** (`getBoundingClientRect`) se agrupan con `requestAnimationFrame`.

## Registro y métricas

Detalle en `docs/06-operations/observability.md` (ADR 0071).

- **En el servidor se registra con `log` de `@/lib/log`**, nunca con `console` (ESLint lo exige en `src/`).
- **Datos en campos, no en el mensaje:** `log.error("no se pudo sincronizar la discografía", { error, artistId })`. Los campos
  se serializan, se filtran por nombre y se pueden buscar; el mensaje no se filtra.
- **Niveles:** `error` = algo falló y alguien debería mirarlo; `warn` = degradación esperable (cola saturada, paso omitido);
  `info` = hechos de operación (petición, fusión); `debug` = diagnóstico local.
- **Métricas:** nombres `snake_case` con unidad (`_seconds`, `_bytes`, `_total` en contadores) y etiquetas de valores
  acotados. Nunca un id, un usuario ni una URL como etiqueta: cada valor es una serie nueva.

## Principio general

Toda convención nueva que surja durante el desarrollo se agrega a este documento en el momento en que se decide, no después — así ninguna herramienta de IA ni colaborador humano tiene que inferir el estilo del proyecto leyendo código existente.
