import type { ReactNode } from "react";
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExploreCrossAlbumSchema } from "@/lib/api/schemas/explore";
import { sampleOf } from "@/test/contract-fixtures";
import { renderWithIntl, withIntl } from "@/test/i18n-test-utils";
import type { Cross } from "@/services/discovery/cross-params";

const mocks = vi.hoisted(() => ({ getExploreCross: vi.fn(), search: { value: new URLSearchParams() } }));
vi.mock("@/lib/api/explore", () => ({ getExploreCross: mocks.getExploreCross }));
vi.mock("next/navigation", () => ({ useSearchParams: () => mocks.search.value }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, prefetch, ...rest }: { href: string; children: ReactNode; prefetch?: boolean }) => (
    <a href={`/es${href}`} data-prefetch={String(prefetch)} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/AlbumCard", () => ({
  AlbumCard: ({ releaseGroup, artistName }: { releaseGroup: { title: string }; artistName?: string }) => (
    <article>
      {releaseGroup.title}, {artistName}
    </article>
  ),
}));

type Module = typeof import("./ExploreCross");
let ExploreCross: Module["ExploreCross"];

const album = (title: string) => sampleOf(ExploreCrossAlbumSchema, { title, artistName: "Artista" });
const portrait = { id: "a", name: "Artista", photoUrl: "/uploads/a.webp", focus: null, imageCredit: { author: "x", license: "y", sourceUrl: "z", licenseUrl: null } };
const props = {
  initial: {
    current: { sound: "rock", decade: 1970 } as Cross,
    albums: [album("Disco inicial")],
    offered: ["rock-1970", "rock-1960", "jazz-1970"],
    full: ["rock-1970", "jazz-1970"],
    surprise: { sound: "jazz", decade: 1970 } as Cross,
  },
  sounds: [
    { key: "rock" as const, label: "Rock", portrait },
    { key: "hip-hop" as const, label: "Hip hop", portrait: null },
    { key: "jazz" as const, label: "Jazz", portrait: null },
  ],
  decades: [1980, 1970, 1960],
  earlier: [{ decade: 1940, label: "Años 40", href: "/explore?decada=1940" }],
  earlierLabel: "Antes de 1950",
  coverLabel: "Carátula",
  authenticated: false,
  credits: <p>Créditos</p>,
};
const open = (search = "") => {
  window.history.replaceState(null, "", `/es/explore${search}`);
  mocks.search.value = new URLSearchParams(search);
  return renderWithIntl(<ExploreCross {...props} />);
};
const title = () => screen.getByRole("heading", { level: 1 }).textContent;
const options = (name: string) => within(screen.getByRole("list", { name }));
const click = async (element: HTMLElement) => act(async () => void fireEvent.click(element));

beforeEach(async () => {
  // Los cruces vistos viven en el módulo: cada prueba parte sin ninguno.
  vi.resetModules();
  ({ ExploreCross } = await import("./ExploreCross"));
  mocks.getExploreCross.mockReset();
  mocks.getExploreCross.mockImplementation(async (cross: Cross) => ({ albums: [album(`Disco de ${cross.sound} ${cross.decade}`)] }));
});

