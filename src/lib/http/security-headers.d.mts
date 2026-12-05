// Tipos de `security-headers.mjs` (el proyecto tiene `allowJs: false`).
export function contentSecurityPolicy(options: { dev: boolean }): string;
export function securityHeaders(options: { dev: boolean }): { key: string; value: string }[];
