## Why

El tier de la comunidad quedó escondido como tercera opción del selector Grilla / Tabla de la discografía, y además se
recordaba como vista elegida: quien lo dejaba en «Tier» y abría otro artista sin votos suficientes veía el mensaje de
votos insuficientes en lugar de la discografía. Lo social del artista (tier de la comunidad, tier lists de la gente y,
más adelante, torneos) merece una sección propia, visible desde todas las pestañas.

## What Changes

- Nueva sección «Comunidad» en la página del artista, bajo el contenido de las pestañas y antes de los comentarios,
  en todas las pestañas: el tier de la comunidad completo y el estante «Tier lists de <artista>» con «Arma la tuya».
- El tier de la comunidad usa los discos de Principal (o de la primera sección con discos) y se ve siempre, sin elegirlo.
- **BREAKING (vista)**: la discografía vuelve a tener solo Grilla y Tabla; un «tier» recordado en el navegador se trata
  como valor desconocido (vista por defecto). Se quita la interacción del tier con el filtro y el buscador de la
  discografía.
- El estante deja de estar dentro de la pestaña Discografía: pasa a la sección Comunidad.
- Sin la sección cuando el artista no tiene discos.

## Capabilities

### New Capabilities
- `artist-community-section`: la sección Comunidad del artista, su lugar y su contenido.

### Modified Capabilities
- `artist-community-tier`: deja de ser una vista de la discografía; se muestra en la sección Comunidad.
- `artist-discography-view`: vuelven a ser dos vistas (grilla y tabla).
- `artist-tier-lists`: el estante vive en la sección Comunidad, no bajo la discografía.

## Impact

- `src/app/[locale]/(catalog)/artist/[id]/(tabs)/layout.tsx` y `page.tsx`, `src/components/artist/ArtistDiscography.tsx`,
  `ArtistDiscographyTier.tsx`, componente nuevo `ArtistCommunitySection`, mensajes es/en, `client-messages.json`.
- Las pestañas Integrantes, Biografía, Premios y Conciertos pasan a cargar la discografía (con `cache`, sin consultas
  repetidas en la misma petición), dentro de un `<Suspense>` para no demorar la pestaña.
- Docs: `docs/05-features/catalog-browsing.md`.
