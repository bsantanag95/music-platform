## Why

La auditoría del menú de usuario del Header (2026-12-04, mockups en `mockups/user-menu-2026-12/`) encontró que es una columna de 240 px
con 17 enlaces en monoespaciada de 12 px, sin íconos ni marca de la página actual, de ~690 px de alto: en un portátil de 768 px hay que
desplazarlo, y al desplazarlo el cursor se salía unos píxeles y el menú se cerraba en el acto. Además repite el perfil (la cabecera con el
nombre no es enlace y debajo va un ítem «Perfil»), se abre al pasar de largo hacia la campana y su control anuncia un menú de comandos
(`aria-haspopup`) cuando despliega navegación. Se eligió la dirección **«B · Dos columnas»**.

## What Changes

- **Panel de dos columnas en escritorio** (~520 × 400 px): cabecera de identidad con «Ver perfil»; «Tu música» a la izquierda; «Social»,
  herramientas de rol, Ajustes y Cerrar sesión a la derecha. Cabe sin desplazarse en 1366 × 768.
- **Íconos** decorativos por acceso y **página actual** marcada (`aria-current="page"`), también en el panel móvil, que sigue en una columna.
- **Se elimina el ítem «Perfil»**: el acceso al perfil pasa a la cabecera de identidad.
- **Comportamiento del cursor**: intención de apertura (~120 ms), margen de cierre (~400 ms) y menú **fijado** tras clic, rueda o pulsación
  dentro (la corrección del margen y el fijado ya se adelantó en este worktree y se incorpora a este cambio).
- **Accesibilidad**: patrón de revelación (`aria-expanded` + `aria-controls`, sin `aria-haspopup`).
- **Spec al día**: Conciertos y Láminas figuran en el grupo «Tu música».

### Goals

- Que todo el menú se vea de un vistazo, sin desplazamiento, en cualquier escritorio.
- Que un desvío corto del cursor no haga perder el menú.

### Non-Goals

- Cambiar los destinos, su orden o los títulos de grupo (`user-menu-items.ts` sigue siendo la fuente única).
- Cifras del perfil en el menú (variante C): requerirían una consulta extra.
- Rediseñar el panel móvil más allá de íconos y página actual.

## Capabilities

### New Capabilities

_(ninguna)_

### Modified Capabilities

- `cross-view-navigation`: el menú de usuario en escritorio pasa a dos columnas con cabecera de identidad, íconos y página actual; cambia el
  comportamiento del cursor (intención de apertura, margen de cierre, fijado) y el patrón ARIA del control.

## Impact

`src/components/layout/{UserMenu,Header}.tsx`, `src/components/layout/user-menu-items.ts` (ícono por ítem, sin «Perfil»), un archivo nuevo
de íconos `src/components/layout/UserMenuIcons.tsx`, tests de `Header` y `user-menu-items`, `messages/{es,en}/common.json` («Ver perfil»),
`src/i18n/client-messages.json`, `docs/05-features/phase-5-design.md` (sección del Header). Sin cambios de datos, API ni páginas legales.
