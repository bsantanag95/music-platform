import { screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { artistHref } from "@/lib/catalog-links";

// Tier lists de un artista (openspec: add-artist-community-tiers, spec artist-tier-lists): página completa, bloques de la
// sección Comunidad (redesign-artist-community-board) y «Arma la tuya» según la sesión y la tier list propia.

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  artist: vi.fn(),
  count: vi.fn(),
  list: vi.fn(),
  own: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const laminas = (await import("../../../../../../../messages/es/laminas.json")).default;
  const common = (await import("../../../../../../../messages/es/common.json")).default;
  return {
    getLocale: vi.fn().mockResolvedValue("es"),
    getTranslations: vi.fn(async (namespace: string) =>
      createTranslator({ locale: "es", messages: { laminas, common }, namespace: namespace as "laminas" }),
    ),
  };
});
vi.mock("@/services/auth/sessions", () => ({ resolveSession: mocks.session }));
vi.mock("@/services/catalog/ingest-artist", () => ({ getArtistById: mocks.artist }));
vi.mock("@/lib/catalog-route", () => ({ resolveCatalogRoute: vi.fn() }));
vi.mock("@/services/laminas/artist-tier-lists", () => ({
  ARTIST_TIER_PAGE_SIZE: 24,
  ARTIST_TIER_SHELF_SIZE: 3,
  countArtistTierLists: mocks.count,
  listArtistTierLists: mocks.list,
  findOwnArtistTierList: mocks.own,
}));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_route: string, page: unknown) => page }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: ({ label }: { label: string }) => <span>{label}</span> }));
vi.mock("@/components/social/UserAvatar", () => ({ UserAvatar: () => <span /> }));
vi.mock("@/components/laminas/LaminaCta", () => ({
  LaminaCta: ({ intent, signedInHref }: { intent: { kind: string; artistId: string }; signedInHref: string | null }) => (
    <div>{`registro:${intent.kind}:${intent.artistId}:${signedInHref ?? "sin sesión"}`}</div>
  ),
}));
vi.mock("@/components/laminas/TierFromDiscographyButton", () => ({
  TierFromDiscographyButton: ({ artistId, label }: { artistId: string; label: string }) => <button>{`${label}:${artistId}`}</button>,
}));

import ArtistTierListsPage from "./page";
import { ArtistTierListsShelf } from "@/components/laminas/ArtistTierListsShelf";
import { ArtistOwnTier } from "@/components/laminas/ArtistOwnTier";
import { ArtistTierCta } from "@/components/laminas/ArtistTierCta";

const ARTIST = { id: "10000000-0000-4000-8000-000000000001", name: "Banda" };

