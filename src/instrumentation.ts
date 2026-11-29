// Next ejecuta `register()` una vez al arrancar el servidor (no durante `next build`). Aquí se valida la configuración
// que no puede faltar en producción, para que un despliegue mal configurado no llegue a servir tráfico.

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  // Rate limiting por IP (docs/02-architecture/auth.md sección 4): en producción hay que decidir cuántos proxies de
  // confianza hay delante (AUTH_TRUSTED_PROXY, 0 si ninguno). Sin esa decisión lanza y el servidor no arranca.
  const { trustedProxyHops } = await import("@/services/auth/rate-limit");
  trustedProxyHops();
}
