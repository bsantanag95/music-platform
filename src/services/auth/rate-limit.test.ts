import { afterEach, describe, expect, it, vi } from "vitest";
import {
  AuthProxyConfigError,
  consumeAuthAttempt,
  clearAuthAttempts,
  getAuthClientIp,
  ipAttemptKeys,
  isIpAddress,
  trustedProxyHops,
} from "./rate-limit";

describe("rate limit de autenticación", () => {
  it("limita por ventana y permite nuevos intentos después de ella", () => {
    const key = `test-${Date.now()}`;
    for (let i = 0; i < 10; i++) expect(consumeAuthAttempt([key], 1_000 + i)).toBe(true);
    expect(consumeAuthAttempt([key], 2_000)).toBe(false);
    expect(consumeAuthAttempt([key], 901_001)).toBe(true);
    clearAuthAttempts([key]);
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

    it("una IP desconocida no es una clave: no hay un contador compartido entre todos los clientes", () => {
      expect(ipAttemptKeys("login", null)).toEqual([]);
      expect(ipAttemptKeys("login", "198.51.100.10")).toEqual(["login:ip:198.51.100.10"]);
      // Once personas distintas sin IP conocida, un intento cada una: nadie bloquea a nadie.
      const now = Date.now();
      for (let i = 0; i < 11; i++) {
        expect(consumeAuthAttempt([...ipAttemptKeys("login", null), `login:identifier:unknown-ip-${i}-${now}`], now + i)).toBe(true);
      }
    });
  });

  it("limita la cardinalidad del mapa", () => {
    for (let i = 0; i < 10_001; i++) consumeAuthAttempt([`cardinality-${i}`], 10_000);
    expect(consumeAuthAttempt(["cardinality-0"], 10_000)).toBe(true);
  });

  it("no expulsa una clave activa cuando se alcanza la cardinalidad máxima", () => {
    const victim = `active-${Date.now()}`;
    const now = Date.now();
    consumeAuthAttempt([victim], now);
    for (let i = 0; i < 10_000; i++) consumeAuthAttempt([`active-churn-${i}`], now);

    expect(consumeAuthAttempt([victim], now + 1)).toBe(true);
    expect(consumeAuthAttempt([victim], now + 2)).toBe(true);
    clearAuthAttempts([victim]);
  });

  it("no almacena más de MAX_ATTEMPTS intentos por clave", () => {
    const key = `bounded-${Date.now()}`;
    const now = Date.now();
    for (let i = 0; i < 100; i++) expect(consumeAuthAttempt([key], now + i)).toBe(i < 10);
    expect(consumeAuthAttempt([key], now + 101)).toBe(false);
    clearAuthAttempts([key]);
  });

  it("no consume claves secundarias si la clave primaria ya está bloqueada", () => {
    clearAuthAttempts();
    const primary = `primary-blocked-${Date.now()}`;
    const secondary = `secondary-untouched-${Date.now()}`;
    const now = Date.now();

    for (let i = 0; i < 10; i++) consumeAuthAttempt([primary], now + i);
    expect(consumeAuthAttempt([primary, secondary], now + 10)).toBe(false);

    for (let i = 0; i < 10; i++) expect(consumeAuthAttempt([secondary], now + 11 + i)).toBe(true);
    clearAuthAttempts([primary, secondary]);
  });
});
