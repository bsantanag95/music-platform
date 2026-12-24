import { fireEvent, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { renderWithIntl } from "@/test/i18n-test-utils";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  kind: vi.fn(),
  tier: vi.fn(),
  bracket: vi.fn(),
  top: vi.fn(),
  metadata: vi.fn(),
  hasPage: vi.fn(),
  tournamentPage: vi.fn(),
  preview: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("NOT_FOUND");
  }),
}));

vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = (await import("../../../../../../../messages/es/laminas.json")).default;
  return {
    getLocale: vi.fn().mockResolvedValue("es"),
    getTranslations: vi.fn(async (namespace: string) => createTranslator({ locale: "es", messages: { laminas: messages }, namespace: namespace as "laminas" })),
  };
});
vi.mock("@/services/auth/sessions", () => ({ resolveSession: mocks.session }));
vi.mock("@/services/laminas/laminas", () => ({ getUserLamina: mocks.top, laminaKindById: mocks.kind }));
vi.mock("@/services/laminas/tiers", () => ({ getUserTierList: mocks.tier }));
vi.mock("@/services/laminas/brackets", () => ({ getUserBracket: mocks.bracket, ownBracketInTournament: async () => null }));
vi.mock("@/services/tournaments/tournaments", () => ({
  tournamentHasPage: mocks.hasPage,
  getTournamentPage: mocks.tournamentPage,
  tournamentPreviewBracket: mocks.preview,
}));
vi.mock("@/components/laminas/AnonymousTournamentPlay", () => ({
  AnonymousTournamentPlay: ({ preview }: { preview: { id: string; items: Array<{ id: string }> } }) => (
    <div>{`jugar sin cuenta:${preview.id}:${preview.items.map((item) => item.id).join(",")}`}</div>
  ),
}));
vi.mock("@/components/layout/SourceAttribution", () => ({ SourceAttribution: () => null }));
vi.mock("@/components/laminas/PlayTournamentButton", () => ({ PlayTournamentButton: () => <button>Arma la tuya</button> }));
vi.mock("@/services/share/metadata", () => ({ buildShareMetadata: mocks.metadata }));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_route: string, page: unknown) => page }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: ({ label }: { label: string }) => <span>{label}</span> }));
vi.mock("@/components/laminas/LaminaCta", () => ({
  LaminaCta: ({ intent, signedInHref, title, description }: { intent: { id: string }; signedInHref: string | null; title: string; description: string }) => (
    <div>{`arma la tuya:${intent.id}:${signedInHref ?? "sin sesión"}:${title}:${description}`}</div>
  ),
}));
vi.mock("@/components/share/ShareAction", () => ({ ShareAction: ({ kind, refId }: { kind: string; refId: string }) => <button>{`compartir:${kind}:${refId}`}</button> }));

import UserLaminaPage, { generateMetadata } from "./page";

const ID = "20000000-0000-4000-8000-000000000001";
const item = (n: number, score: { stars: string; detailedScore: number | null } | null = null) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  position: n,
  target: { id: `10000000-0000-4000-8000-00000000000${n}`, title: `Disco ${n}`, artistName: "Banda", coverThumbUrl: null },
  score,
  custom: null,
  bands: [] as string[],
});
const tierList = (over = {}) => ({
  id: ID,
  kind: "tier",
  title: "Tier list de Banda",
  entityType: "release-group",
  instrument: null,
  audience: "public",
  updatedAt: "2026-11-07T00:00:00.000Z",
  showScores: false,
  showTitles: false,
  labels: ["Dios", "A", "B", "C", "D", "E"],
  tiers: [[item(1, { stars: "5", detailedScore: 96 })], [item(2)], [], [], [], []],
  tray: [],
  ...over,
});

