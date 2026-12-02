## Why

Tercera y última fase del rediseño de la bienvenida (auditoría del 2026-12-01, `mockups/welcome-2026-12/`; dirección «A · Guía afinada» con
el cierre de «C»). Las Fases 1 y 2 (archivadas) dejaron un flujo que no pierde trabajo, con sugerencias, panel de lo construido, verbos y
una sola salida. Quedan las **conexiones entre pasos** que la auditoría echó en falta —los artistas de los discos elegidos no se proponen
en el paso 2, el paso 3 obliga a buscar lo que ya está en la estantería—, los **buscadores sin teclado** (no responden a ↑↓ ni a Enter, a
diferencia del buscador del Header), las **canciones sin contexto** para distinguir versiones (la de Ravenlight salía antes que la de The
Weeknd sin álbum ni año) y un **cierre sin recompensa**: «Todo listo» es una lista de conteos sin la estantería ni un enlace al perfil, y
«Valorar un disco» depende sin motivo de no haber registrado escuchas.

## What Changes

- **Paso 2 — «De tu estantería»:** antes del buscador, los artistas principales de los álbumes favoritos de la persona que aún no sigue,
  con «Seguir». Nuevo `GET /api/me/onboarding/suggested-artists` (solo lecturas locales).
- **Paso 3 — «¿Uno de tu estantería?»:** con el campo vacío, los discos elegidos en el paso 1 como resultados con «Registrar».
- **Paso 4 — «Populares que aún no elegiste»:** con el campo vacío, las sugerencias «Para empezar» que no están en la estantería, con
  «Guardar».
- **Buscadores con teclado:** los cuatro campos pasan a combobox (`role="combobox"`, `aria-activedescendant`): ↑↓ recorren los
  resultados, Enter ejecuta la acción del activo y Escape vacía el campo.
- **Canciones con contexto:** cada canción muestra el álbum principal donde aparece y su año («de A Night at the Opera · 1975»), con la
  carátula de ese álbum.
- **Cierre de «C»:** «Todo listo» muestra la estantería en abanico (carátulas de los discos elegidos), los conteos como cifras, «Ir a
  Inicio» como acción principal y «Ver mi perfil» como secundaria; «También puedes» ofrece siempre géneros y valorar un disco, después
  Explorar y Buscar gente.

### Goals

- Que cada paso aproveche lo hecho en los anteriores, que todo se pueda hacer con el teclado y que el final muestre lo construido.

### Non-Goals

- Sugerencias por género (dirección C): exige un paso de géneros y datos por género que no existen.
- Cambiar el motor de búsqueda o su ranking (la búsqueda por artista sin tilde es un cambio aparte de `catalog-search`).

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `onboarding`: artistas de la estantería en el paso 2, estantería en el paso 3, populares en el paso 4, buscadores con teclado, canciones
  con álbum y año, cierre con la estantería y «Ver mi perfil».

## Impact

Nuevo `GET /api/me/onboarding/suggested-artists` (`src/app/api/me/onboarding/suggested-artists/route.ts`) y su servicio en
`src/services/onboarding/`; `src/lib/api/onboarding.ts` y esquema; `src/components/quick-actions/use-target-search.ts` (contexto de las
canciones); `src/components/onboarding/*` (combobox compartido, sugerencias por paso, resumen); mensajes `messages/{es,en}/onboarding.json`;
`src/i18n/client-messages.json`; tests; `docs/05-features/onboarding.md` y `docs/04-api/contracts.md`. Sin esquema nuevo ni dependencias.
Las páginas informativas no cambian.
