## 1. Marco y cabecera

- [x] 1.1 `activity/page.tsx`: `main` con `max-w-[88rem] px-4 sm:px-8 xl:px-12`; rejilla `lg:grid-cols-[minmax(0,1fr)_300px]`; el feed conserva `max-w-3xl`
- [x] 1.2 Cabecera: miga de pan, h1 en la escala de página de Explorar y frase de entrada `feed.community.subtitle` reescrita (es/en, «en orden de llegada»)
- [x] 1.3 Sin sesión: «Crear cuenta» (`/auth/register`, botón ámbar) e «Iniciar sesión» (`/auth/login`, enlace) junto a la frase desde `sm` y debajo en el teléfono; textos `common.createAccount` / `common.login`; con sesión no se muestran
- [x] 1.4 Tests de la página: acciones solo sin sesión, con sus destinos; marco ancho; con sesión sin acciones

## 2. Jerarquía

- [x] 2.1 `CommunityActivitySection`: con `headingKey`, h2 `sr-only` y `aria-labelledby` en la sección
- [x] 2.2 Test: sin sesión no hay un encabezado visible «Recientes» y la sección conserva su nombre accesible

## 3. Chips en el teléfono

- [x] 3.1 Extraer `useOverflowFade` de `ActivityTabs` a `src/components/ui/use-overflow-fade.ts`; `ActivityTabs` lo importa sin cambiar su comportamiento
- [x] 3.2 `FeedKindChips`: prop opcional `fadeOverflow` (por defecto `false`) que aplica el desvanecido del borde derecho mientras la fila desborda
- [x] 3.3 `CommunityActivitySection`: franja `sticky top-[4.3125rem]` por debajo de `lg` (fondo `ink` translúcido, `backdrop-blur`, borde inferior, de borde a borde); estática desde `lg`; pasa `fadeOverflow`
- [x] 3.4 Tests: `fadeOverflow` aplica y quita la máscara según el desborde; sin la prop no hay máscara (`/me/feed`); `ActivityTabs` sigue pasando sus tests

## 4. Documentación y verificación

- [x] 4.1 `pnpm run i18n:client-messages`
- [x] 4.2 `docs/05-features/activity-feed.md`: marco, cabecera con invitación, título único y chips fijos; plan de las Fases 2 y 3
- [x] 4.3 `pnpm run verify` (typecheck, lint, tests del diff) y `pnpm run build`
- [x] 4.4 Verificación en el navegador a 1440, 1024 y 390 px, sin sesión y con sesión: invitación en la primera pantalla a 390, un solo título visible, chips fijos y con desvanecido por debajo de `lg`, sin desbordes; `/me/feed` sin cambios visibles (con sesión: cubierto por tests; el recorrido en el navegador fue sin sesión)
