import { describe, expect, it } from "vitest";
import {
  errorReportMailto,
  formatErrorReport,
  parseSupportEmail,
  reportPath,
  USER_AGENT_MAX_LENGTH,
  type ErrorReportLabels,
} from "./error-report";

const labels: ErrorReportLabels = {
  code: "Código de referencia",
  page: "Página",
  date: "Fecha y hora (UTC)",
  browser: "Navegador",
  activity: "¿Qué estabas haciendo?",
};

const data = {
  code: "2841530921",
  pathname: "/es/album/abc",
  date: new Date("2026-12-05T14:03:09.512Z"),
  userAgent: "Mozilla/5.0 (prueba)",
};

describe("reportPath", () => {
  it("corta la consulta y el fragmento, donde viajan los tokens", () => {
    expect(reportPath("/es/auth/reset-password?token=secreto")).toBe("/es/auth/reset-password");
    expect(reportPath("/es/search#resultados")).toBe("/es/search");
    expect(reportPath("/es/search#x?token=secreto")).toBe("/es/search");
  });

  it("nunca queda vacía", () => {
    expect(reportPath("")).toBe("/");
    expect(reportPath("?q=algo")).toBe("/");
  });
});

describe("formatErrorReport", () => {
  it("lleva código, página, fecha en UTC, navegador y sitio para contar qué se hacía", () => {
    expect(formatErrorReport(data, labels)).toBe(
      [
        "Código de referencia: 2841530921",
        "Página: /es/album/abc",
        "Fecha y hora (UTC): 2026-12-05T14:03:09.512Z",
        "Navegador: Mozilla/5.0 (prueba)",
        "",
        "¿Qué estabas haciendo?",
        "",
      ].join("\n"),
    );
  });

  it("sin código no deja la línea", () => {
    const report = formatErrorReport({ ...data, code: null }, labels);
    expect(report).not.toContain("Código de referencia");
    expect(report.startsWith("Página: /es/album/abc\n")).toBe(true);
  });

  it("no arrastra la consulta de la dirección", () => {
    const report = formatErrorReport({ ...data, pathname: "/es/auth/verify-email?token=secreto" }, labels);
    expect(report).not.toContain("secreto");
  });

  it("recorta una identificación de navegador desmedida", () => {
    const report = formatErrorReport({ ...data, userAgent: "x".repeat(USER_AGENT_MAX_LENGTH + 50) }, labels);
    expect(report).toContain(`Navegador: ${"x".repeat(USER_AGENT_MAX_LENGTH)}\n`);
  });
});

describe("errorReportMailto", () => {
  it("codifica asunto y cuerpo con saltos CRLF", () => {
    const href = errorReportMailto("soporte@ejemplo.org", "Fallo (a&b)", "Página: /es/x\n¿Qué?\n");
    expect(href.startsWith("mailto:soporte@ejemplo.org?subject=")).toBe(true);
    const params = new URLSearchParams(href.slice(href.indexOf("?") + 1));
    expect(params.get("subject")).toBe("Fallo (a&b)");
    expect(params.get("body")).toBe("Página: /es/x\r\n¿Qué?\r\n");
    expect(href).not.toContain(" ");
  });
});

describe("parseSupportEmail", () => {
  it("acepta una dirección y recorta los espacios", () => {
    expect(parseSupportEmail("  soporte@ejemplo.org ")).toBe("soporte@ejemplo.org");
  });

  it.each([undefined, "", "   ", "soporte", "soporte@", "@ejemplo.org", "a@b", "a@ejemplo.org?bcc=otro@x.org", "a@x.org, b@x.org", "mailto:a@x.org"])(
    "trata %j como sin casilla",
    (raw) => {
      expect(parseSupportEmail(raw)).toBeNull();
    },
  );
});
