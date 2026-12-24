import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TierListDetail } from "@/lib/api/schemas/laminas";
import { renderWithIntl } from "@/test/i18n-test-utils";

const mocks = vi.hoisted(() => ({
  arrange: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  fetch: vi.fn(),
  del: vi.fn(),
  push: vi.fn(),
  add: vi.fn(),
  search: vi.fn(),
  addCustom: vi.fn(),
  updateCustom: vi.fn(),
  uploadImage: vi.fn(),
  removeImage: vi.fn(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock("@/lib/api/laminas", () => ({
  arrangeTierList: mocks.arrange,
  updateTierList: mocks.update,
  removeTierListItem: mocks.remove,
  fetchTierList: mocks.fetch,
  deleteLamina: mocks.del,
  addTierListItem: mocks.add,
  addTierCustomItem: mocks.addCustom,
  updateTierCustomItem: mocks.updateCustom,
  uploadTierCustomItemImage: mocks.uploadImage,
  removeTierCustomItemImage: mocks.removeImage,
  TierImageUploadError: class TierImageUploadError extends Error {
    constructor(readonly code: string | null) {
      super(code ?? "x");
    }
  },
}));
vi.mock("@/components/quick-actions/use-target-search", () => ({ useTargetSearch: mocks.search }));
vi.mock("@/components/share/OwnShareSheet", () => ({ OwnShareButton: () => null }));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: () => <span /> }));

import { TierListEditor } from "./TierListEditor";

const ID = "20000000-0000-4000-8000-000000000001";
const NEW = "10000000-0000-4000-8000-000000000009";
const item = (n: number, score: { stars: string; detailedScore: number | null } | null = null) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  position: n,
  target: { id: `10000000-0000-4000-8000-00000000000${n}`, title: `Disco ${n}`, artistName: "Banda", coverThumbUrl: null },
  score,
  custom: null,
  bands: [],
});

const tierList = (over: Partial<TierListDetail> = {}): TierListDetail => ({
  id: ID,
  kind: "tier",
  title: "Tier list de Banda",
  entityType: "release-group",
  instrument: null,
  audience: "private",
  updatedAt: "2026-11-07T00:00:00.000Z",
  showScores: false,
  showTitles: false,
  labels: ["S", "A", "B", "C", "D", "E", "F"],
  tiers: [[item(1, { stars: "5", detailedScore: 96 })], [item(2), item(3)], [], [], [], [], []],
  tray: [item(4)],
  ...over,
});

const render = (initial = tierList()) => renderWithIntl(<TierListEditor initial={initial} ownerUsername="ana" />);
const disc = (n: number) => screen.getByRole("button", { name: new RegExp(`^Disco ${n}, en`) });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.search.mockImplementation((_type: string, query: string) => ({
    candidates: query ? [{ type: "release-group", id: item(1).target.id, title: "Disco 1" }, { type: "release-group", id: NEW, title: "Disco nuevo", subtitle: "Banda", year: 1999 }] : [],
    searchable: query.length >= 2,
  }));
  mocks.arrange.mockImplementation(async (_id: string, arrangement: { tiers: string[][]; tray: string[] }) => {
    const all = new Map([...tierList().tiers.flat(), ...tierList().tray].map((i) => [i.id, i]));
    const pick = (ids: string[]) => ids.map((id) => all.get(id)!);
    return tierList({ tiers: arrangement.tiers.map(pick), tray: pick(arrangement.tray) });
  });
  mocks.update.mockImplementation(async (_id: string, changes: Partial<TierListDetail> & { tierLabels?: string[] }) =>
    tierList(changes.tierLabels ? { labels: changes.tierLabels } : {}),
  );
});

