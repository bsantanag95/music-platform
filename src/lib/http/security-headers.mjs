// Headers de seguridad de todas las respuestas (docs/06-operations/security.md). Es `.mjs` porque lo importa
// `next.config.mjs`, que no pasa por TypeScript; el test vive al lado.

/**
 * Content-Security-Policy. Los scripts admiten `'unsafe-inline'` porque Next inyecta scripts en línea para hidratar y
 * un CSP con nonce obligaría a que toda página se renderice por petición: queda como escalón siguiente. Aun así, lo
 * que sí corta este CSP es lo que más pesa: scripts de otros orígenes, `<object>`, `<base>` ajeno, formularios que
 * envían a otro sitio y que la app se cargue dentro de un iframe ajeno.
 *
 * @param {{ dev: boolean }} options
 */
export function contentSecurityPolicy({ dev }) {
  const directives = {
    "default-src": ["'self'"],
    // `next dev` evalúa código para el HMR y React Refresh.
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    // Carátulas y fotos: el optimizador sirve desde `'self'`, pero el storage propio y algunas fuentes se cargan sin
    // optimizar (`AppImage`). Las Láminas generan `data:` y `blob:`.
    "img-src": ["'self'", "data:", "blob:", "https:"],
    "font-src": ["'self'", "data:"],
    // El cliente solo habla con la API propia; el HMR de `next dev` usa un WebSocket.
    "connect-src": ["'self'", ...(dev ? ["ws:", "wss:"] : [])],
    // `blob:` para la vista previa del video que graba la hoja de compartir (ADR 0086).
    "media-src": ["'self'", "blob:"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
    "frame-src": ["'none'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
  };
  const policy = Object.entries(directives).map(([name, values]) => `${name} ${values.join(" ")}`);
  if (!dev) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

/**
 * Lista para `headers()` de `next.config.mjs`. HSTS solo en producción: en `localhost` sin TLS haría que el navegador
 * exija HTTPS para ese host durante dos años.
 *
 * @param {{ dev: boolean }} options
 * @returns {{ key: string, value: string }[]}
 */
export function securityHeaders({ dev }) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy({ dev }) },
    // Redundante con `frame-ancestors`, para navegadores que no lo entienden.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  ];
}
