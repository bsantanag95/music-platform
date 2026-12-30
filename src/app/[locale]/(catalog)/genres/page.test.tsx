import { screen, within } from "@testing-library/react";
import type { ReactElement, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

const mocks = vi.hoisted(() => ({ listGenreIndex: vi.fn(), isExploreEnabled: vi.fn() }));
vi.mock("@/services/genres/genre-index", () => ({ listGenreIndex: mocks.listGenreIndex }));
vi.mock("@/lib/config/discovery", () => ({ isExploreEnabled: mocks.isExploreEnabled }));
vi.mock("next-intl/server", () => ({ getTranslations: async (namespace: string) => (key: string) => `${namespace}.${key}` }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a> }));

const { default: GenresPage } = await import("./page");
const genre = (name: string, family: string) => ({ slug: name, name, nameEs: null, families: [family], hasMusic: true });
const open = async (search: Record<string, string | string[]> = {}) =>
  renderWithIntl((await GenresPage({ params: Promise.resolve({ locale: "es" }), searchParams: Promise.resolve(search) })) as ReactElement);
const crumbs = () => within(screen.getByRole("navigation", { name: "breadcrumb" })).getAllByRole("listitem");

describe("/genres", () => {
  beforeEach(() => {
    mocks.isExploreEnabled.mockReturnValue(true);
    mocks.listGenreIndex.mockResolvedValue([genre("doom", "metal"), genre("grunge", "rock")]);
  });

  it("lista todos, con las migas por Explorar", async () => {
    await open();
    expect(screen.getByRole("link", { name: "Doom" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Grunge" })).toBeInTheDocument();
    expect(crumbs()).toHaveLength(3);
  });

  it("lee la búsqueda y la familia de la dirección; una desconocida se ignora", async () => {
    await open({ q: "o", familia: "metal" });
    expect(screen.getByRole("link", { name: "Doom" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Grunge" })).toBeNull();
  });

  it("una familia desconocida muestra la lista completa", async () => {
    await open({ familia: ["inventada"] });
    expect(screen.getByRole("link", { name: "Grunge" })).toBeInTheDocument();
  });

  it("con Explorar apagado las migas omiten ese tramo", async () => {
    mocks.isExploreEnabled.mockReturnValue(false);
    await open();
    expect(crumbs()).toHaveLength(2);
  });

  it("si la lectura falla, el error llega a la página de error en vez de mostrar una lista vacía", async () => {
    mocks.listGenreIndex.mockRejectedValue(new Error("caída"));
    await expect(open()).rejects.toThrow("caída");
  });
});
