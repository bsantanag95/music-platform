// Lo único de Vite que usan los tests: `import.meta.glob` (lo resuelve Vitest). Se declara aquí en vez de referenciar
// `vite/client`: `vite` no es una dependencia directa y, con pnpm, sus tipos solo se encuentran por casualidad (p. ej. en un
// `node_modules` de una carpeta superior), así que el typecheck pasaba en una máquina y fallaba en el CI.
interface ImportMeta {
  glob<Module>(pattern: string): Record<string, () => Promise<Module>>;
}
