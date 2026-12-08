# ADR 0075 — Turbopack en desarrollo y Tailwind limitado a `src/`

## Estado

Aceptado (2026-12-08, `fix/dev-server-speed`). Diagnóstico y medición en `docs/06-operations/dev-server.md`.

## Contexto

- Navegar entre páginas con `pnpm dev` era muy lento: cada recompilación del CSS tardaba unos 25 s y cada ruta nueva entre 5 y
  40 s.
- `globals.css` importaba Tailwind sin `source(...)`, así que buscaba clases en todo el repositorio: 5.236 archivos, la mayoría
  de `openspec/` y `docs/`. Esos archivos quedaban vigilados, y un cambio en un documento volvía a compilar el CSS.
- `next dev` usaba webpack, que compila cada ruta la primera vez que se visita y es varias veces más lento que Turbopack en
  este proyecto.

## Decisión

1. **`@import "tailwindcss" source("../");`**: Tailwind busca clases solo en `src/`. Las clases se escriben en archivos de
   `src/`; una clase que solo aparece en documentos, mockups o scripts no se genera.
2. **`pnpm dev` corre `next dev --turbopack`.** `pnpm run dev:webpack` queda como alternativa. El build de producción, el CI
   y los E2E siguen con webpack: lo que se despliega no cambia de bundler.
3. **`turbopack.root` fijo al directorio del proyecto** en `next.config.mjs`, para que un worktree de `.claude/worktrees/` no
   tome el repositorio principal como raíz.

## Consecuencias

- La compilación del CSS baja de 20–27 s a 0,6–1,8 s, y la primera visita a una ruta, de 5–41 s a 2,6–18 s.
- Desarrollo y producción usan bundlers distintos. Un problema que solo aparezca con webpack se ve en `pnpm run build`, en
  el CI o en los E2E, que siguen siendo la referencia; `pnpm run dev:webpack` sirve para reproducirlo en local.
- El CSS de producción pierde 36 reglas que solo venían de ejemplos en los documentos.
