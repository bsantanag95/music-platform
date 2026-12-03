import argon2 from "argon2";

// OWASP recomienda al menos 19 MiB, dos iteraciones y un carril para Argon2id.
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(
  passwordHash: string | null,
  password: string,
): Promise<boolean> {
  if (!passwordHash) return false;
  try {
    return await argon2.verify(passwordHash, password);
  } catch {
    return false;
  }
}

// Hash de una contraseña al azar que nadie conoce, para gastar el mismo tiempo cuando no hay hash que verificar.
let dummyHash: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  dummyHash ??= hashPassword(`no-existe-${crypto.randomUUID()}`);
  return dummyHash;
}

/**
 * Como `verifyPassword`, pero tarda lo mismo exista o no el hash (docs/06-operations/security.md). En el login, una cuenta
 * inexistente o sin contraseña (solo Google) respondía sin correr Argon2, unas decenas de milisegundos antes: medir el
 * tiempo de respuesta decía qué emails tienen cuenta. Sin hash corre Argon2 contra un hash ficticio y devuelve `false`.
 */
export async function verifyPasswordUniformly(passwordHash: string | null, password: string): Promise<boolean> {
  if (passwordHash) return verifyPassword(passwordHash, password);
  await verifyPassword(await getDummyHash(), password);
  return false;
}
