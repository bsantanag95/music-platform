import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

const mocks = vi.hoisted(() => ({ supportEmail: null as string | null }));
vi.mock("@/lib/site-links", () => ({
  get SUPPORT_EMAIL() {
    return mocks.supportEmail;
  },
}));

import { RouteError } from "./RouteError";

const SECRET_MESSAGE = "consulta fallida para persona@ejemplo.org";

function failure(digest?: string): Error & { digest?: string } {
  return Object.assign(new Error(SECRET_MESSAGE), digest ? { digest } : {});
}

function reportText(container: HTMLElement): string {
  return container.querySelector("pre")?.textContent ?? "";
}

beforeEach(() => {
  mocks.supportEmail = null;
  window.history.replaceState({}, "", "/es/auth/reset-password?token=secreto#paso");
});

afterEach(() => {
  vi.restoreAllMocks();
  window.history.replaceState({}, "", "/");
});

describe("RouteError", () => {
  it("explica el fallo sin el mensaje del error y permite reintentar", async () => {
    const reset = vi.fn();
    const user = userEvent.setup();
    const { container } = renderWithIntl(<RouteError error={failure("2841530921")} reset={reset} />);

    expect(screen.getByText("Algo salió mal")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("persona@ejemplo.org");
    await user.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("muestra el código de referencia y lo incluye en el aviso, sin el token de la dirección", () => {
    const { container } = renderWithIntl(<RouteError error={failure("2841530921")} reset={vi.fn()} />);

    expect(screen.getByText("2841530921")).toBeInTheDocument();
    const report = reportText(container);
    expect(report).toContain("Código de referencia: 2841530921\n");
    expect(report).toContain("Página: /es/auth/reset-password\n");
    expect(report).toMatch(/Fecha y hora \(UTC\): \d{4}-\d{2}-\d{2}T[\d:.]+Z\n/);
    expect(report).toContain(`Navegador: ${navigator.userAgent}`);
    expect(report).not.toContain("secreto");
  });

  it("sin identificador no muestra ni inventa un código", () => {
    const { container } = renderWithIntl(<RouteError error={failure()} reset={vi.fn()} />);

    expect(screen.queryByText(/Código de referencia/)).not.toBeInTheDocument();
    expect(reportText(container).startsWith("Página: ")).toBe(true);
  });

  it("sin casilla de soporte no ofrece correo ni muestra ninguna dirección", () => {
    const { container } = renderWithIntl(<RouteError error={failure("1")} reset={vi.fn()} />);

    expect(screen.queryByRole("link", { name: "Reportar el fallo" })).not.toBeInTheDocument();
    expect(container.innerHTML).not.toContain("mailto:");
    expect(container.textContent).not.toContain("@");
    expect(screen.getByRole("button", { name: "Copiar los datos del fallo" })).toBeInTheDocument();
  });

  it("con casilla abre un correo con el mismo aviso que se ve en pantalla", () => {
    mocks.supportEmail = "soporte@ejemplo.org";
    const { container } = renderWithIntl(<RouteError error={failure("2841530921")} reset={vi.fn()} />);

    const href = screen.getByRole("link", { name: "Reportar el fallo" }).getAttribute("href") ?? "";
    expect(href.startsWith("mailto:soporte@ejemplo.org?")).toBe(true);
    const params = new URLSearchParams(href.slice(href.indexOf("?") + 1));
    expect(params.get("subject")).toBe("Fallo en una página (2841530921)");
    expect(params.get("body")?.replace(/\r\n/g, "\n")).toBe(reportText(container));
    expect(screen.getByText("Si el botón no abre tu correo, escribe a soporte@ejemplo.org.")).toBeInTheDocument();
  });

  it("copia el aviso y lo confirma", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    const { container } = renderWithIntl(<RouteError error={failure("1")} reset={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "Copiar los datos del fallo" }));

    expect(writeText).toHaveBeenCalledWith(reportText(container));
    expect(screen.getByRole("status")).toHaveTextContent("Datos copiados.");
  });

  it("si el navegador no deja copiar, lo dice y despliega el texto", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("bloqueado"));
    const { container } = renderWithIntl(<RouteError error={failure("1")} reset={vi.fn()} />);
    expect(container.querySelector("details")).not.toHaveAttribute("open");

    await user.click(screen.getByRole("button", { name: "Copiar los datos del fallo" }));

    expect(screen.getByRole("status")).toHaveTextContent("No se pudo copiar.");
    expect(container.querySelector("details")).toHaveAttribute("open");
  });

  it("no envía nada por su cuenta", () => {
    mocks.supportEmail = "soporte@ejemplo.org";
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    renderWithIntl(<RouteError error={failure("1")} reset={vi.fn()} />);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("escribe el aviso en el idioma de la interfaz", () => {
    mocks.supportEmail = "soporte@ejemplo.org";
    const { container } = renderWithIntl(<RouteError error={failure()} reset={vi.fn()} />, "en");

    expect(reportText(container)).toContain("What were you doing?");
    const href = screen.getByRole("link", { name: "Report the problem" }).getAttribute("href") ?? "";
    expect(new URLSearchParams(href.slice(href.indexOf("?") + 1)).get("subject")).toBe("A page failed");
  });
});