describe("ExploreCross", () => {
  it("dice qué se ve, marca lo elegido y enlaza cada opción a su dirección, sin precargarlas", () => {
    open();

    expect(title()).toBe("Explora Rock de los años 70");
    const rock = options("Género").getByRole("link", { name: "Rock" });
    expect(rock).toHaveAttribute("aria-current", "true");
    expect(rock.querySelector("img")).toHaveAttribute("alt", "");
    // Jazz conserva la década; Hip hop no la tiene y pasa a todas.
    expect(options("Género").getByRole("link", { name: "Jazz" })).toHaveAttribute("href", "/es/explore?cruce=jazz-1970#generos");
    expect(options("Género").getByRole("link", { name: "Hip hop" })).toHaveAttribute("href", "/es/explore?cruce=hip-hop#generos");
    expect(options("Década").getByRole("link", { name: "1970s" })).toHaveAttribute("aria-current", "true");
    expect(options("Década").getByRole("link", { name: "Todas" })).toHaveAttribute("href", "/es/explore?cruce=rock#generos");
    expect(options("Década").getByRole("link", { name: "1960s" })).toHaveAttribute("data-prefetch", "false");
    expect(screen.getByRole("link", { name: "Ver todos los discos de Rock de los años 70" })).toHaveAttribute("href", "/es/explore?familia=rock&decada=1970");
    expect(screen.getByRole("link", { name: "Géneros de la A a la Z" })).toHaveAttribute("href", "/es/genres");
    expect(screen.getByRole("link", { name: "Años 40" })).toHaveAttribute("href", "/es/explore?decada=1940");
    expect(screen.getByText("Créditos")).toBeInTheDocument();
  });

  it("una década sin discos suficientes está apagada y no es un enlace que lleve a algo", async () => {
    open();
    const off = options("Década").getByRole("link", { name: "1980s" });
    expect(off).toHaveAttribute("aria-disabled", "true");
    expect(off).not.toHaveAttribute("href");
    await click(off);
    expect(mocks.getExploreCross).not.toHaveBeenCalled();
  });

  it("elegir cambia los discos, el título y la dirección sin añadir pasos al historial", async () => {
    open();
    const steps = window.history.length;
    await click(options("Género").getByRole("link", { name: "Hip hop" }));

    expect(mocks.getExploreCross).toHaveBeenCalledWith({ sound: "hip-hop", decade: null });
    expect(title()).toBe("Explora Hip hop de todas las épocas");
    expect(screen.getByText(/Disco de hip-hop/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver todos los discos de Hip hop" })).toHaveAttribute("href", "/es/explore?familia=hip-hop");
    expect(window.location.search).toBe("?cruce=hip-hop");
    expect(window.history.length).toBe(steps);
  });

  it("un cruce ya visto no se vuelve a pedir", async () => {
    open();
    await click(options("Género").getByRole("link", { name: "Jazz" }));
    await click(options("Género").getByRole("link", { name: "Rock" }));
    expect(title()).toBe("Explora Rock de los años 70");
    expect(mocks.getExploreCross).toHaveBeenCalledTimes(1);
  });

  it("mientras carga siguen los discos anteriores, y gana la última elección", async () => {
    const resolvers: ((value: unknown) => void)[] = [];
    mocks.getExploreCross.mockImplementation(() => new Promise((resolve) => resolvers.push(resolve)));
    open();
    await click(options("Género").getByRole("link", { name: "Jazz" }));
    expect(title()).toBe("Explora Rock de los años 70");
    expect(screen.getByText(/Disco inicial/).closest("ul")).toHaveAttribute("aria-busy", "true");
    await click(options("Género").getByRole("link", { name: "Hip hop" }));

    await act(async () => resolvers[1]!({ albums: [album("El último")] }));
    await act(async () => resolvers[0]!({ albums: [album("El atrasado")] }));
    expect(screen.getByText(/El último/)).toBeInTheDocument();
    expect(title()).toBe("Explora Hip hop de todas las épocas");
  });

  it("si falla, conserva lo anterior y ofrece reintentar", async () => {
    mocks.getExploreCross.mockRejectedValueOnce(new Error("red"));
    open();
    await click(options("Género").getByRole("link", { name: "Jazz" }));

    expect(screen.getByRole("alert")).toHaveTextContent("No se pudieron cargar esos discos.");
    expect(title()).toBe("Explora Rock de los años 70");
    expect(options("Género").getByRole("link", { name: "Rock" })).toHaveAttribute("aria-current", "true");
    expect(window.location.search).toBe("");

    await click(screen.getByRole("button", { name: "Reintentar" }));
    expect(title()).toBe("Explora Jazz de los años 70");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("«Sorpréndeme» muestra otro cruce completo y mueve los selectores", async () => {
    open();
    await click(screen.getByRole("link", { name: "Sorpréndeme" }));
    expect(title()).toBe("Explora Jazz de los años 70");
    expect(options("Género").getByRole("link", { name: "Jazz" })).toHaveAttribute("aria-current", "true");
  });

  it("con la dirección en otro cruce (al volver de un disco) muestra el de la dirección", async () => {
    open("?cruce=jazz-1970");
    await waitFor(() => expect(title()).toBe("Explora Jazz de los años 70"));
    expect(window.location.search).toBe("?cruce=jazz-1970");
  });

  it("un cruce de la dirección que no se ofrece deja el del servidor", () => {
    open("?cruce=rock-1980");
    expect(title()).toBe("Explora Rock de los años 70");
    expect(mocks.getExploreCross).not.toHaveBeenCalled();
  });

  it("al volver a /explore sin parámetro repone el cruce del servidor", async () => {
    const view = open();
    await click(options("Género").getByRole("link", { name: "Jazz" }));
    window.history.replaceState(null, "", "/es/explore");
    mocks.search.value = new URLSearchParams();
    view.rerender(withIntl(<ExploreCross {...props} />));
    await waitFor(() => expect(title()).toBe("Explora Rock de los años 70"));
  });

  it("abrir en otra pestaña lo resuelve el navegador", async () => {
    open();
    const link = options("Género").getByRole("link", { name: "Jazz" });
    link.addEventListener("click", (event) => event.preventDefault());
    await act(async () => void fireEvent.click(link, { ctrlKey: true }));
    expect(mocks.getExploreCross).not.toHaveBeenCalled();
  });

  it("sin discos ni sorpresa lo dice y conserva el enlace al listado", () => {
    renderWithIntl(<ExploreCross {...props} initial={{ ...props.initial, albums: [], surprise: null }} />);
    expect(screen.getByText("Todavía no hay discos con carátula para esta selección.")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sorpréndeme" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ver todos los discos/ })).toBeInTheDocument();
  });
});
