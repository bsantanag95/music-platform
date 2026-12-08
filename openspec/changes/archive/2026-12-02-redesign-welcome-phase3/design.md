## Context

Fase 3 del plan de `redesign-welcome-phase1` (archivado en `openspec/changes/archive/2026-12-02-redesign-welcome-phase1/`), sobre la
estructura de la Fase 2 (`WelcomeStepLayout`, `ResultRow`, `ResultList`, `WelcomeStarters`, barra fija). Referencias visuales:
`mockups/welcome-2026-12/a-guia.html` (pasos 2–4) y `c-una-pregunta.html?i=4` (cierre).

Desde la Fase 1 los álbumes del paso 1 son favoritos en el momento de elegirlos, así que el servidor ya sabe qué hay en la estantería: el
paso 2 puede pedir los artistas de esos favoritos sin que el cliente le pase nada.

## Goals / Non-Goals

**Goals:** conexiones entre pasos; teclado completo en los cuatro buscadores; contexto para elegir la canción correcta; un cierre que
muestre lo construido.

**Non-Goals:** sugerencias por género; cambios en el motor o el ranking de búsqueda; nuevas tablas.

## Decisions

### Artistas de la estantería: endpoint propio, desde los favoritos

`GET /api/me/onboarding/suggested-artists` (con sesión; `401` sin ella) devuelve hasta 8 artistas principales (`credit.role = 'primary'`)
de los **álbumes favoritos** de la persona que **aún no sigue**, ordenados por cuántos de sus favoritos firman y luego por nombre:
`{ artists: [{ id, name, disambiguation, albumCount }] }`. Solo lecturas locales. El paso 2 lo pide al mostrarse (y de nuevo si cambió la
estantería desde la última vez); seguir uno lo saca de la lista. Leer de los favoritos y no de la selección del cliente evita un parámetro
con ids y usa la misma verdad que el perfil.

Alternativa descartada: guardar el artista en `PickedAlbum` desde los resultados: las sugerencias locales no traen id de artista y los
valores ya guardados en la pestaña no lo tendrían.

### Pasos 3 y 4 con lo que ya hay

- **Paso 3:** con el campo vacío y Álbum activo, `ResultList` muestra los discos de la estantería (de `picked`, con su carátula) con
  «Registrar»; lo ya registrado no aparece.
- **Paso 4:** con el campo vacío y Álbum activo, las sugerencias «Para empezar» que no están en la estantería ni guardadas, con «Guardar».
  Reutiliza `starters` (ya en el cliente).

### Combobox compartido

`useResultsCombobox(results.length)` devuelve las props del campo (`role="combobox"`, `aria-expanded`, `aria-controls`,
`aria-activedescendant`, `onKeyDown`) y del contenedor (`role="listbox"`) y el índice activo. `ResultRow` recibe `id` y `active` (resaltado
y `aria-selected`) y cada fila es `role="option"`; el botón de verbo conserva su nombre accesible. ↑/↓ mueven el activo (con
`scrollIntoView({ block: "nearest" })`), Enter ejecuta la acción del activo, Escape vacía el campo (y no propaga si había texto). Cambiar el
texto reinicia el activo. Mismo comportamiento que `ScopedSearchField` del Header, sin compartir su código (aquí la acción escribe en la
cuenta; allá navega).

### Canciones con contexto

`useTargetSearch` conserva, para cada canción, el primer álbum del grupo (preferencia: de estudio) como `context: { albumId, albumTitle,
year, coverThumbUrl, coverResolved }`. La fila muestra «de <álbum> · <año>» bajo el artista y la carátula de ese álbum. Las sugerencias
locales de canción no traen álbum: muestran el contexto cuando llega la búsqueda completa (mismo mecanismo que completa año y categoría).

**Hallazgo al implementar:** la bienvenida busca canciones en modo de elección (`purpose=pick`), que por diseño no trae apariciones
(`speed-up-quick-actions-search`: presupuesto de solicitudes). Se amplía solo lo gratuito: un grupo con grabación local devuelve las
apariciones que el catálogo ya conoce (ya cargadas; ni solicitudes ni escrituras). Una canción que solo llega de MusicBrainz sigue sin
contexto: darle uno exigiría crear stubs de release-group a partir de las ediciones de la búsqueda en cada consulta, un cambio del modo de
elección que queda como mejora aparte.

### Cierre de «C»

`WelcomeSummary` reemplaza el resumen actual: título «Todo listo», la estantería en abanico (hasta 5 carátulas de `picked`, rotadas,
decorativas, ocultas a lectores), una fila de cifras (discos, artistas, escuchas, Pendientes; solo las mayores que cero), «Ir a Inicio»
(principal) y «Ver mi perfil» (`/users/<usuario>`, secundario), y «También puedes» con géneros y valorar un disco siempre, después Explorar
(si está activo) y Buscar gente. `WelcomeFlow` recibe el `username` desde la página. Con `prefers-reduced-motion`, sin animación de
entrada.

## Risks / Trade-offs

- [Un endpoint más] → lectura acotada (favoritos de una persona, límite 8), sin parámetros; contrato en `docs/04-api/contracts.md`.
- [Enter en un combobox que escribe en la cuenta] → solo con un resultado activo (resaltado y anunciado); sin activo, Enter no hace nada.
- [Contexto de canción engañoso si el primer álbum es una recopilación] → se prefiere el de estudio; si no hay, el primero, con su tipo.

## Migration Plan

Sin migraciones.

## Open Questions

_(ninguna)_
