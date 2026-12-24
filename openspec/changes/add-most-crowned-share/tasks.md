## 1. Datos

- [x] 1.1 `crowned` en `SHARE_TARGET_KINDS`; migración `0127_share_crowned.sql` aplicada en scratch y real; `sql-model.md`

## 2. Objetivo

- [x] 2.1 `src/services/share/targets/crowned.ts` (D1–D3) y su caso en `loadShareTarget`; textos `share.image.crowned.*` es/en
- [x] 2.2 Tests del objetivo (ref válida, tipo sin datos, filas y metadatos)

## 3. Interfaz y docs

- [x] 3.1 `ShareAction` en el bloque y en la página completa (D4); `pnpm run i18n:client-messages`
- [x] 3.2 `docs/05-features/sharing.md` y `tournaments.md`

## 4. Verificación

- [x] 4.1 `pnpm run verify` con smoke `tournaments`, `npx vitest run src/test src/i18n scripts`, imagen en los 4 formatos en el navegador
