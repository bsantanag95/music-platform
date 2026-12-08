import type { Instrumentation } from "next";

// Next ejecuta `register()` una vez al arrancar el servidor (no durante `next build`): valida la configuración que no puede
// faltar en producción, para que un despliegue mal configurado no llegue a servir tráfico, e instala las métricas del
// proceso y el drenaje ante SIGTERM. Todo lo de Node está en `instrumentation-node.ts` (ver ahí por qué).

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerNode } = await import("./instrumentation-node");
    registerNode();
  }
}

/**
 * Captura de errores del servidor (ADR 0071): Next llama aquí con todo error que no se atrapó al renderizar una página,
 * un server component, una server action o un route handler. Los de la API ya los registra `withErrorHandling` y no
 * llegan. Deja una línea `error` con el `digest`, que es el código de referencia de la pantalla de error
 * (`docs/05-features/error-reporting.md`), y suma en `app_server_errors_total`. Si se adopta un servicio de seguimiento de
 * errores (Sentry, GlitchTip), su captura va aquí.
 */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { reportRequestError } = await import("./instrumentation-node");
    reportRequestError(error, request, context);
    return;
  }
  // El middleware corre en el runtime edge, sin el registro de Node: una línea JSON mínima, sin la consulta de la URL.
  // eslint-disable-next-line no-console -- el registro estructurado no existe en el runtime edge
  console.error(
    JSON.stringify({ time: new Date().toISOString(), level: "error", msg: "error en el middleware", path: request.path.split("?")[0] }),
  );
};
