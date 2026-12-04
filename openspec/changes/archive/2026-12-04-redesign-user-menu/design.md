## Context

`UserMenu` (escritorio) y el panel móvil del Header comparten `UserMenuList`, alimentada por `user-menu-items.ts`, que también usa la
pantalla Red de ajustes. El menú se abre al posar el cursor. Mockup elegido: `mockups/user-menu-2026-12/b-columnas.html`.

## Decisions

### D1. Dos columnas solo en escritorio, a partir de los grupos existentes

`UserMenuList` recibe `layout: "columns" | "stack"`. En `columns` agrupa `music` en la columna izquierda y `social` + `tools` + `account` +
cierre de sesión en la derecha (la cuenta empujada al pie con `mt-auto`). El panel móvil usa `stack`, igual que hoy. No se duplican los datos:
la partición sale de `USER_MENU_GROUP_ORDER`. Ancho del panel `w-[32.5rem]`; se conserva `max-h-[calc(100vh-5rem)]` con desplazamiento
como red de seguridad para ventanas muy bajas.

*Alternativa descartada:* lista de una columna con cabecera y pie fijos (A); sigue desplazándose en 768 px.

### D2. Ícono como dato del ítem, componente aparte

`UserMenuItemDef` gana `icon: UserMenuIconName`; `UserMenuIcons.tsx` exporta un `UserMenuIcon` con SVG de trazo 1.8 a 16 px,
`aria-hidden`, color `paper-muted` que pasa a `amber` en hover y en la página actual. Sin dependencias nuevas (el proyecto no usa librería de
íconos; cada área tiene los suyos). La pantalla Red ignora el ícono.

### D3. «Perfil» sale de la lista; la cabecera es el enlace

Se borra el ítem `profile` (solo vivía en la superficie `header`) y el grupo `identity`. La cabecera del panel muestra avatar, nombre,
`@usuario` y un botón píldora «Ver perfil» → `/users/{username}`; el bloque entero no es enlace para no crear un objetivo gigante ni un
nombre accesible largo. El panel móvil ya enlaza el perfil desde su cabecera.

### D4. Página actual

`isCurrent(href, pathname)`: igualdad exacta, o prefijo de segmento para rutas con hijos (`/me/progress/...`, `/me/settings/...`). Para
Seguidores/Seguidos se compara la ruta completa. Se marca con `aria-current="page"`, fondo `amber/10` y barra de 2 px a la izquierda.

### D5. Cursor: intención, margen y fijado

- Apertura por cursor tras `USER_MENU_OPEN_DELAY_MS = 120`; si el cursor sale antes, se cancela.
- Cierre por salida tras `USER_MENU_CLOSE_DELAY_MS = 400`, cancelable al volver.
- Fijado (`pinnedRef`) con clic en el control, `wheel`, `touchmove` o `pointerdown` dentro del panel; fijado solo cierra con clic fuera,
  `Escape`, el control o al navegar. Clic sobre el menú abierto por cursor → fija, no cierra.
- `overscroll-contain` en el contenedor desplazable.

### D6. Patrón de revelación

Se quita `aria-haspopup` del control; quedan `aria-expanded` y `aria-controls` apuntando al `nav` de la lista. Sin navegación con flechas:
Tab recorre los enlaces en orden de lectura (columna izquierda y luego derecha).

## Risks / Trade-offs

- **Panel más ancho (520 px)**: en `lg` (1024 px) el control queda a la derecha y el panel se ancla a la derecha; cabe con margen. Verificar a
  1024 px.
- **Herramientas de rol alargan la columna derecha**: con ambos permisos la columna derecha suma 2 ítems + rótulo; sigue por debajo de la
  izquierda (9 ítems).
- **Retardo de apertura** puede sentirse lento: 120 ms está por debajo del umbral perceptible habitual; el clic abre al instante.
