## 1. Sección Comunidad

- [x] 1.1 Componente de servidor `ArtistCommunitySection`: encabezado «Comunidad», tier de la comunidad con los discos de Principal (o de la primera sección con discos) y el estante de tier lists con «Arma la tuya»; nada si el artista no tiene discos
- [x] 1.2 Montarlo en el layout del artista, entre las pestañas y el botón de reportar, dentro de `<Suspense>`
- [x] 1.3 Quitar el estante de la pestaña Discografía

## 2. Discografía sin vista Tier

- [x] 2.1 Quitar «tier» de las vistas, del selector y del render de `ArtistDiscography`; un «tier» recordado cae en la vista por defecto
- [x] 2.2 `ArtistDiscographyTier` sin atenuado del filtro; ajustar textos (sin «debajo de la discografía»)

## 3. Textos, tests y docs

- [x] 3.1 Mensajes es/en de la sección; `pnpm run i18n:client-messages`
- [x] 3.2 Tests: vista recordada «tier» cae en la por defecto; la discografía no ofrece Tier; la sección se arma con Principal y desaparece sin discos
- [x] 3.3 `docs/05-features/catalog-browsing.md`

## 4. Verificación

- [x] 4.1 `pnpm run verify`
- [x] 4.2 Recorrido en el navegador: Mötley Crüe y otro artista con «tier» recordado, en Discografía y en otra pestaña, a 375 px
