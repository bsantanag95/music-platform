import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import catalogEs from "../../../messages/es/catalog.json";
import { correctionEditLink, correctionNotice } from "./correction-notice";

// La línea pública de las correcciones (openspec: add-protected-catalog-corrections): qué dato y con qué fuente, el acceso
// de quien cura, y ninguna consulta cuando no hay nada corregido.

const mocks = vi.hoisted(() => ({ select: vi.fn() }));
vi.mock("@/db", () => ({ db: { select: mocks.select } }));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = (await import("../../../messages/es/catalog.json")).default;
  return { getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages: { catalog: messages }, namespace: namespace as "catalog" }) };
});
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const t = catalogEs.corrections;
const ID = "00000000-0000-4000-8000-0000000000a1";
const album = { id: ID, mbid: ID, origin: "musicbrainz", correctedFields: [] as string[] };
const answer = (rows: { field: string; sourceUrl: string }[]) => mocks.select.mockReturnValue({ from: () => ({ where: async () => rows }) });

beforeEach(() => vi.clearAllMocks());

describe("correctionNotice", () => {
  it("sin correcciones ni permiso no muestra nada ni consulta", async () => {
    expect(await correctionNotice({ type: "release_group", row: album, canCurate: false })).toBeNull();
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("nombra cada dato corregido, en orden, con su fuente", async () => {
    answer([
      { field: "date", sourceUrl: "https://www.example.org/fecha" },
      { field: "title", sourceUrl: "https://discogs.com/x" },
    ]);
    render(<>{await correctionNotice({ type: "release_group", row: { ...album, correctedFields: ["title", "date"] }, canCurate: false })}</>);
    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["(discogs.com)", "(example.org)"]);
    expect(links[1]).toHaveAttribute("rel", "noopener noreferrer nofollow");
    expect(screen.getByRole("paragraph")).toHaveTextContent(`${t.notice}${t.fields.release_group.title} (discogs.com)`);
    expect(screen.queryByRole("link", { name: t.edit })).not.toBeInTheDocument();
  });

  it("quien cura tiene el acceso para corregir", async () => {
    render(<>{await correctionNotice({ type: "release_group", row: album, canCurate: true })}</>);
    expect(screen.getByRole("link", { name: t.edit })).toHaveAttribute("href", `/curation/corrections/release_group/${ID}`);
    expect(screen.queryByText(t.notice)).not.toBeInTheDocument();
  });

  it("un disco cargado a mano o una ficha sin identificador no se corrigen", async () => {
    expect(await correctionNotice({ type: "release_group", row: { ...album, origin: "manual" }, canCurate: true })).toBeNull();
    expect(await correctionNotice({ type: "recording", row: { id: ID, mbid: null, correctedFields: [] }, canCurate: true })).toBeNull();
  });
});

describe("correctionEditLink (simplify-artist-header)", () => {
  const artist = { id: ID, mbid: ID, type: "group" };

  it("solo el acceso, para quien cura y una ficha que admite correcciones", async () => {
    render(<>{await correctionEditLink({ type: "artist", row: artist, canCurate: true })}</>);
    expect(screen.getByRole("link", { name: t.edit })).toHaveAttribute("href", `/curation/corrections/artist/${ID}`);
    expect(mocks.select).not.toHaveBeenCalled();
  });

  it("sin permiso o sin correcciones posibles no hay acceso", async () => {
    expect(await correctionEditLink({ type: "artist", row: artist, canCurate: false })).toBeNull();
    expect(await correctionEditLink({ type: "artist", row: { ...artist, type: "various" }, canCurate: true })).toBeNull();
  });
});
