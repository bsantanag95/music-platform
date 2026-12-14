## Why

La pregunta que más se hace quien colecciona, sobre todo frente a una batea, es "¿ya lo tengo?". Hoy la página no la
responde: Tengo y Busco son dos pestañas con dos buscadores, así que hay que buscar dos veces, y un álbum que se busca y
ya se tiene en otro formato aparece partido en dos lugares. Además, el buscador distingue tildes y apóstrofos: "beyonce"
no encuentra "Beyoncé" y "guns n' roses" no encuentra "Guns N’ Roses", que es como lo escribe MusicBrainz.

Tras la Fase 1, Tengo es una vitrina de objetos y Busco sigue siendo una lista de filas, sin relación visual entre sí.

Es la **Fase 2 de 3** de la dirección B + Lomos elegida el 2026-12-14
(`mockups/me-collection-2026-12/b-vitrina.html`; plan general en el `design.md` de la Fase 1).

## What Changes

- **Una sola página.** Desaparecen las pestañas Tengo / Busco. La vitrina muestra lo que se tiene y debajo, en la misma
  página, la sección **"En tu búsqueda"**. La fila de formatos suma un acceso "Busco 6" que lleva a ella.
- **Buscador común "¿Ya lo tengo?"**: busca a la vez en lo que se tiene y en lo que se busca, y responde con una frase:
  "Tienes 2 (Vinilo y CD) y buscas 1", "No lo tienes, pero lo estás buscando" o "No lo tienes ni lo estás buscando".
- **Búsqueda sin tildes ni signos**: ignora tildes, apóstrofos y puntuación, y admite artista y título juntos ("dokken
  tooth"). Vale también para el buscador de la colección ajena.
- **Lo buscado, como silueta**: en la Vitrina cada variante se dibuja con la forma de su formato, en línea discontinua y
  con la carátula apagada, con "Ya tienes: …" y "Lo conseguí". Tocarla abre su ficha. En Lista detallada e Índice se
  conservan las filas actuales.
- **Barra en dos filas**: formatos arriba; buscador, "Filtros" (edición, agrupar y orden, ahora recogidos también en
  pantallas anchas), vista y "Seleccionar" abajo.
- **"Lo conseguí"** hace aparecer la copia en la vitrina de la misma página, sin cambiar de pestaña.
- `?tab=wanted` sigue funcionando: abre la página y baja a "En tu búsqueda".

Sin migraciones, sin endpoints nuevos y sin cambios en la forma de las respuestas. La búsqueda sigue siendo privada.

## Capabilities

### New Capabilities
(ninguna)

### Modified Capabilities
- `physical-collection`: página única sin pestañas, barra en dos filas, buscador común con respuesta, búsqueda sin tildes.
- `collection-wishlist`: sección en la página de la colección, siluetas y ficha de lo buscado, búsqueda sin tildes.

## Impact

- **Servicios**: `src/services/collection/collection.ts` y `wanted.ts` (condición de `q`, compartida).
- **Componentes** (`src/components/collection/`): `CollectionShelf`, `WantedShelf` (pasa a sección sin barra propia),
  `CollectionObject` (silueta), `ShelfGrid`, `CollectionToolbar`, `CollectionFormatSegments`; nuevos para la respuesta y la
  ficha de lo buscado; se retira `CollectionTabs`.
- **Página**: `src/app/[locale]/me/collection/page.tsx` lee las dos listas en paralelo.
- **Textos**: `messages/{es,en}/collection.json`, `src/i18n/client-messages.json`.
- **Docs**: `docs/05-features/physical-collection.md` y la descripción de `q` en `docs/04-api/contracts.md`.
