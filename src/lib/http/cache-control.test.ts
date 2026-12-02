import { describe, expect, it } from "vitest";
import { COVER_BLOCKED_CACHE_CONTROL, COVER_RESOLVED_CACHE_CONTROL, NO_STORE, coverCacheControl } from "./cache-control";

describe("coverCacheControl", () => {
  it("una carátula resuelta se guarda una hora y se revalida en segundo plano durante un día", () => {
    expect(coverCacheControl("/uploads/covers/x.webp", false)).toBe(COVER_RESOLVED_CACHE_CONTROL);
    expect(COVER_RESOLVED_CACHE_CONTROL).toBe("public, max-age=3600, stale-while-revalidate=86400");
  });

  it("una carátula retirada se guarda una hora", () => {
    expect(coverCacheControl(null, true)).toBe(COVER_BLOCKED_CACHE_CONTROL);
  });

  it("sin carátula y sin retiro no se guarda: puede ser un fallo pasajero que hay que reintentar", () => {
    expect(coverCacheControl(null, false)).toBe(NO_STORE);
  });
});
