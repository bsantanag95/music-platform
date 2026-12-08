import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Los contadores viven en Postgres (`@/db/shared-limits`, migración 0105); su ventana deslizante la prueban contra la base
// `scripts/smoke-test-shared-limits.ts`. Aquí, un doble en memoria con la misma regla, para probar lo que decide este
// módulo: qué clave manda, cuándo se anota y cuándo se olvida.
const store = vi.hoisted(() => ({ attempts: new Map<string, number>(), calls: [] as string[] }));
vi.mock("@/db/shared-limits", () => ({
  consumeRateLimitKey: vi.fn(async (key: string, max: number) => {
    store.calls.push(key);
    const used = store.attempts.get(key) ?? 0;
    if (used >= max) return false;
    store.attempts.set(key, used + 1);
    return true;
  }),
  deleteRateLimitKeys: vi.fn(async (keys: string[]) => {
    for (const key of keys) store.attempts.delete(key);
  }),
  clearAllRateLimits: vi.fn(async () => store.attempts.clear()),
  pruneExpiredRateLimits: vi.fn(async () => {}),
}));

const {
  AuthProxyConfigError,
  consumeAuthAttempt,
  clearAuthAttempts,
  getAuthClientIp,
  ipAttemptKeys,
  isIpAddress,
  trustedProxyHops,
} = await import("./rate-limit");
const sharedLimits = await import("@/db/shared-limits");

beforeEach(() => {
  store.attempts.clear();
  store.calls.length = 0;
});

