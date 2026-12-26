# Servidor de desarrollo: velocidad de navegación

Diagnóstico del 2026-12-07/08 ("navegar de una página a otra en local es muy lento") y lo que se cambió. Decisión en la
ADR 0075.

## Cómo se midió

- **Compilación del CSS:** un script con `postcss` + `@tailwindcss/postcss` sobre `src/app/globals.css`, igual que lo procesa
  Next, cambiando solo el `@import`.
- **Servidor de desarrollo:** `.next/trace` del servidor en marcha (tramos `postcss-process`, `compile-path`,
  `client-hmr-latency`) y `curl` contra cada ruta: primera visita (incluye compilar) y dos peticiones RSC (`RSC: 1`, lo que pide
  el router al hacer clic) con la ruta ya compilada.
- **En el navegador:** clics reales entre Inicio, Comunidad, Listas, artista, disco y canción, midiendo cuánto tarda en cambiar
  la URL.

Los números son de una sola máquina Windows con otros procesos corriendo; sirven para comparar, no como objetivo.

## Causas y cambios

### 1. Tailwind recorría todo el repositorio

`@import "tailwindcss";` sin `source(...)` hace que Tailwind busque clases en todo el directorio del proyecto, salvo lo
ignorado por git. Eso eran 5.236 archivos, 2.204 de ellos de `openspec/`, más `docs/`, `mockups/` y `drizzle/`.

| `globals.css` | Compilación del CSS | Archivos vigilados |
|---|---|---|
| `@import "tailwindcss";` | 20–27 s | 5.236 |
| `@import "tailwindcss" source("../");` (solo `src/`) | 0,6–1,8 s | 2.390 |

En `next dev`, cada recompilación del CSS tardaba unos 25 s (mediana de `postcss-process` y de `client-hmr-latency` en la
traza). Como esos archivos quedaban vigilados, cualquier cambio en `openspec/` o `docs/` (por ejemplo, un agente escribiendo
un diseño) volvía a disparar la compilación, y la navegación siguiente la esperaba.

Además, los ejemplos de los documentos colaban en el CSS de producción 36 clases que ninguna página usa, como
`max-lg:max-h-[85dvh]` o `lg:grid-cols-[7fr_5fr]`. Se comparó el CSS generado con los dos `@import`: al limitar la búsqueda
a `src/` no falta ninguna clase.

**Regla:** las clases de Tailwind se escriben en archivos bajo `src/` (`conventions.md`, "Rendimiento del frontend"). Una
clase que solo aparece fuera de `src/` no se genera.

### 2. Webpack compilaba cada ruta al primer acceso

`next dev` usaba webpack. Primera visita a una ruta, ya con el CSS arreglado:

| Ruta | webpack | Turbopack |
|---|---|---|
| `/es` (incluye el layout) | 40,9 s | 14–18 s |
| `/es/activity` | 8,0 s | 4,9–6,2 s |
| `/es/lists` | 9,0 s | 5,3–5,8 s |
| `/es/search?q=pink` | 13,6 s | 8,1–9,0 s |
| `/es/about` | 7,0 s | 2,6–4,4 s |
| `/es/help` | 5,7 s | 3,8–5,2 s |

Turbopack compila cada ruta en 0,7–3 s, según su propio registro. El resto del tiempo de la primera visita es el render
y las consultas. Con la ruta ya compilada, los dos rinden igual (0,3–1,2 s por petición RSC en dev).

**Cambio:** `pnpm dev` ahora corre `next dev --turbopack`. `pnpm run dev:webpack` queda para comparar o por si Turbopack
falla con algo. El build de producción (`pnpm run build`) sigue con webpack, como el CI y los E2E (`E2E_SERVER=dev` también
usa webpack).

**`turbopack.root` fijo en `next.config.mjs`.** Dentro de un worktree de `.claude/worktrees/`, Next ve dos `pnpm-lock.yaml`
y toma como raíz el repositorio principal. En una prueba, una recompilación disparada por archivos de la otra copia abortó
la navegación (`net::ERR_ABORTED` en la petición RSC) y el clic no hizo nada. Con la raíz fija desaparecen el aviso y el
problema.

### 3. Un primer segmento que no es idioma renderizaba la app entera

El middleware de next-intl no pasa por `/favicon.ico`, `/uploads/…`, `/hero/…` ni `/api/…`. Si no existe un archivo o una
ruta ahí, la petición caía en `app/[locale]/…` con ese segmento como idioma. Por ejemplo, `/favicon.ico` devolvía **200 con
la Inicio completa**: `<html lang="favicon.ico">`, sesión, consultas y `Cache-Control: no-store`. Pasaba en cada carga de
página, porque el sitio no declara un icono y el navegador lo pide por defecto. También pasaba con cada portada que faltaba
en `public/uploads/`: en un worktree sin esa carpeta, cada una tardaba 3–7 s y competía con la navegación.

**Cambio:** el layout de `[locale]` llama a `notFound()` si el idioma no está en `routing.locales`, antes de resolver la
sesión (test en `layout.test.tsx`). Ahora esas rutas responden 404 con la página de error de Next, sin tocar la base.