describe("TierListEditor", () => {
  it("arriba no hay Ver página ni Compartir; Publicar al final guarda la audiencia (add-lamina-publish-step)", async () => {
    render();
    expect(screen.queryByRole("link", { name: "Ver página" })).not.toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Quién la ve" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Pública" }));
    await userEvent.click(screen.getByRole("button", { name: "Publicar" }));
    expect(mocks.update).toHaveBeenCalledWith(ID, { audience: "public" });
    expect(await screen.findByRole("link", { name: "Ver página" })).toHaveAttribute("href", `/users/ana/cards/${ID}`);
  });

  // add-tier-list-titles: la casilla guarda la opción; cada ficha lleva su etiqueta al pasar el cursor, sin tooltip del navegador.
  it("«Títulos en la imagen» se guarda en la tier list", async () => {
    render();
    const box = screen.getByRole("checkbox", { name: /Títulos en la imagen/ });
    expect(box).not.toBeChecked();
    await userEvent.click(box);
    expect(mocks.update).toHaveBeenCalledWith(ID, { showTitles: true });
  });

  it("cada ficha lleva su etiqueta con título y artista al pasar el cursor", () => {
    render();
    const tile = disc(1);
    expect(tile).not.toHaveAttribute("title");
    expect(tile.querySelector("[data-hover-label]")).toHaveTextContent(/^Disco 1Banda/);
  });

  it("con todo en la bandeja no se puede publicar", () => {
    render(tierList({ tiers: [[], [], [], [], [], [], []], tray: [item(4)] }));
    expect(screen.getByRole("button", { name: "Terminar" })).toBeDisabled();
  });

  it("muestra los siete niveles, la bandeja y la nota del dueño solo en el menú", async () => {
    render();
    expect(screen.getAllByRole("list")).toHaveLength(7 + 1);
    expect(screen.getByText("Sin escuchar / sin valorar")).toBeInTheDocument();
    expect(screen.queryByText("Tu nota: 96")).not.toBeInTheDocument();
    await userEvent.click(disc(1));
    expect(within(screen.getByRole("menu")).getByText("Tu nota: 96")).toBeInTheDocument();
  });

  it("con el teclado: abre el menú, lo recorre con flechas y mueve a S", async () => {
    render();
    disc(4).focus();
    await userEvent.keyboard("{Enter}");
    const menu = screen.getByRole("menu");
    // El primer nivel disponible recibe el foco, con el menú ya visible: oculto, el navegador no lo enfocaría.
    expect(menu.style.visibility).toBe("visible");
    expect(document.activeElement).toBe(within(menu).getAllByRole("menuitem")[0]);
    await userEvent.keyboard("{ArrowDown}{ArrowUp}{Enter}");
    expect(mocks.arrange).toHaveBeenCalledWith(ID, {
      tiers: [[item(1).id, item(4).id], [item(2).id, item(3).id], [], [], [], [], []],
      tray: [],
    });
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(screen.getByText("Disco 4: movido a S")).toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).toBe(disc(4)));
  });

  it("con el teclado mueve al nivel F, el último", async () => {
    render();
    disc(4).focus();
    await userEvent.keyboard("{Enter}");
    const items = within(screen.getByRole("menu")).getAllByRole("menuitem");
    expect(items.slice(0, 7).map((entry) => entry.textContent)).toEqual(["S", "A", "B", "C", "D", "E", "F"]);
    await userEvent.keyboard("{ArrowDown}".repeat(6) + "{Enter}");
    expect(mocks.arrange).toHaveBeenCalledWith(ID, {
      tiers: [[item(1).id], [item(2).id, item(3).id], [], [], [], [], [item(4).id]],
      tray: [],
    });
    expect(screen.getByText("Disco 4: movido a F")).toBeInTheDocument();
  });

  it("el nivel actual está deshabilitado y Escape devuelve el foco al disco", async () => {
    render();
    await userEvent.click(disc(2));
    const items = within(screen.getByRole("menu")).getAllByRole("menuitem");
    expect(items[1]).toBeDisabled();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(document.activeElement).toBe(disc(2));
  });

  it("a la izquierda y a la derecha dentro del nivel", async () => {
    render();
    await userEvent.click(disc(2));
    expect(within(screen.getByRole("menu")).getByRole("menuitem", { name: "A la izquierda" })).toBeDisabled();
    await userEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "A la derecha" }));
    expect(mocks.arrange).toHaveBeenCalledWith(ID, expect.objectContaining({ tiers: [[item(1).id], [item(3).id, item(2).id], [], [], [], [], []] }));
  });

  it("arrastrar y soltar sobre un disco lo deja antes de ese disco", async () => {
    render();
    const data = new Map<string, string>();
    const dataTransfer = { setData: (k: string, v: string) => data.set(k, v), getData: (k: string) => data.get(k) ?? "", dropEffect: "", effectAllowed: "" };
    fireEvent.dragStart(disc(4), { dataTransfer });
    fireEvent.dragOver(disc(3), { dataTransfer });
    fireEvent.drop(disc(3), { dataTransfer });
    // Se guarda en cola, después del cambio que ya se ve.
    expect(within(screen.getByRole("list", { name: /^A:/ })).getAllByRole("button").map((b) => b.getAttribute("aria-label"))).toEqual([
      "Disco 2, en A. Mover a…",
      "Disco 4, en A. Mover a…",
      "Disco 3, en A. Mover a…",
    ]);
    await waitFor(() =>
      expect(mocks.arrange).toHaveBeenCalledWith(ID, { tiers: [[item(1).id], [item(2).id, item(4).id, item(3).id], [], [], [], [], []], tray: [] }),
    );
  });

  it("si guardar falla, recarga lo guardado y avisa", async () => {
    mocks.arrange.mockRejectedValue(new Error("400"));
    mocks.fetch.mockResolvedValue(tierList());
    render();
    await userEvent.click(disc(4));
    await userEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "S" }));
    await waitFor(() => expect(mocks.fetch).toHaveBeenCalledWith(ID));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    await waitFor(() => expect(within(screen.getByRole("list", { name: /^Sin escuchar/ })).getAllByRole("button")).toHaveLength(1));
  });

  it("renombra un nivel al salir del campo", async () => {
    render();
    const field = screen.getByRole("textbox", { name: "Etiqueta del nivel 1" });
    await userEvent.clear(field);
    await userEvent.type(field, "Dios");
    await userEvent.tab();
    expect(mocks.update).toHaveBeenCalledWith(ID, { tierLabels: ["Dios", "A", "B", "C", "D", "E", "F"] });
  });

  it("Enter guarda la etiqueta sin agregar un renglón", async () => {
    render();
    const field = screen.getByRole("textbox", { name: "Etiqueta del nivel 7" });
    await userEvent.clear(field);
    await userEvent.type(field, "Nunca más{Enter}");
    expect(mocks.update).toHaveBeenCalledWith(ID, { tierLabels: ["S", "A", "B", "C", "D", "E", "Nunca más"] });
  });

  it("una etiqueta vacía no se guarda y avisa", async () => {
    render();
    const field = screen.getByRole("textbox", { name: "Etiqueta del nivel 2" });
    await userEvent.clear(field);
    await userEvent.tab();
    expect(mocks.update).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Cada nivel lleva entre 1 y 12 caracteres.");
    expect(field).toHaveValue("A");
  });

  it("quitar un disco desde su menú", async () => {
    mocks.remove.mockResolvedValue(tierList({ tray: [] }));
    render();
    await userEvent.click(disc(4));
    await userEvent.click(within(screen.getByRole("menu")).getByRole("menuitem", { name: "Quitar de la tier list" }));
    expect(mocks.remove).toHaveBeenCalledWith(ID, item(4).id);
  });

  it("agrega a mano: el servidor lo ubica y se anuncia dónde quedó", async () => {
    const added = { ...item(9), target: { ...item(9).target, id: NEW, title: "Disco nuevo" } };
    mocks.add.mockResolvedValue(tierList({ tiers: [[item(1)], [item(2), item(3)], [added], [], [], []] }));
    render();
    await userEvent.type(screen.getByRole("searchbox", { name: "Agregar un disco" }), "nuevo");
    expect(mocks.search).toHaveBeenLastCalledWith("album", "nuevo");
    // Lo que ya está no se ofrece.
    expect(screen.queryByRole("button", { name: /^Disco 1$/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Disco nuevo/ }));
    await waitFor(() => expect(mocks.add).toHaveBeenCalledWith(ID, NEW));
    expect(await screen.findByText("Disco nuevo: agregado en B")).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Agregar un disco" })).toHaveValue("");
  });

  it("una tier list de canciones busca canciones", () => {
    render(tierList({ entityType: "recording" }));
    expect(screen.getByRole("list", { name: "A: 2 canciones" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Agregar una canción" })).toBeInTheDocument();
    expect(mocks.search).toHaveBeenLastCalledWith("song", "");
  });

  it("llena, no ofrece agregar", () => {
    const many = Array.from({ length: 50 }, (_, n) => ({ ...item(1), id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}` }));
    render(tierList({ tiers: [many, [], [], [], [], [], []], tray: [] }));
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument();
    expect(screen.getByText("Ya tiene 50. Quita algo para agregar otro.")).toBeInTheDocument();
  });

  // add-tier-list-kinds: artistas, músicos y elementos propios.
  describe("tipos nuevos", () => {
    const own = (n: number, over: { imageTitle?: string | null; hidden?: boolean; imageUrl?: string | null } = {}) => ({
      ...item(n),
      target: { id: `70000000-0000-4000-8000-00000000000${n}`, title: `Elemento ${n}`, artistName: null, coverThumbUrl: over.imageUrl ?? null },
      custom: { imageTitle: over.imageTitle ?? null, hidden: over.hidden ?? false, imageHidden: false, hasImage: Boolean(over.imageUrl) },
    });
    const customList = (over: Partial<TierListDetail> = {}) =>
      tierList({ entityType: "custom", tiers: [[own(1, { imageTitle: "Uno" })], [], [], [], [], [], []], tray: [own(2)], ...over });

    it("en una de artistas se busca un artista", async () => {
      render(tierList({ entityType: "artist" }));
      await userEvent.type(screen.getByRole("searchbox", { name: "Agregar un artista" }), "ru");
      expect(mocks.search).toHaveBeenLastCalledWith("artist", "ru");
    });

    it("en una de músicos se busca un músico y se ven sus bandas", async () => {
      const drummer = { ...item(1), target: { ...item(1).target, title: "Neil", artistName: null }, bands: ["Rush"] };
      render(tierList({ entityType: "artist", instrument: "drums", tiers: [[drummer], [], [], [], [], [], []], tray: [] }));
      expect(screen.getByRole("searchbox", { name: "Agregar un músico" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^Neil, en/ }).querySelector("[data-hover-label]")).toHaveTextContent("Rush");
    });

    it("una personalizada agrega por nombre, sin buscador, y cae en la bandeja", async () => {
      mocks.addCustom.mockResolvedValue(customList({ tray: [own(2), own(3)] }));
      render(customList());
      expect(screen.queryByRole("searchbox")).toBeNull();
      await userEvent.type(screen.getByRole("textbox", { name: "Agregar un elemento" }), "Pizza");
      await userEvent.click(screen.getByRole("button", { name: "Agregar" }));
      await waitFor(() => expect(mocks.addCustom).toHaveBeenCalledWith(ID, { name: "Pizza" }));
      expect(screen.getByRole("textbox", { name: "Agregar un elemento" })).toHaveValue("");
    });

    it("sin imagen se ve una ficha con su texto para la imagen o su nombre", () => {
      render(customList());
      expect(screen.getByRole("button", { name: /^Elemento 1, en/ })).toHaveTextContent("Uno");
      expect(screen.getByRole("button", { name: /^Elemento 2, en/ })).toHaveTextContent("Elemento 2");
    });

    it("«Editar…» abre el elemento: guarda nombre y texto, vacío vuelve a automático", async () => {
      mocks.updateCustom.mockResolvedValue(customList());
      render(customList());
      await userEvent.click(screen.getByRole("button", { name: /^Elemento 1, en/ }));
      await userEvent.click(screen.getByRole("menuitem", { name: "Editar…" }));
      const dialog = screen.getByRole("dialog", { name: "Editar elemento" });
      const text = within(dialog).getByRole("textbox", { name: /Texto en la imagen/ });
      expect(text).toHaveValue("Uno");
      await userEvent.clear(text);
      await userEvent.click(within(dialog).getByRole("button", { name: "Guardar" }));
      expect(mocks.updateCustom).toHaveBeenCalledWith(ID, own(1).target.id, { name: "Elemento 1", imageTitle: null });
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("subir una imagen la manda y muestra la tier list devuelta", async () => {
      mocks.uploadImage.mockResolvedValue(customList({ tray: [own(2, { imageUrl: "/uploads/tier-item/a.webp" })] }));
      render(customList());
      await userEvent.click(screen.getByRole("button", { name: /^Elemento 2, en/ }));
      await userEvent.click(screen.getByRole("menuitem", { name: "Editar…" }));
      const file = new File(["x"], "foto.png", { type: "image/png" });
      await userEvent.upload(screen.getByLabelText("Subir imagen"), file);
      expect(mocks.uploadImage).toHaveBeenCalledWith(ID, own(2).target.id, file);
      expect(await screen.findByRole("button", { name: "Quitar imagen" })).toBeInTheDocument();
    });

    it("un elemento ocultado por la moderación se marca y se avisa", () => {
      render(customList({ tray: [own(2, { hidden: true })] }));
      expect(screen.getByRole("status")).toHaveTextContent("La moderación ocultó un elemento");
      expect(screen.getByRole("button", { name: /^Elemento 2, en/ })).toHaveTextContent("Oculto");
    });

    it("un disco no tiene «Editar…»", async () => {
      render();
      await userEvent.click(disc(1));
      expect(screen.queryByRole("menuitem", { name: "Editar…" })).toBeNull();
    });
  });
});
