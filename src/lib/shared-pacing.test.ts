import { describe, expect, it, vi } from "vitest";

const reserveRateSlot = vi.fn();
vi.mock("@/db/shared-limits", () => ({ reserveRateSlot }));

const { sharedSlotReserver } = await import("./shared-pacing");

describe("sharedSlotReserver", () => {
  it("devuelve la espera que reserva la base para el servicio", async () => {
    reserveRateSlot.mockResolvedValueOnce(850);
    await expect(sharedSlotReserver("musicbrainz", 1100)()).resolves.toBe(850);
    expect(reserveRateSlot).toHaveBeenCalledWith("musicbrainz", 1100);
  });

  it("si la base falla sigue con el ritmo local (0) y avisa una sola vez por rato", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    reserveRateSlot.mockRejectedValue(new Error("sin conexión"));
    const reserve = sharedSlotReserver("wikimedia", 250);
    await expect(reserve()).resolves.toBe(0);
    await expect(reserve()).resolves.toBe(0);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("[wikimedia] sin turno compartido");
    warn.mockRestore();
  });
});
