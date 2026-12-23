import { describe, expect, it, vi } from "vitest";
import { fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { PopularSection } from "@/services/discovery/discovery";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { PopularNow } from "./PopularNow";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={`/es${href}`} {...rest}>
      {children}
    </a>
  ),
}));
const categoryLabels: Record<ReleaseGroupCategory, string> = {
  studio: "De estudio",
  single_ep: "Singles y EPs",
  compilation: "Compilaciones",
  live_other: "Directos y otros",
};

const album = (id: string, people: number) =>
  ({ id, title: `Disco ${id}`, category: "studio", people }) as unknown as NonNullable<PopularSection["albums"]>["items"][number];

const full: PopularSection = {
  albums: { window: "month", items: [album("a", 7), album("b", 2)] },
  artists: { window: "quarter", items: [{ id: "x", name: "Zoe", photoUrl: null, people: 6 }] },
  songs: { window: "all", items: [{ id: "s", title: "Canción", artistName: "Zoe", coverThumbUrl: null, people: 1 }] },
};

const render = (section: PopularSection) =>
  renderWithIntl(
    <PopularNow
      section={section}
      heading="Popular ahora"
      tabsLabel="Qué ver"
      tabLabels={{ albums: "Álbumes", artists: "Artistas", songs: "Canciones" }}
      windowDescription={(window) => `ventana:${window}`}
      peopleLabel={(count) => `${count} personas`}
      categoryLabels={categoryLabels}
    />,
  );

describe("PopularNow", () => {
  it("muestra las tres pestañas con Álbumes activa y el subtítulo de su ventana", () => {
    render(full);

    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((tab) => tab.textContent)).toEqual(["Álbumes", "Artistas", "Canciones"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("ventana:month")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Popular ahora" })).toBeInTheDocument();
  });

  it("la cifra de personas solo aparece desde 5", () => {
    render(full);

    const top = screen.getByRole("link", { name: /Disco a/ });
    expect(top).toHaveTextContent("7 personas");
    expect(screen.getByRole("link", { name: /Disco b/ })).not.toHaveTextContent("personas");
  });

  it("los álbumes son un top numerado: todos en una lista ordenada, con la posición en grande", () => {
    render(full);

    const top = screen.getByRole("list", { name: "Álbumes" });
    expect(top.tagName).toBe("OL");
    expect(top).not.toHaveAttribute("start");
    const links = within(top).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toHaveLength(2);
    expect(links[0]).toHaveTextContent(/^1Disco a/);
    expect(links[1]).toHaveTextContent(/^2Disco b/);
  });

  it("un artista sin foto muestra su carátula de respaldo en el ranking (add-artist-portrait-fallback)", () => {
    render({
      ...full,
      albums: null,
      artists: {
        window: "quarter",
        items: [
          { id: "x", name: "Zoe", photoUrl: null, coverUrl: "https://covers.example/zoe-250.webp", people: 6 },
          { id: "y", name: "Yma", photoUrl: null, coverUrl: "https://covers.example/yma-250.webp", people: 2 },
        ],
      },
    });
    expect(document.querySelectorAll('img[src*="zoe-250"]').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('img[src*="yma-250"]')).toHaveLength(1);
  });

  it("un artista sin foto ni carátula muestra su inicial sin contar los signos del principio", () => {
    render({ ...full, albums: null, artists: { window: "quarter", items: [{ id: "x", name: "*NSYNC", photoUrl: null, people: 6 }] } });
    const initial = document.querySelector("span[aria-hidden='true']");
    expect(initial?.textContent).toBe("N");
  });

  it("artistas y canciones siguen como ranking con el n.º 1 aparte", () => {
    render({ ...full, albums: null, artists: { window: "quarter", items: [{ id: "x", name: "Zoe", photoUrl: null, people: 6 }, { id: "y", name: "Yma", photoUrl: null, people: 2 }] } });

    const rest = screen.getByRole("list", { name: "Artistas" });
    expect(rest).toHaveAttribute("start", "2");
    expect(within(rest).getByRole("link", { name: /Yma/ })).toHaveTextContent("2");
  });

  it("al cambiar de pestaña muestra su panel y el subtítulo de su ventana, sin recargar", () => {
    render(full);

    fireEvent.click(screen.getByRole("tab", { name: "Artistas" }));

    expect(screen.getByRole("tab", { name: "Artistas" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("ventana:quarter")).toBeInTheDocument();
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByRole("link", { name: /Zoe/ })).toHaveAttribute("href", expect.stringContaining("/artist"));
    expect(within(panel).getByText("6 personas")).toBeInTheDocument();
  });

  it("se mueve entre pestañas con las flechas", () => {
    render(full);

    fireEvent.keyDown(screen.getByRole("tab", { name: "Álbumes" }), { key: "ArrowLeft" });

    expect(screen.getByRole("tab", { name: "Canciones" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Canciones" })).toHaveFocus();
  });

  it("una pestaña sin resultado no aparece", () => {
    render({ ...full, songs: null });

    expect(screen.queryByRole("tab", { name: "Canciones" })).toBeNull();
    expect(screen.getAllByRole("tab")).toHaveLength(2);
  });

  it("sin ninguna pestaña la sección no se renderiza", () => {
    const { container } = render({ albums: null, artists: null, songs: null });

    expect(container).toBeEmptyDOMElement();
  });

  it("con una sola pestaña no pinta la barra de pestañas", () => {
    render({ albums: null, artists: full.artists, songs: null });

    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByText("ventana:quarter")).toBeInTheDocument();
  });
});
