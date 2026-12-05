import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { inspect } from "node:util";
import { installQueryErrorRedaction, isUniqueViolation, pgConstraintName, pgErrorCode, safeErrorMessage } from "./errors";

function postgresError(code: string, constraint?: string) {
  return Object.assign(new Error("duplicate key value violates unique constraint"), { code, constraint_name: constraint });
}

describe("pgErrorCode", () => {
  it("lee el código del error de postgres-js sin envolver", () => {
    expect(pgErrorCode(postgresError("23505"))).toBe("23505");
  });

  it("lee el código dentro del DrizzleQueryError que envuelve la consulta (drizzle-orm ≥ 0.44)", () => {
    const wrapped = new DrizzleQueryError("insert into app_user …", [], postgresError("23514", "chk_app_user_self_roles"));
    expect((wrapped as { code?: unknown }).code).toBeUndefined();
    expect(pgErrorCode(wrapped)).toBe("23514");
    expect(pgConstraintName(wrapped)).toBe("chk_app_user_self_roles");
  });

  it("ignora códigos que no son SQLSTATE y errores sin código", () => {
    expect(pgErrorCode(Object.assign(new Error("x"), { code: "ECONNRESET" }))).toBeUndefined();
    expect(pgErrorCode(new Error("x"))).toBeUndefined();
    expect(pgErrorCode(null)).toBeUndefined();
    expect(pgErrorCode("23505")).toBeUndefined();
  });
});

describe("isUniqueViolation", () => {
  it("reconoce la violación envuelta y descarta otros códigos", () => {
    expect(isUniqueViolation(new DrizzleQueryError("q", [], postgresError("23505")))).toBe(true);
    expect(isUniqueViolation(new DrizzleQueryError("q", [], postgresError("23503")))).toBe(false);
  });
});

describe("errores de consulta sin parámetros", () => {
  const secret = "persona@example.com";
  const wrapped = () =>
    new DrizzleQueryError("update app_user set email = $1 where id = $2", [secret, "$argon2id$hash"], postgresError("23505"));

  it("safeErrorMessage devuelve el mensaje de Postgres, no la consulta con sus parámetros", () => {
    const error = wrapped();
    expect(error.message).toContain(secret);
    expect(safeErrorMessage(error)).toBe("duplicate key value violates unique constraint");
    expect(safeErrorMessage(new Error("otro"))).toBe("otro");
    expect(safeErrorMessage("texto")).toBe("texto");
  });

  it("console.error de un DrizzleQueryError no imprime los parámetros pero sí la consulta y la causa", () => {
    installQueryErrorRedaction();
    const printed = inspect(wrapped());
    expect(printed).not.toContain(secret);
    expect(printed).not.toContain("argon2id");
    expect(printed).toContain("update app_user set email");
    expect(printed).toContain("23505");
    expect(printed).toMatch(/\n\s+at /);
  });

  it("conserva el digest que Next pone al error, para relacionarlo con el código de la pantalla de error", () => {
    installQueryErrorRedaction();
    const printed = inspect(Object.assign(wrapped(), { digest: "2841530921" }));
    expect(printed).toContain("digest: '2841530921'");
    expect(printed).not.toContain(secret);
    expect(inspect(wrapped())).not.toContain("digest");
  });
});