## Pendiente

- **Sin respuesta inmediata al hacer clic.** Las páginas son dinámicas (el layout lee la sesión) y no tienen `loading.tsx`
  a propósito (ADR 0022 y 0068), así que la página anterior sigue en pantalla hasta que la nueva empieza a transmitirse:
  1,3–2,3 s por clic en dev con la ruta compilada. No se resuelve agregando `loading.tsx`. Una opción es un indicador de
  navegación en el Header con `useLinkStatus` (Next ≥ 15.3), sin tocar el router.

## Resuelto aparte

- **N+1 al abrir un disco por primera vez** (`ae96a608`, `fix/album-first-visit-n-plus-one`). El contador de consultas avisaba de
  123 consultas en `/[locale]/album/[id]` al cachear los créditos de MusicBrainz: un `select` y un `insert` de `artist` o
  `work` por crédito. Ahora se guardan en lote; el disco de los tests bajó de 83 a 30 consultas.
- **Icono del sitio** (2026-12-08). El navegador pedía `/favicon.ico` en cada carga y recibía un 404. Ahora `src/app/`
  tiene `favicon.ico` (16, 32 y 48 px), `icon.svg` y `apple-icon.png` (180 px), que Next sirve en la raíz y declara en
  el `<head>`: el monograma provisional del Logo (♪ en tinta sobre ámbar) dibujado con trazos. Los genera
  `scripts/build-site-icons.ts` a partir de `BRAND_COLORS`; si cambia el logo, se actualiza el dibujo y se vuelve a
  correr. `src/middleware.ts` excluye `icon.svg` y `apple-icon.png`, igual que `favicon.ico`, para que no se redirijan a
  `/<idioma>/…`.
- **Carátulas del espejo con 404 según el checkout** (2026-12-08). En desarrollo el driver de storage `local` escribe en
  `<cwd>/public/uploads/`, y cada worktree corre su propio servidor contra la **misma** base. Una carátula espejada desde
  un worktree quedaba en su carpeta, pero `release_group.cover_storage_key` la anunciaba a todos: el checkout principal
  pedía `/uploads/covers/<mbid>/<hash>.webp` y recibía 404 (había 118 archivos repartidos en 8 worktrees, casi todos de
  un backfill). Ahora `pnpm run dev` y `dev:webpack` empiezan con `scripts/link-worktree-uploads.ts`: en un worktree
  vuelca `public/uploads/` en la del checkout principal sin sobrescribir nada (un archivo distinto con el mismo nombre
  se avisa y no se enlaza) y la reemplaza por un enlace (junction en Windows). En el checkout principal no hace nada.
  `pnpm run uploads:link -- --all` lo aplica a todos los worktrees de una vez. Si se borra un worktree, sus subidas ya
  no se pierden: viven en el checkout principal. Se comprobó en Windows que `git worktree remove --force`, `fs.rmSync`
  recursivo y `Remove-Item -Recurse` de PowerShell 5.1 borran el enlace sin entrar en él; `git worktree remove` deja
  atrás la carpeta del worktree con el enlace dentro, que se puede borrar a mano. En producción no aplica: el driver es
  S3/R2, un solo bucket.
  **Actualización (2026-12-26):** quedaban 632 carátulas de scratch sin archivo (ninguna en la base real): 528 espejadas antes del
  enlace, en worktrees ya borrados, y 104 después. Estas últimas salieron de servidores lanzados con `pnpm exec next dev -p …`, que
  **no** ejecuta el enlace. En un worktree hay que usar `pnpm run dev -p <puerto>`, o correr antes `pnpm run uploads:link`.
  El driver `local` ya no guarda en un worktree sin enlazar: avisa en el log, la carátula se sigue viendo desde Cover Art Archive y
  la subida de un avatar o una imagen propia falla hasta enlazar. Para detectar y
  recuperar carátulas sin archivo: `backfill-cover-mirror.ts --check-files` y `--repair-files` (`catalog-scripts.md`).

### Aviso de hidratación en la primera carga de Inicio (2026-12-18)

Al levantar `pnpm run dev` y abrir Inicio con sesión, React avisaba "A tree hydrated but some attributes of the server
rendered HTML didn't match": todos los ids de `useId` de la página (`aria-controls` del buscador del hero, `clipPath` de
las estrellas, pestañas de lanzamientos y comentarios) diferían entre servidor y cliente. Al recargar desaparecía.

En el diff, cada id del servidor era el del cliente con una bifurcación más del árbol (`10`: segundo hijo de dos). El
único fragmento con la página como segundo hijo por encima de esos componentes es `SegmentViewNode`, el explorador de
segmentos de las devtools de Next (`experimental.devtoolSegmentExplorer`, activo por defecto en `next dev` desde 15.5 y
ausente en producción). Se desactivó en `next.config.mjs`; se pierde el panel de segmentos de las devtools, nada más.
No se pudo reproducir en el navegador integrado con la cuenta del seed: depende de cuánto tarde la página en frío. Si el
aviso vuelve con el explorador apagado, la causa es otra y este cambio se revierte.
