import { safeErrorMessage } from "@/db/errors";

// Turno compartido entre instancias para una API externa (ADR 0067): antes de cada petición, la cola con ritmo
// (`@/lib/paced-queue`) reserva su turno en Postgres (`reserve_rate_slot`), así que todas las instancias juntas respetan
// el límite del servicio y no cada una por su cuenta. Si la base falla, se sigue con el ritmo local del proceso —correcto
// con una sola instancia— y se avisa: una API externa no deja de funcionar porque falte el turno compartido.

const WARN_EVERY_MS = 10 * 60_000;

/** Reserva de turno para `service`: devuelve cuántos ms esperar (0 si la base no responde). Nunca lanza. */
export function sharedSlotReserver(service: string, intervalMs: number): () => Promise<number> {
  let lastWarnAt = Number.NEGATIVE_INFINITY;
  return async () => {
    try {
      // Importación diferida: los clientes no cargan la base hasta la primera petición (y los tests sin base no la tocan).
      const { reserveRateSlot } = await import("@/db/shared-limits");
      return await reserveRateSlot(service, intervalMs);
    } catch (error) {
      const now = Date.now();
      if (now - lastWarnAt >= WARN_EVERY_MS) {
        lastWarnAt = now;
        console.warn(`[${service}] sin turno compartido, sigue el ritmo local del proceso: ${safeErrorMessage(error)}`);
      }
      return 0;
    }
  };
}
