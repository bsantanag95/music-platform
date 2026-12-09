## Why

La tier list es la Lámina que mejor funciona, pero hoy solo vive en lo personal: el editor propio, su página
pública y el botón de la discografía propia. Quien visita la página de un artista —con o sin cuenta— nunca la ve.
Ya existen los siete niveles (escala de la casa), sus colores, la vista `TierListView` y la media de la comunidad
por disco: falta derivar de eso una vista pública y conectar las tier lists de la gente con el artista del que
tratan.

## What Changes

- **Tier de la comunidad en la discografía del artista:** una tercera vista, «Tier», junto a grilla y tabla, en
  cada sección. Reparte los discos en S–F según la media de estrellas de la comunidad, con el mismo umbral de
  5 valoraciones que ya usa la columna Media. Los discos bajo el umbral quedan en una franja aparte,
  «Sin votos suficientes». Se calcula en vivo, a diferencia de la tier list personal, que es una foto fija.
- **«Tier lists de <artista>» en la pestaña Discografía:** un estante con las tier lists públicas de otras personas
  cuyos discos ubicados son todos de ese artista, con una vista previa de sus primeros niveles y un enlace a una
  página con todas (`/artist/[id]/tier-lists`, paginada).
- **«Arma la tuya» desde el artista:** con sesión, crea en un toque la tier list propia de esa discografía
  (prellenada desde tus notas, el botón que hoy solo está en la discografía propia). Sin sesión, invita a crear una
  cuenta con la intención de Lámina que ya existe.
- Fuera de alcance (fase 2): comparar tiers (tuya contra la comunidad o contra otra persona), tiers de la comunidad
  en géneros, décadas y premios, entradas de tier list en la actividad e Inicio.

## Goals / Non-Goals

**Goals:**
- Que la tier list aparezca en la página pública de artista, como vista de la comunidad y como contenido de la gente.
- Que crear la propia desde ahí cueste un toque.
- Reutilizar la escala, los colores, el umbral y las reglas de visibilidad que ya existen.

**Non-Goals:**
- Comparar tiers, tiers en otros catálogos, cambios en la actividad o en Inicio.
- Cambiar el modelo de la tier list personal (sigue siendo una foto) o escribir valoraciones desde un tier.
- Imagen compartible del tier de la comunidad.
- Columnas o tablas nuevas: todo se deriva de `rating`, `credit` y `user_list_item`.

## Capabilities

### New Capabilities
- `artist-community-tier`: vista «Tier» de la discografía del artista, que ubica cada disco en un nivel por la media
  de la comunidad, con umbral y franja de discos sin votos suficientes.
- `artist-tier-lists`: tier lists públicas de la gente sobre un artista (regla de pertenencia, visibilidad, estante
  en la discografía, página completa) y el «Arma la tuya» desde la página del artista.

### Modified Capabilities
- `artist-discography-view`: el requisito «Vistas grilla y tabla» pasa a incluir la vista «Tier» en el selector y
  en la elección recordada por sección.

## Impact

- **Código:** `src/services/catalog/artist-discography-view.ts` (nivel de la comunidad por disco),
  `src/components/artist/ArtistDiscography.tsx` (tercera vista), un servicio nuevo de tier lists por artista en
  `src/services/laminas/`, la ruta `src/app/[locale]/(catalog)/artist/[id]/tier-lists/` (fuera de las pestañas, como
  la página `lists/` hermana), componentes en `src/components/laminas/` y `TierFromDiscographyButton` reutilizado sin cambios de API.
- **Mensajes:** `messages/{es,en}/catalog.json` y `laminas.json`; regenerar `src/i18n/client-messages.json`.
- **Base de datos:** sin migración. Consultas nuevas sobre `user_list`, `user_list_item`, `credit` y `rating`.
- **API REST:** ninguna ruta nueva; la página es un Server Component. El botón de un toque usa la ruta existente.
- **Docs:** `docs/05-features/catalog-browsing.md` §2 (perfil de artista) y `docs/05-features/sharing.md` §4.3.
  `localStorage` ya guarda la vista por sección: la clave no cambia, solo admite un valor más, así que las páginas
  informativas no cambian.
