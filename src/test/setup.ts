import "@testing-library/jest-dom/vitest";

// jsdom no implementa IntersectionObserver (usado por los carruseles de
// Inicio y por las listas con carga incremental). Stub no-op
// global; los tests que necesitan disparar la intersección lo reemplazan
// puntualmente con su propio mock.
class NoopIntersectionObserver implements IntersectionObserver {
  readonly root: Element | Document | null = null;
  readonly rootMargin: string = "";
  readonly thresholds: ReadonlyArray<number> = [];
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

if (typeof globalThis.IntersectionObserver === "undefined") {
  globalThis.IntersectionObserver = NoopIntersectionObserver as unknown as typeof IntersectionObserver;
}

// jsdom no implementa `scrollIntoView` (usado por `ProsePanel` para corregir
// la posición del scroll al colapsar una cita larga). Stub no-op global,
// mismo criterio que IntersectionObserver arriba.
// Solo en entornos con DOM (jsdom); los tests con `@vitest-environment node`
// no tienen `Element` definido.
if (typeof Element !== "undefined" && typeof Element.prototype.scrollIntoView !== "function") {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
}

// `withClientMessages` envuelve páginas y layouts en `ClientMessages`, un
// componente de servidor asíncrono que jsdom no puede renderizar. Las pruebas
// llaman a la ruta directamente y ya proveen los textos con `renderWithIntl`, así
// que aquí la ruta queda sin envolver (openspec: trim-client-messages). Las
// pruebas del propio módulo usan `vi.importActual`.
vi.mock("@/i18n/client-messages", () => ({
  withClientMessages: <Route,>(_scope: string, route: Route): Route => route,
  ClientMessages: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/i18n/layout-client-messages", () => ({
  ClientMessages: ({ children }: { children: React.ReactNode }) => children,
}));

// Contratos de la API (docs/06-operations/contract-testing.md): cada respuesta de un route handler en una prueba se valida
// contra el esquema zod con que el cliente la parsea (`src/lib/api/contracts/manifest.json`), y cada error contra la forma
// `{ error, code }`. Una respuesta que el cliente rechazaría hace fallar la prueba que la produjo, con el motivo.
// Las pruebas del propio envoltorio y del verificador usan `vi.importActual`.
vi.mock("@/lib/with-error-handling", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/with-error-handling")>();
  const { contractProblems } = await import("@/lib/api/contracts/check");
  const load = (module: string) => import(/* @vite-ignore */ module) as Promise<Record<string, unknown>>;
  return {
    ...actual,
    withErrorHandling: <Args extends unknown[]>(handler: (...args: Args) => Promise<Response>) => {
      const wrapped = actual.withErrorHandling(handler);
      return async (...args: Args): Promise<Response> => {
        const response = await wrapped(...args);
        const request = args[0];
        if (!(request instanceof Request)) return response;
        const problems = await contractProblems(
          {
            method: request.method,
            pathname: new URL(request.url).pathname,
            status: response.status,
            contentType: response.headers.get("content-type"),
            bodyText: await response.clone().text(),
          },
          load,
        );
        if (problems.length > 0) throw new Error(`Contrato de la API incumplido:\n  ${problems.join("\n  ")}`);
        return response;
      };
    },
  };
});