const summary = (n: number) => ({
  id: `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  title: `Tier list ${n}`,
  entityType: "release-group",
  updatedAt: "2026-11-07T00:00:00.000Z",
  owner: { username: `user${n}`, displayName: null, avatarUrl: null },
  placedCount: 9,
  preview: [
    { tier: 0, label: "Dios", items: [{ id: `i${n}a`, title: "Disco A", coverThumbUrl: null }] },
    { tier: 2, label: "B", items: [{ id: `i${n}b`, title: "Disco B", coverThumbUrl: null }] },
  ],
});

const renderPage = async (page?: string) =>
  renderWithIntl(
    await ArtistTierListsPage({
      params: Promise.resolve({ id: ARTIST.id }),
      searchParams: Promise.resolve(page ? { page } : {}),
    }),
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue(null);
  mocks.artist.mockResolvedValue(ARTIST);
  mocks.own.mockResolvedValue(null);
  mocks.count.mockResolvedValue(0);
  mocks.list.mockResolvedValue([]);
});

describe("página de tier lists de un artista", () => {
  it("la página 2 de 30 pide la segunda tanda de 24 y enlaza hacia atrás", async () => {
    mocks.count.mockResolvedValue(30);
    mocks.list.mockResolvedValue(Array.from({ length: 6 }, (_, n) => summary(n + 25)));
    await renderPage("2");
    expect(mocks.list).toHaveBeenCalledWith(ARTIST.id, null, 2, 24);
    expect(screen.getByRole("heading", { level: 1, name: "Tier lists de Banda" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(6);
    expect(screen.getAllByText("Página 2 de 2").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Anterior" })).toHaveAttribute("href", `${artistHref(ARTIST.name, ARTIST.id)}/tier-lists`);
    expect(screen.queryByRole("link", { name: "Siguiente" })).not.toBeInTheDocument();
  });

  it("una página fuera de rango cae en la última", async () => {
    mocks.count.mockResolvedValue(30);
    await renderPage("9");
    expect(mocks.list).toHaveBeenCalledWith(ARTIST.id, null, 2, 24);
  });

  it("sin tier lists invita a armar la primera, con registro y vuelta al artista", async () => {
    await renderPage();
    expect(mocks.list).not.toHaveBeenCalled();
    expect(screen.getByText(/Nadie armó todavía una tier list de Banda/)).toBeInTheDocument();
    expect(screen.getByText(`registro:tier:${ARTIST.id}:sin sesión`)).toBeInTheDocument();
  });

  it("un artista inexistente es 404", async () => {
    mocks.artist.mockResolvedValue(null);
    await expect(renderPage()).rejects.toThrow("NOT_FOUND");
  });

  it("cada tarjeta lleva a la tier list pública, con dueño, tipo, ubicados y primeros niveles", async () => {
    mocks.count.mockResolvedValue(1);
    mocks.list.mockResolvedValue([summary(1)]);
    await renderPage();
    const card = screen.getByRole("article");
    expect(within(card).getByRole("link", { name: "Tier list 1" })).toHaveAttribute("href", `/users/user1/cards/${summary(1).id}`);
    expect(within(card).getByText((_, node) => node?.tagName === "P" && node.textContent === "de @user1 · Discos · 9 ubicados")).toBeInTheDocument();
    const preview = within(card).getByRole("list", { name: "Primeros niveles de Tier list 1" });
    expect(within(preview).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["DiosDisco A", "BDisco B"]);
  });
});

describe("tier lists de otras personas en la sección Comunidad", () => {
  const shelf = async (readerId: string | null) => {
    const node = await ArtistTierListsShelf({ artistId: ARTIST.id, artistName: ARTIST.name, readerId });
    return node ? renderWithIntl(node) : null;
  };

  it("con más de 3 muestra 3 y «Ver todas», sin pedir las de quien mira", async () => {
    mocks.list.mockResolvedValue(Array.from({ length: 4 }, (_, n) => summary(n)));
    await shelf("r");
    expect(mocks.list).toHaveBeenCalledWith(ARTIST.id, "r", 1, 4, "r");
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Ver todas" })).toHaveAttribute("href", `${artistHref(ARTIST.name, ARTIST.id)}/tier-lists`);
  });

  it("cada una lleva a su página, con dueño, tipo y ubicados; con 3 o menos no hay «Ver todas»", async () => {
    mocks.list.mockResolvedValue([summary(1)]);
    await shelf(null);
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", `/users/user1/cards/${summary(1).id}`);
    expect(link).toHaveTextContent("Tier list 1");
    expect(link).toHaveTextContent("user1 · Discos · 9 ubicados");
  });

  it("sin ninguna no se muestra", async () => {
    expect(await shelf("r")).toBeNull();
  });
});

describe("tu tier list en la sección Comunidad", () => {
  const OWN = { id: "own-1", audience: "private", placedCount: 9, preview: summary(1).preview };
  const renderOwn = (props: Partial<Parameters<typeof ArtistOwnTier>[0]>) =>
    renderWithIntl(<ArtistOwnTier artistId={ARTIST.id} artistName={ARTIST.name} signedIn own={null} {...props} />);

  it("sin sesión invita a registrarse con la intención de tier, en el ancla a la que vuelve", () => {
    renderOwn({ signedIn: false });
    expect(screen.getByRole("link", { name: "Arma tu tier list" })).toHaveAttribute("href", expect.stringContaining("/auth/register?"));
    expect(screen.getByRole("link", { name: "Ya tengo cuenta" })).toHaveAttribute("href", expect.stringContaining("/auth/login?"));
    expect(document.getElementById("tier-lists")).not.toBeNull();
  });

  it("con sesión y sin ninguna, la arma en un toque", () => {
    renderOwn({});
    expect(screen.getByRole("button", { name: `Arma tu tier list:${ARTIST.id}` })).toBeInTheDocument();
  });

  it("con todo en la bandeja lo dice y ofrece ubicar los discos", () => {
    renderOwn({ own: { ...OWN, placedCount: 0, preview: [] } });
    expect(screen.getByText(/sus discos siguen sin nivel/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ubicar los discos" })).toHaveAttribute("href", "/me/cards/own-1");
  });

  it("con discos ubicados muestra sus primeros niveles y quién la ve", () => {
    renderOwn({ own: OWN });
    expect(screen.getByText("Solo yo")).toBeInTheDocument();
    const preview = screen.getByRole("list", { name: "Primeros niveles de tu tier list" });
    expect(within(preview).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["DiosDisco A", "BDisco B"]);
    expect(screen.getByRole("link", { name: "Abrir la tuya" })).toHaveAttribute("href", "/me/cards/own-1");
  });
});

describe("página completa con una propia", () => {
  it("la página completa sin tier lists públicas usa el mismo texto si ya tienes una", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1" } });
    mocks.own.mockResolvedValue({ id: "own-1" });
    await renderPage();
    expect(screen.getByText(/Todavía no hay tier lists públicas de Banda/)).toBeInTheDocument();
  });
});

describe("Arma la tuya", () => {
  it("con sesión y sin tier list propia, la arma en un toque", () => {
    renderWithIntl(<ArtistTierCta artistId={ARTIST.id} artistName={ARTIST.name} signedIn ownTierListId={null} />);
    expect(screen.getByRole("button", { name: `Arma la tuya:${ARTIST.id}` })).toBeInTheDocument();
  });

  it("con una propia, «Ver la tuya» lleva a su editor", () => {
    renderWithIntl(<ArtistTierCta artistId={ARTIST.id} artistName={ARTIST.name} signedIn ownTierListId="own-1" />);
    expect(screen.getByRole("link", { name: "Ver la tuya" })).toHaveAttribute("href", "/me/cards/own-1");
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("sin sesión, registro con la intención de tier del artista", () => {
    renderWithIntl(<ArtistTierCta artistId={ARTIST.id} artistName={ARTIST.name} signedIn={false} ownTierListId={null} />);
    expect(screen.getByText(`registro:tier:${ARTIST.id}:sin sesión`)).toBeInTheDocument();
  });
});
