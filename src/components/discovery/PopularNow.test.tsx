import { afterEach, describe, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { PopularSection } from "@/services/discovery/discovery";
import type { ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import { CommunityFormatSwitch, CommunityStat } from "@/components/ratings/community-format";
import { PopularNow } from "./PopularNow";

vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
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

type TopRated = ComponentProps<typeof PopularNow>["topRated"];
const noTopRated: TopRated = { albums: [], stats: {}, description: "por promedio" };
const topRated: TopRated = {
  albums: [{ ...album("t", 0), avgStars: 4.5 }] as unknown as TopRated["albums"],
  stats: { t: <CommunityStat averageStars={4.5} score={91} /> },
  actions: <CommunityFormatSwitch />,
  description: "por promedio",
};
const nothing: PopularSection = { albums: null, artists: null, songs: null };

const render = (section: PopularSection, rated: TopRated = noTopRated) =>
  renderWithIntl(
    <PopularNow
      section={section}
      topRated={rated}
      heading="Lo que mueve a la comunidad"
      onePerArtistLabel="uno por artista"
      tabsLabel="Qué ver"
      tabLabels={{ albums: "Álbumes", artists: "Artistas", songs: "Canciones", topRated: "Mejor valorados" }}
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
    expect(screen.getByText("ventana:month uno por artista")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Lo que mueve a la comunidad" })).toBeInTheDocument();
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

describe("PopularNow: Mejor valorados como pestaña (openspec: redesign-explore-cross-phase2)", () => {
  afterEach(() => {
    window.location.hash = "";
  });
  const selected = () => screen.getAllByRole("tab").find((tab) => tab.getAttribute("aria-selected") === "true")?.textContent;

  it("con los cuatro rankings es la última pestaña, con su nota, su regla y el selector solo en su panel", () => {
    render(full, topRated);

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toEqual(["Álbumes", "Artistas", "Canciones", "Mejor valorados"]);
    expect(selected()).toBe("Álbumes");
    expect(screen.queryByRole("group", { name: /formato/i })).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Mejor valorados" }));

    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("por promedio uno por artista")).toBeInTheDocument();
    expect(within(panel).getByRole("link", { name: /Disco t/ })).toHaveTextContent("★ 4,5");
    fireEvent.click(within(panel).getByRole("button", { name: /100/ }));
    expect(within(panel).getByRole("link", { name: /Disco t/ })).toHaveTextContent("91");
    // El formato es compartido por la página: se deja como estaba para los demás tests.
    fireEvent.click(within(panel).getByRole("button", { name: /Estrellas/ }));
  });

  it("sola también se muestra, sin barra de pestañas", () => {
    render(nothing, topRated);

    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByRole("list", { name: "Mejor valorados" })).toBeInTheDocument();
  });

  it("el enlace guardado #mejor-valorados abre su pestaña, al cargar y con la página ya abierta", () => {
    window.location.hash = "#mejor-valorados";
    const { container, unmount } = render(full, topRated);
    expect(selected()).toBe("Mejor valorados");
    expect(container.querySelector("#comunidad #mejor-valorados")).not.toBeNull();
    unmount();

    window.location.hash = "";
    render(full, topRated);
    expect(selected()).toBe("Álbumes");
    window.location.hash = "#mejor-valorados";
    act(() => void window.dispatchEvent(new HashChangeEvent("hashchange")));
    expect(selected()).toBe("Mejor valorados");
  });

  it("sin ese ranking, el enlace llega a la sección con la primera pestaña; #popular también", () => {
    window.location.hash = "#mejor-valorados";
    const { container } = render(full);

    expect(selected()).toBe("Álbumes");
    expect(container.querySelector("#mejor-valorados")).not.toBeNull();
    expect(container.querySelector("#popular")).not.toBeNull();
  });

  it("cada disco lleva el menú de acciones fuera de su enlace", () => {
    render(full);

    const menus = screen.getAllByRole("button", { name: /Disco [ab]/ });
    expect(menus).toHaveLength(2);
    for (const menu of menus) expect(menu.closest("a")).toBeNull();
  });
});
