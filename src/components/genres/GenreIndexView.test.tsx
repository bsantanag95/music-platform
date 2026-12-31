import type { ReactNode } from "react";
import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { GENRE_INDEX_RESULTS_MAX, type IndexedGenre } from "@/services/genres/alphabet";
import { GenreIndexView } from "./GenreIndexView";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, prefetch, ...rest }: { href: string; children: ReactNode; prefetch?: boolean }) => (
    <a href={`/es${href}`} data-prefetch={String(prefetch)} {...rest}>
      {children}
    </a>
  ),
}));

const g = (name: string, over: Partial<IndexedGenre> = {}): IndexedGenre => ({ slug: name.replaceAll(" ", "-"), name, nameEs: null, families: ["rock"], hasMusic: true, ...over });
const genres = [g("krautrock"), g("progressive rock", { nameEs: "rock progresivo" }), g("samba", { families: ["brazilian"] }), g("zeuhl", { hasMusic: false }), g("2 tone", { families: ["reggae"] })];
const view = (query = "", family: Parameters<typeof GenreIndexView>[0]["family"] = null) => renderWithIntl(<GenreIndexView genres={genres} query={query} family={family} />);
const headings = () => screen.queryAllByRole("heading", { level: 2 }).map((h) => h.textContent);

describe("GenreIndexView", () => {
  it("lista por letra los que tienen música, sin precarga, y dice cuántos son", () => {
    view();
    expect(headings()).toEqual(["K", "R", "S", "#"]);
    expect(screen.getByText(/^4 géneros con música en el catálogo\. El buscador encuentra también/)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Krautrock" });
    expect(link).toHaveAttribute("href", "/es/genre/krautrock");
    expect(link).toHaveAttribute("data-prefetch", "false");
    expect(screen.queryByText("Zeuhl")).toBeNull();
    // Con nombre propio: la cabecera del sitio ya tiene otra búsqueda.
    expect(screen.getByRole("search", { name: "Buscar un género" })).toBeInTheDocument();
  });

  it("el índice enlaza a cada grupo; una letra vacía se ve y no es un enlace", () => {
    const { container } = view();
    const index = within(screen.getByRole("navigation", { name: "Índice de letras" }));
    expect(index.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["#letra-k", "#letra-r", "#letra-s", "#letra-otros"]);
    for (const a of index.getAllByRole("link")) expect(container.querySelector(a.getAttribute("href")!)).not.toBeNull();
    expect(index.getByText("Q").closest("a")).toBeNull();
  });

  it("la búsqueda quita las letras, muestra el nombre del otro idioma y marca los que no tienen música", () => {
    view("progressive");
    expect(headings()).toEqual([]);
    expect(screen.getByRole("link", { name: "Rock progresivo progressive rock" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox")).toHaveValue("progressive");
    expect(screen.getByRole("link", { name: "Ver todos los géneros" })).toHaveAttribute("href", "/es/genres");
  });

  it("una búsqueda muy amplia se corta, dice el total y cómo afinarla; la que cabe justa no avisa", () => {
    const many = (count: number) => Array.from({ length: count }, (_, i) => g(`wave ${i}`));
    const draw = (count: number, family: Parameters<typeof view>[1] = null) => renderWithIntl(<GenreIndexView genres={many(count)} query="wave" family={family} />);
    const items = () => within(screen.getByRole("list", { name: "Géneros encontrados" })).getAllByRole("listitem");

    const exact = draw(GENRE_INDEX_RESULTS_MAX);
    expect(items()).toHaveLength(GENRE_INDEX_RESULTS_MAX);
    expect(screen.queryByText(/Se muestran/)).toBeNull();
    exact.unmount();

    const over = draw(GENRE_INDEX_RESULTS_MAX + 1);
    expect(items()).toHaveLength(GENRE_INDEX_RESULTS_MAX);
    expect(screen.getByText("201 géneros para «wave». Se muestran los 200 primeros: escribe más letras o elige una familia.")).toBeInTheDocument();
    over.unmount();

    draw(GENRE_INDEX_RESULTS_MAX + 1, "rock");
    expect(screen.getByText("201 géneros de Rock para «wave». Se muestran los 200 primeros: escribe más letras.")).toBeInTheDocument();
  });

  it("un género sin música se encuentra y lo dice", () => {
    view("zeuhl");
    expect(screen.getByRole("link", { name: "Zeuhl Aún sin música en el catálogo" })).toHaveAttribute("href", "/es/genre/zeuhl");
  });

  it("filtra por familia, ofrece solo las que tienen música y con una sola letra no muestra el índice", () => {
    view("", "brazilian");
    expect(screen.getByText(/^1 género de Brasileña con música/)).toBeInTheDocument();
    expect(headings()).toEqual(["S"]);
    expect(screen.queryByRole("navigation", { name: "Índice de letras" })).toBeNull();
    const select = screen.getByRole("combobox", { name: "Familia" });
    expect(select).toHaveValue("brazilian");
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["Todas", "Rock", "Reggae, ska y dub", "Brasileña"]);
  });

  it("combina los dos, y sin resultados lo dice", () => {
    view("rock", "brazilian");
    expect(screen.getByText("No hay géneros con ese nombre.")).toBeInTheDocument();
    expect(screen.getByText("0 géneros de Brasileña para «rock».")).toBeInTheDocument();
  });

  it("una familia de la dirección sin música se ve elegida", () => {
    view("", "pacific");
    expect(screen.getByRole("combobox")).toHaveValue("pacific");
    expect(screen.getByText("Todavía no hay géneros con música en el catálogo.")).toBeInTheDocument();
  });
});