describe("rate limit de autenticación", () => {
  it("admite hasta el máximo por clave y rechaza el siguiente", async () => {
    for (let i = 0; i < 10; i++) expect(await consumeAuthAttempt(["login:identifier:ana"])).toBe(true);
    expect(await consumeAuthAttempt(["login:identifier:ana"])).toBe(false);
  });

  it("pasa el máximo y la ventana de cada llamada", async () => {
    await consumeAuthAttempt(["export:user:1"], { max: 1, windowMs: 60_000 });
    expect(sharedLimits.consumeRateLimitKey).toHaveBeenLastCalledWith("export:user:1", 1, 60_000);
    await consumeAuthAttempt(["login:ip:1"]);
    expect(sharedLimits.consumeRateLimitKey).toHaveBeenLastCalledWith("login:ip:1", 10, 15 * 60 * 1000);
  });

  it("no consume claves secundarias si la clave primaria ya está bloqueada", async () => {
    for (let i = 0; i < 10; i++) await consumeAuthAttempt(["primaria"]);
    store.calls.length = 0;
    expect(await consumeAuthAttempt(["primaria", "secundaria"])).toBe(false);
    expect(store.calls).toEqual(["primaria"]);
    for (let i = 0; i < 10; i++) expect(await consumeAuthAttempt(["secundaria"])).toBe(true);
  });

  it("con la primaria libre anota en todas y rechaza si alguna secundaria está agotada", async () => {
    for (let i = 0; i < 10; i++) await consumeAuthAttempt(["agotada"]);
    expect(await consumeAuthAttempt(["libre", "agotada"])).toBe(false);
    expect(store.attempts.get("libre")).toBe(1);
  });

  it("olvidar una clave reinicia su cuenta; sin claves vacía todo (solo smoke tests)", async () => {
    for (let i = 0; i < 10; i++) await consumeAuthAttempt(["a"]);
    await clearAuthAttempts(["a"]);
    expect(await consumeAuthAttempt(["a"])).toBe(true);
    await consumeAuthAttempt(["b"]);
    await clearAuthAttempts();
    expect(store.attempts.size).toBe(0);
  });

  it("borra las claves vencidas cada 100 intentos", async () => {
    vi.mocked(sharedLimits.pruneExpiredRateLimits).mockClear();
    for (let i = 0; i < 100; i++) await consumeAuthAttempt([`prune-${i}`]);
    expect(sharedLimits.pruneExpiredRateLimits).toHaveBeenCalled();
  });

  describe("IP del cliente", () => {
    afterEach(() => vi.unstubAllEnvs());
    const forwarded = (value: string) => new Headers({ "x-forwarded-for": value });

    it("sin proxy de confianza no confía en X-Forwarded-For: la IP es desconocida", () => {
      vi.stubEnv("AUTH_TRUSTED_PROXY", "0");
      expect(getAuthClientIp(forwarded("198.51.100.10"))).toBeNull();
      vi.stubEnv("AUTH_TRUSTED_PROXY", "");
      vi.stubEnv("NODE_ENV", "development");
      expect(getAuthClientIp(forwarded("198.51.100.10"))).toBeNull();
    });

    it("con un proxy toma la entrada que añadió el proxy (la de la derecha), no la que escribe el cliente", () => {
      vi.stubEnv("AUTH_TRUSTED_PROXY", "1");
      // El cliente manda «X-Forwarded-For: 1.2.3.4» para hacerse pasar por otro; el proxy añade su IP real.
      expect(getAuthClientIp(forwarded("1.2.3.4, 198.51.100.10"))).toBe("198.51.100.10");
      expect(getAuthClientIp(forwarded("198.51.100.10"))).toBe("198.51.100.10");
    });

    it("con dos proxies (CDN + balanceador) cuenta dos saltos desde la derecha", () => {
      vi.stubEnv("AUTH_TRUSTED_PROXY", "2");
      expect(getAuthClientIp(forwarded("1.2.3.4, 198.51.100.10, 10.0.0.1"))).toBe("198.51.100.10");
      // Menos entradas que proxies: la cadena no es la esperada y la IP queda desconocida.
      expect(getAuthClientIp(forwarded("10.0.0.1"))).toBeNull();
    });

    it("sin cabecera o con un valor que no es una IP, desconocida", () => {
      vi.stubEnv("AUTH_TRUSTED_PROXY", "1");
      expect(getAuthClientIp(new Headers())).toBeNull();
      expect(getAuthClientIp(forwarded("no-es-una-ip"))).toBeNull();
    });

    it("en producción exige decidir AUTH_TRUSTED_PROXY y rechaza valores inválidos", () => {
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("AUTH_TRUSTED_PROXY", "");
      expect(() => trustedProxyHops()).toThrow(AuthProxyConfigError);
      vi.stubEnv("AUTH_TRUSTED_PROXY", "0");
      expect(trustedProxyHops()).toBe(0);
      vi.stubEnv("AUTH_TRUSTED_PROXY", "true");
      expect(() => trustedProxyHops()).toThrow(AuthProxyConfigError);
    });

    it("reconoce IPv4 e IPv6 válidas y rechaza lo demás", () => {
      for (const ip of ["198.51.100.10", "0.0.0.0", "255.255.255.255", "2001:db8::1", "::1", "fe80::1:2:3:4", "::ffff:192.0.2.1", "2001:db8:0:0:0:0:0:1"]) {
        expect(isIpAddress(ip), ip).toBe(true);
      }
      for (const ip of ["256.1.1.1", "1.2.3", "01.2.3.4x", "unknown", "2001:db8:::1", "1::2::3", "2001:db8:0:0:0:0:0:0:1", "gggg::1", "198.51.100.10:443", ""]) {
        expect(isIpAddress(ip), ip).toBe(false);
      }
    });

    it("una IP desconocida no es una clave: no hay un contador compartido entre todos los clientes", async () => {
      expect(ipAttemptKeys("login", null)).toEqual([]);
      expect(ipAttemptKeys("login", "198.51.100.10")).toEqual(["login:ip:198.51.100.10"]);
      // Once personas distintas sin IP conocida, un intento cada una: nadie bloquea a nadie.
      for (let i = 0; i < 11; i++) {
        expect(await consumeAuthAttempt([...ipAttemptKeys("login", null), `login:identifier:unknown-ip-${i}`])).toBe(true);
      }
    });
  });
});