const render = async () => renderWithIntl(await UserLaminaPage({ params: Promise.resolve({ username: "ana", id: ID }) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue(null);
  mocks.kind.mockResolvedValue("tier");
  mocks.tier.mockResolvedValue(tierList());
  mocks.hasPage.mockResolvedValue(false);
});

describe("página pública de una tier list", () => {
  it("muestra los seis niveles con sus etiquetas y sin la bandeja", async () => {
    await render();
    expect(screen.getByRole("heading", { name: "Tier list de Banda" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Dios: 1 disco" })).toBeInTheDocument();
    expect(screen.getByRole("list", { name: "E: vacío" })).toBeInTheDocument();
    expect(screen.queryByText("Sin escuchar / sin valorar")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: `compartir:tier:${ID}` })).toBeInTheDocument();
    expect(mocks.tier).toHaveBeenCalledWith("ana", ID, null);
    expect(mocks.top).not.toHaveBeenCalled();
  });

  it("sin sesión ofrece Arma la tuya con la intención de Lámina", async () => {
    await render();
    expect(screen.getByText(`arma la tuya:${ID}:sin sesión:¿Cómo la armarías tú?:Los mismos discos, cada uno en el nivel de tu nota.`)).toBeInTheDocument();
  });

  it("con sesión lleva al formulario inspirado", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u2", username: "beto" } });
    await render();
    expect(screen.getByText(new RegExp(`arma la tuya:${ID}:/me/cards\\?desde=${ID}:`))).toBeInTheDocument();
  });

  it("su dueño no ve Arma la tuya", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1", username: "ana" } });
    await render();
    expect(screen.queryByText(/arma la tuya/)).not.toBeInTheDocument();
  });

  it("con las notas apagadas no muestra ninguna", async () => {
    await render();
    expect(screen.queryByText("96")).not.toBeInTheDocument();
  });

  it("con las notas encendidas, cada disco lleva la suya", async () => {
    mocks.tier.mockResolvedValue(tierList({ showScores: true }));
    await render();
    expect(within(screen.getByRole("list", { name: "Dios: 1 disco" })).getByText("96")).toBeInTheDocument();
  });

  it("una de canciones enlaza a cada canción", async () => {
    mocks.tier.mockResolvedValue(tierList({ entityType: "recording" }));
    await render();
    expect(screen.getByRole("link", { name: "Disco 1 — Banda" })).toHaveAttribute("href", expect.stringMatching(/^\/song\//));
  });

  // add-tier-list-kinds: un artista lleva a su página; un músico muestra sus bandas; un elemento propio abre su ficha, con «Reportar» para otros.
  it("una de artistas enlaza a cada artista y una de músicos muestra sus bandas", async () => {
    mocks.tier.mockResolvedValue(tierList({ entityType: "artist", instrument: "drums", tiers: [[{ ...item(1), bands: ["Rush"] }], [], [], [], [], []] }));
    await render();
    expect(screen.getByRole("link", { name: "Disco 1 — Rush" })).toHaveAttribute("href", expect.stringMatching(/^\/artist\//));
  });

  it("un elemento propio no enlaza: abre su ficha, y quien no es su dueño puede reportarlo", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u2", username: "beto" } });
    const own = { ...item(1), target: { ...item(1).target, title: "Pizza", artistName: null }, custom: { imageTitle: null, hidden: false, imageHidden: false, hasImage: false } };
    mocks.tier.mockResolvedValue(tierList({ entityType: "custom", tiers: [[own], [], [], [], [], []] }));
    await render();
    expect(screen.queryByRole("link", { name: "Pizza" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Pizza" }));
    expect(screen.getByRole("button", { name: "Reportar" })).toBeInTheDocument();
  });

  // add-tier-list-titles: la etiqueta propia reemplaza al tooltip del navegador, con título y artista; es decorativa.
  it("cada disco lleva su etiqueta al pasar el cursor, con título y artista, sin el tooltip del navegador", async () => {
    await render();
    const link = screen.getByRole("link", { name: "Disco 1 — Banda" });
    expect(link).not.toHaveAttribute("title");
    const label = link.querySelector("[data-hover-label]");
    expect(label).toHaveTextContent("Disco 1Banda");
    expect(label).toHaveClass("hidden", "group-hover/tile:flex", "group-focus-visible/tile:flex");
  });

  it("el dueño llega a su editor", async () => {
    mocks.session.mockResolvedValue({ user: { id: "u1", username: "ana" } });
    await render();
    expect(screen.getByRole("link", { name: "Editar" })).toHaveAttribute("href", `/me/cards/${ID}`);
  });

  it("una que no se puede ver responde 404", async () => {
    mocks.tier.mockRejectedValue(new ApiError("LAMINA_NOT_FOUND", 404, "x"));
    await expect(render()).rejects.toThrow("NOT_FOUND");
  });

  it("los metadatos son los de la tier list", async () => {
    await generateMetadata({ params: Promise.resolve({ username: "ana", id: ID }) });
    expect(mocks.metadata).toHaveBeenCalledWith("tier", ID, "es", { withTitle: true });
  });
});

describe("página pública de un cuadro", () => {
  const entrant = (n: number) => ({
    id: `00000000-0000-4000-8000-00000000000${n}`,
    position: n,
    seed: n,
    face: { imageUrl: null, imageCredit: null, initials: `D${n}`, color: "#333333" }, bands: [],
    target: { id: `10000000-0000-4000-8000-00000000000${n}`, title: `Disco ${n}`, artistName: null, coverThumbUrl: null },
    score: null,
  });
  const items = [1, 2, 3, 4].map(entrant);
  const bracket = {
    id: ID,
    kind: "bracket",
    title: "Cuadro de Banda",
    entityType: "release-group",
    size: 4,
    layout: "knockout",
    audience: "public",
    updatedAt: "2026-12-10T00:00:00.000Z",
    items,
    picks: [
      { round: 1, slot: 0, winner: items[0]!.id },
      { round: 1, slot: 1, winner: items[1]!.id },
      { round: 2, slot: 0, winner: items[1]!.id },
    ],
  };

  it("muestra las rondas, el campeón y su acción de compartir", async () => {
    mocks.kind.mockResolvedValue("bracket");
    mocks.bracket.mockResolvedValue(bracket);
    await render();
    expect(mocks.bracket).toHaveBeenCalledWith("ana", ID, null);
    expect(screen.getByRole("heading", { name: "Cuadro de Banda", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Campeón de Cuadro de Banda")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Disco 2", level: 2 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Así terminó el cuadro" })).toBeInTheDocument();
    // Una mitad a cada lado de la final.
    expect(within(screen.getByTestId("bracket-mirror")).getAllByText("Semifinales")).toHaveLength(2);
    expect(screen.getByRole("button", { name: `compartir:bracket:${ID}` })).toBeInTheDocument();
  });

  it("sin jugar dice «Así quedará el cuadro» y no muestra campeón", async () => {
    mocks.kind.mockResolvedValue("bracket");
    mocks.bracket.mockResolvedValue({ ...bracket, picks: [] });
    await render();
    expect(screen.getByRole("heading", { name: "Así quedará el cuadro" })).toBeInTheDocument();
    expect(screen.queryByText("Campeón de Cuadro de Banda")).not.toBeInTheDocument();
  });

  describe("sin sesión", () => {
    const TOURNAMENT = "30000000-0000-4000-8000-000000000001";
    // La siembra del torneo, no la de este cuadro: su dueño cambió el orden.
    const tournamentPage = { id: TOURNAMENT, entries: [] };
    const preview = { id: TOURNAMENT, items: [4, 3, 2, 1].map((n) => ({ id: `10000000-0000-4000-8000-00000000000${n}` })) };

    it("con página del torneo, se juega aquí mismo con la siembra del torneo", async () => {
      mocks.kind.mockResolvedValue("bracket");
      mocks.bracket.mockResolvedValue({ ...bracket, tournamentId: TOURNAMENT });
      mocks.hasPage.mockResolvedValue(true);
      mocks.tournamentPage.mockResolvedValue(tournamentPage);
      mocks.preview.mockResolvedValue(preview);
      await render();
      expect(mocks.tournamentPage).toHaveBeenCalledWith(TOURNAMENT, null);
      expect(mocks.preview).toHaveBeenCalledWith(tournamentPage, "Cuadro de Banda");
      expect(screen.getByText(`jugar sin cuenta:${TOURNAMENT}:${preview.items.map((item) => item.id).join(",")}`)).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Juega este mismo torneo" })).toBeInTheDocument();
      // Sin cuenta lo jugado no suma todavía: el texto lo dice en vez de prometerlo.
      expect(screen.getByText(/para que lo que eliges a mano sume al resultado de la comunidad, guárdalo con una cuenta/)).toBeInTheDocument();
      expect(screen.queryByText(/^arma la tuya:/)).not.toBeInTheDocument();
    });

    it("sin página del torneo, queda la invitación con la intención de Lámina", async () => {
      mocks.kind.mockResolvedValue("bracket");
      mocks.bracket.mockResolvedValue({ ...bracket, tournamentId: TOURNAMENT });
      await render();
      expect(mocks.tournamentPage).not.toHaveBeenCalled();
      expect(screen.getByText(new RegExp(`^arma la tuya:${ID}:sin sesión`))).toBeInTheDocument();
    });

    it("con sesión no arma la vista previa", async () => {
      mocks.session.mockResolvedValue({ user: { id: "40000000-0000-4000-8000-000000000001", username: "leo" } });
      mocks.kind.mockResolvedValue("bracket");
      mocks.bracket.mockResolvedValue({ ...bracket, tournamentId: TOURNAMENT });
      mocks.hasPage.mockResolvedValue(true);
      await render();
      expect(mocks.tournamentPage).not.toHaveBeenCalled();
      expect(screen.queryByText(/^jugar sin cuenta:/)).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Arma la tuya" })).toBeInTheDocument();
    });
  });

  it("uno que no se puede ver responde 404", async () => {
    mocks.kind.mockResolvedValue("bracket");
    mocks.bracket.mockRejectedValue(new ApiError("LAMINA_NOT_FOUND", 404, "x"));
    await expect(render()).rejects.toThrow("NOT_FOUND");
  });
});
