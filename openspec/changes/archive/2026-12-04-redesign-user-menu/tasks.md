## 1. Comportamiento del cursor

- [x] 1.1 Margen de cierre `USER_MENU_CLOSE_DELAY_MS` (400 ms), fijado tras clic/rueda/pulsación/arrastre táctil dentro, clic sobre menú abierto por cursor lo fija, `overscroll-contain` (adelantado)
- [x] 1.2 Tests: margen, regreso dentro del margen, fijado por rueda, fijado por clic (adelantado)
- [x] 1.3 Intención de apertura `USER_MENU_OPEN_DELAY_MS` (120 ms), cancelada si el cursor sale antes; test con temporizadores falsos (ajustar el test de apertura por cursor)
- [x] 1.4 Quitar `aria-haspopup` del control; `aria-controls` apunta al `nav` de la lista

## 2. Datos del menú

- [x] 2.1 `user-menu-items.ts`: campo `icon` por ítem; eliminar el ítem `profile` y el grupo `identity`
- [x] 2.2 `UserMenuIcons.tsx`: `UserMenuIcon` con los 18 íconos del mockup (SVG de trazo, 16 px, `aria-hidden`)
- [x] 2.3 Función `isCurrentMenuHref(href, pathname)` con test (exacta y por prefijo de segmento)
- [x] 2.4 Tests de `user-menu-items`: sin «Perfil», todos los ítems con ícono, superficies sin cambios

## 3. Panel de dos columnas

- [x] 3.1 `UserMenuList` con `layout: "columns" | "stack"`; íconos y `aria-current` en ambas
- [x] 3.2 `UserMenu`: panel `w-[32.5rem]`, cabecera de identidad con «Ver perfil» (píldora) → `/users/{username}`, columnas con divisor, cuenta al pie de la derecha
- [x] 3.3 Panel móvil del Header con `layout="stack"` (íconos y página actual)
- [x] 3.4 Mensaje `common.viewProfile` en `es`/`en`; `pnpm run i18n:client-messages`
- [x] 3.5 Tests de `Header`: orden de columnas, sin ítem «Perfil», «Ver perfil» enlaza al perfil, `aria-current` en la ruta actual, herramientas de rol en la columna derecha, Tab en orden de lectura

## 4. Documentación y verificación

- [x] 4.1 `docs/05-features/phase-5-design.md`: menú de usuario en dos columnas, comportamiento del cursor y patrón de revelación
- [x] 4.2 `pnpm run typecheck && pnpm run lint && pnpm test && pnpm run build` y `pnpm run verify`
- [x] 4.3 Navegador con sesión de prueba local: 1366 × 768 y 1024 px sin desplazamiento ni desborde, rueda + salida del cursor, teclado, panel móvil a 390 px
