import { describe, expect, it } from "vitest";
import { PASSWORD_MAX } from "./account-rules";
import { hashPassword, PasswordTooLongError, verifyPassword, verifyPasswordUniformly } from "./password";

describe("password auth", () => {
  it("hashea con Argon2id y verifica la contraseña correcta", async () => {
    const hash = await hashPassword("una-clave-segura");
    expect(hash).toMatch(/^\$argon2id\$/);
    await expect(verifyPassword(hash, "una-clave-segura")).resolves.toBe(true);
    await expect(verifyPassword(hash, "otra-clave")).resolves.toBe(false);
  });

  it("rechaza hashes ausentes o inválidos", async () => {
    await expect(verifyPassword(null, "clave")).resolves.toBe(false);
    await expect(verifyPassword("no-es-un-hash", "clave")).resolves.toBe(false);
  });

  it("no corre Argon2 sobre una contraseña de más de PASSWORD_MAX caracteres", async () => {
    const long = "a".repeat(PASSWORD_MAX + 1);
    await expect(hashPassword(long)).rejects.toBeInstanceOf(PasswordTooLongError);
    const hash = await hashPassword("a".repeat(PASSWORD_MAX));
    await expect(verifyPassword(hash, "a".repeat(PASSWORD_MAX))).resolves.toBe(true);
    await expect(verifyPassword(hash, long)).resolves.toBe(false);
  });
});

describe("verifyPasswordUniformly", () => {
  it("verifica igual que verifyPassword cuando hay hash", async () => {
    const hash = await hashPassword("una-clave-segura");
    await expect(verifyPasswordUniformly(hash, "una-clave-segura")).resolves.toBe(true);
    await expect(verifyPasswordUniformly(hash, "otra-clave")).resolves.toBe(false);
  });

  it("sin hash corre Argon2 igual (no responde antes) y devuelve false", async () => {
    const hash = await hashPassword("referencia");
    // Calienta el hash ficticio para medir solo la verificación.
    await verifyPasswordUniformly(null, "x");

    const time = async (fn: () => Promise<unknown>) => {
      const start = performance.now();
      await fn();
      return performance.now() - start;
    };
    const withoutHash = await time(() => verifyPasswordUniformly(null, "clave"));
    const withHash = await time(() => verifyPasswordUniformly(hash, "clave"));
    const plain = await time(() => verifyPassword(null, "clave"));

    await expect(verifyPasswordUniformly(null, "clave")).resolves.toBe(false);
    // Argon2 con 19 MiB tarda decenas de ms; sin el ficticio, la rama sin hash tarda casi cero.
    expect(withoutHash).toBeGreaterThan(withHash / 3);
    expect(withoutHash).toBeGreaterThan(plain * 10 + 5);
  });
});
