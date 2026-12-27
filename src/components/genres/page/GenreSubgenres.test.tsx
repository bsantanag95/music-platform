import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { Descendant, TreeNode } from "@/services/genres/tree";

vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => (
    <a href={`/es${href}`} {...rest}>
      {children}
    </a>
  ),
}));

const { GenreNearby, GenreSubgenres } = await import("./GenreSubgenres");
const { GenreSubgenresView } = await import("./GenreSubgenresView");

const ref = (slug: string, nameEs: string | null = null) => ({ id: slug, slug, name: slug.replace(/-/g, " "), nameEs });
const node = (slug: string, albumCount = 1, children: TreeNode[] = [], artistCount = 0): TreeNode => ({ ...ref(slug), albumCount, artistCount, children });
const descendant = (slug: string, albumCount: number, nameEs: string | null = null, parents = [ref("rock")]): Descendant => ({ ...ref(slug, nameEs), albumCount, artistCount: 0, parents });
const many = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => node(`${prefix}-${i}`));
const portrait = { id: "x", name: "Radiohead", photoUrl: "/x.webp", focus: null, imageCredit: { author: "A", license: "CC0", sourceUrl: "https://e.org", licenseUrl: null } };
const TAB = "/genre/rock?tab=subgenres";

const section = (props: Partial<Parameters<typeof GenreSubgenres>[0]> = {}) =>
  renderWithIntl(<GenreSubgenres subgenres={[]} total={0} mixes={[]} influenced={[]} artists={new Map()} portraits={[]} tabHref={TAB} {...props} />);

describe("GenreSubgenres (Resumen)", () => {
  it("4 con foto y el resto en la lista, todos sin desplegar nada", () => {
    const { container } = section({ subgenres: many("sub", 25), total: 55, portraits: [portrait, portrait, portrait, portrait] });
    expect(within(screen.getByRole("list", { name: "Subgéneros" })).getAllByRole("listitem")).toHaveLength(4);
    expect(within(screen.getByRole("list", { name: "Más subgéneros" })).getAllByRole("listitem")).toHaveLength(21);
    expect(container.querySelector("details")).toBeNull();
    expect(screen.getByRole("link", { name: /Ver los 55/ })).toHaveAttribute("href", `/es${TAB}`);
  });

  it("enlaza 4 de los subgéneros propios y dice cuántos más hay", () => {
    section({ subgenres: [node("alternative", 9, many("hijo", 10))], total: 11 });
    const own = within(screen.getByRole("list", { name: "Subgéneros de alternative" }));
    expect(own.getAllByRole("listitem")).toHaveLength(5);
    expect(own.getByRole("link", { name: /^y 6 más/ })).toHaveAttribute("href", `/es${TAB}`);
  });

  it("nombra a los artistas fuera del enlace y muestra una tarjeta sin foto con su nombre", () => {
    section({ subgenres: [node("indie-rock")], total: 1, artists: new Map([["indie-rock", [{ id: "a", name: "Pavement", portrait: null }, { id: "b", name: "Low", portrait: null }]]]), portraits: [null] });
    expect(screen.getByRole("link", { name: "indie rock" })).toHaveAttribute("href", "/es/genre/indie-rock");
    expect(screen.getByText("Pavement, Low")).toBeInTheDocument();
  });

  it("mezclas e «Influyó en» van con los subgéneros", () => {
    section({ subgenres: [node("a")], total: 1, mixes: [node("rap-rock")], influenced: [node("metal")] });
    expect(within(screen.getByRole("list", { name: "Mezclado con otros sonidos" })).getByRole("link", { name: "rap rock" })).toBeInTheDocument();
    expect(within(screen.getByRole("list", { name: "Influyó en" })).getByRole("link", { name: "metal" })).toBeInTheDocument();
  });

  it("sin subgéneros no se muestra; los relacionados van en «Géneros cercanos»", () => {
    expect(section().container).toBeEmptyDOMElement();
    renderWithIntl(<GenreNearby comesFrom={[ref("pop")]} mixes={[]} influenced={[node("q-pop")]} />);
    expect(screen.getByRole("heading", { level: 2, name: "Géneros cercanos" })).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Viene de", "Influyó en"]);
  });
});

describe("GenreSubgenresView (pestaña)", () => {
  const data = {
    subgenres: [node("alternative-rock", 20, [node("indie-rock", 5, [node("slowcore", 0, [], 1)])])],
    descendants: [
      descendant("alternative-rock", 20, "rock alternativo"),
      descendant("psychedelic-rock", 9, "rock psicodélico"),
      descendant("indie-rock", 5, null, [ref("alternative-rock", "rock alternativo")]),
      descendant("math-rock", 0),
      descendant("acid-rock", 0, "rock ácido"),
    ],
    comesFrom: [ref("blues")],
    mixes: [],
    influenced: [],
  };
  const view = (query = "") => renderWithIntl(<GenreSubgenresView data={data} query={query} clearHref={TAB} />);

  it("anida los niveles como listas y da la cifra de cada uno", () => {
    view();
    const slowcore = screen.getByRole("link", { name: /slowcore/ });
    expect(slowcore).toHaveTextContent("1 artista");
    const levels: string[] = [];
    for (let item = slowcore.closest("li"); item; item = item.parentElement!.closest("li")) levels.push(item.querySelector("a")!.getAttribute("href")!);
    expect(levels).toEqual(["/es/genre/slowcore", "/es/genre/indie-rock", "/es/genre/alternative-rock"]);
    expect(screen.getByText("3 con música")).toBeInTheDocument();
  });

  it("los que no tienen música van aparte, plegados y por nombre", () => {
    const { container } = view();
    const details = container.querySelector("details")!;
    expect(details.open).toBe(false);
    expect(details).toHaveTextContent("2 todavía sin música");
    expect([...details.querySelectorAll("a")].map((a) => a.textContent)).toEqual(["math rock", "rock ácido"]);
    expect(screen.getByRole("heading", { name: "Viene de" })).toBeInTheDocument();
  });

  it("busca sin acentos y en los dos idiomas, y dice de cuál cuelga", () => {
    view("PSICODELICO");
    const results = within(screen.getByRole("list", { name: "Resultados" }));
    expect(results.getAllByRole("listitem")).toHaveLength(1);
    expect(results.getByRole("link")).toHaveTextContent("rock psicodélico9 álbumes");
    expect(results.getByText("En rock")).toBeInTheDocument();
    view("psychedelic");
    expect(screen.getAllByRole("link", { name: /rock psicodélico/ })).toHaveLength(2);
  });

  it("encuentra uno sin música y lo dice", () => {
    view("math");
    expect(screen.getByRole("link", { name: /math rock/ })).toHaveTextContent("Sin música todavía");
  });

  it("sin coincidencias lo dice y ofrece limpiar", () => {
    view("zzz");
    expect(screen.getByText("Ningún subgénero coincide con «zzz»")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Limpiar búsqueda" })).toHaveAttribute("href", `/es${TAB}`);
    expect(screen.queryByRole("list", { name: "Resultados" })).toBeNull();
  });

  it("la búsqueda es un formulario GET que conserva la pestaña", () => {
    view("math");
    const form = screen.getByRole("search");
    expect(form).toHaveAttribute("method", "get");
    expect(Object.fromEntries(new FormData(form as HTMLFormElement))).toEqual({ tab: "subgenres", q: "math" });
  });
});
