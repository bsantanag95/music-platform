## 1. Datos y API

- [x] 1.1 Migración `0124_lamina_show_titles.sql` + `schema.ts` + `sql-model.md`
- [x] 1.2 `showTitles` en `TierListDetailSchema` y `UpdateTierListRequestSchema`; servicio `tiers.ts` (leer y guardar); `contracts.md`

## 2. Imagen

- [x] 2.1 `targets/tier.ts` pasa `showTitles`; `TierFrame` dibuja la franja con fichas de 56 px o más y carátula
- [x] 2.2 Test del marco: con y sin títulos, ficha chica sin franja

## 3. Interfaz

- [x] 3.1 Casilla «Títulos en la imagen» en el editor de tier list, con su explicación
- [x] 3.2 Etiqueta al pasar el cursor en la vista pública, el editor y el tier de la comunidad; sin `title`
- [x] 3.3 Mensajes es/en; `pnpm run i18n:client-messages`; tests

## 4. Docs y verificación

- [x] 4.1 `docs/05-features/sharing.md`
- [x] 4.2 Migración en la BD de scratch; `pnpm run verify`; `npx vitest run src/test src/i18n`
- [x] 4.3 Recorrido en el navegador: encender títulos, ver la imagen, pasar el cursor
  - Hover probado en la página pública y en el tier de la comunidad; la imagen real, renderizada con títulos encendidos por script (sin tocar la base). La casilla del editor no se probó en el navegador (sin sesión en el panel): la cubre su test.
