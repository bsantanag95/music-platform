## 1. Editores propios

- [x] 1.1 `/brackets/new`, `/tier-lists/new` y `/tops/new` (página, título, descripción, migas, `?from=`), cada uno con `withClientMessages`.
- [x] 1.2 `/me/cards` como despachador: `?nueva=` y `?desde=` redirigen; sin ninguno, a Mis juegos.
- [x] 1.3 Enlaces: Mis juegos, menú Crear de Torneos, pestaña de tier lists, `laminaBuildHref` y `isCurrentMenuHref`.

## 2. Enfrentamientos

- [x] 2.1 `DuelStarter` (tipo + buscador) y `/duels/new` sin `a`; «Enfrentamiento» del menú Crear apunta a `/duels/new` y pide sesión.

## 3. Textos, pruebas y documentos

- [x] 3.1 Mensajes es/en, `pnpm run i18n:client-messages` y `pnpm run api:contracts` si hace falta.
- [x] 3.2 Pruebas de las páginas y de los accesos; E2E `brackets` y `play`.
- [x] 3.3 `docs/05-features/{feature-map,sharing,tournaments}.md`, Ayuda si nombra las direcciones.
- [x] 3.4 `pnpm run verify`, recorrido en el navegador (390 y 1280 px) y E2E.
