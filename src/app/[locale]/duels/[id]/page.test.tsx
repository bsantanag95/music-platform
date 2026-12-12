import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

const DUEL = "00000000-0000-4000-8000-0000000000d1";

const mocks = vi.hoisted(() => ({
  getDuel: vi.fn(),
  session: vi.fn(),
  metadata: vi.fn(),
  listComments: vi.fn(),
  resolveTarget: vi.fn(),
  card: vi.fn(),
  leagueContext: vi.fn(),
  liveContext: vi.fn(),
}));

vi.mock("@/services/duels/duels", () => ({ getDuel: mocks.getDuel }));
vi.mock("@/services/leagues/leagues", () => ({ getDuelLeagueContext: mocks.leagueContext }));
vi.mock("@/services/live/live", () => ({ getDuelLiveContext: mocks.liveContext }));
vi.mock("@/services/auth/sessions", () => ({ resolveSession: mocks.session }));
vi.mock("@/services/auth/session-avatar", () => ({ loadCommentViewer: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/services/auth/authorization", () => ({ getUserPermissions: vi.fn().mockResolvedValue([]) }));
vi.mock("@/services/social", () => ({ listComments: mocks.listComments, resolveDuelCommentTarget: mocks.resolveTarget }));
vi.mock("@/services/share/metadata", () => ({ buildShareMetadata: mocks.metadata }));
vi.mock("@/components/share/ShareAction", () => ({ ShareAction: ({ kind, refId }: { kind: string; refId: string }) => <div data-testid="share">{`${kind}:${refId}`}</div> }));
vi.mock("@/components/duels/DuelCard", () => ({ DuelCard: (props: { authenticated: boolean }) => { mocks.card(props); return <div data-testid="duel-card" />; } }));
vi.mock("@/components/duels/DuelComments", () => ({ DuelComments: ({ sides }: { sides: { a: string; b: string } }) => <div data-testid="comments">{`${sides.a}|${sides.b}`}</div> }));
vi.mock("@/components/ui/Breadcrumbs", () => ({ Breadcrumbs: ({ action }: { action: React.ReactNode }) => <nav>{action}</nav> }));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_scope: string, route: unknown) => route }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => <a href={href} {...props}>{children}</a>,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("next-intl/server", () => ({
  getLocale: vi.fn().mockResolvedValue("es"),
  getFormatter: vi.fn(async () => ({ dateTime: (date: Date) => date.toISOString() })),
  getTranslations: vi.fn(async () => (key: string, values?: Record<string, string>) => (values ? `${key}:${Object.values(values).join("|")}` : key)),
}));

import DuelPage, { generateMetadata } from "./page";

const params = (id: string) => ({ params: Promise.resolve({ id }) });
const side = (name: string, href: string) => ({ id: DUEL, name, artistName: null, href, imageUrl: null, imageCredit: null, initials: "X", color: "red" });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.mockResolvedValue(null);
  mocks.resolveTarget.mockResolvedValue({ type: "duel", id: DUEL, column: "duelId" });
  mocks.listComments.mockResolvedValue({ comments: [], page: 1, pageSize: 20, hasNext: false, total: 0 });
  mocks.getDuel.mockResolvedValue({
    id: DUEL,
    entityType: "artist",
    kind: "direct",
    window: null,
    a: side("Chappell Roan", "/artist/chappell-roan-1"),
    b: side("Sabrina Carpenter", "/artist/sabrina-carpenter-2"),
    totalVotes: 3,
    viewerSide: null,
    results: null,
    createdAt: "2026-12-10T00:00:00.000Z",
  });
});

describe("/duels/[id] (spec duel-page)", () => {
  it("sin sesión muestra los dos lados, el duelo, los comentarios y Compartir", async () => {
    render(await DuelPage(params(DUEL)));
    expect(mocks.getDuel).toHaveBeenCalledWith(DUEL, null);
    expect(screen.getByRole("link", { name: "Chappell Roan" }).getAttribute("href")).toBe("/artist/chappell-roan-1");
    expect(screen.getByRole("link", { name: "Sabrina Carpenter" })).toBeTruthy();
    expect(mocks.card).toHaveBeenCalledWith(expect.objectContaining({ authenticated: false }));
    expect(screen.getByTestId("comments").textContent).toBe("Chappell Roan|Sabrina Carpenter");
    expect(screen.getByTestId("share").textContent).toBe(`duel:${DUEL}`);
  });

  it("con sesión lee el duelo como quien mira", async () => {
    mocks.session.mockResolvedValue({ user: { id: "user-1", username: "ana" } });
    render(await DuelPage(params(DUEL)));
    expect(mocks.getDuel).toHaveBeenCalledWith(DUEL, "user-1");
    expect(mocks.card).toHaveBeenCalledWith(expect.objectContaining({ authenticated: true }));
  });

  it("un duelo inexistente o un id inválido es 404", async () => {
    mocks.getDuel.mockResolvedValue(null);
    await expect(DuelPage(params(DUEL))).rejects.toThrow("NEXT_NOT_FOUND");
    await expect(DuelPage(params("x"))).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("los metadatos salen de la imagen del duelo", async () => {
    mocks.metadata.mockResolvedValue({ title: "Chappell Roan vs Sabrina Carpenter" });
    expect(await generateMetadata(params(DUEL))).toEqual({ title: "Chappell Roan vs Sabrina Carpenter" });
    expect(mocks.metadata).toHaveBeenCalledWith("duel", DUEL, "es", { withTitle: true });
    expect(await generateMetadata(params("x"))).toEqual({});
  });
});

describe("DuelPage con un partido de liga (add-tournaments-phase5)", () => {
  it("muestra la jornada, la ventana cerrada y los puntos", async () => {
    mocks.getDuel.mockResolvedValue({
      id: DUEL,
      entityType: "artist",
      kind: "league",
      window: { opensAt: "2026-12-01T00:00:00.000Z", closesAt: "2026-12-08T00:00:00.000Z", state: "closed" },
      a: side("Chappell Roan", "/artist/chappell-roan-1"),
      b: side("Sabrina Carpenter", "/artist/sabrina-carpenter-2"),
      totalVotes: 10,
      viewerSide: null,
      results: { a: { votes: 6, percent: 60 }, b: { votes: 4, percent: 40 } },
      createdAt: "2026-12-01T00:00:00.000Z",
    });
    mocks.leagueContext.mockResolvedValue({ leagueId: "lg1", title: "Liga Pop", season: 1, level: 1, matchday: 2, points: { a: 3, b: 0 } });
    render(await DuelPage(params(DUEL)));
    expect(mocks.leagueContext).toHaveBeenCalledWith(DUEL);
    expect(screen.getByText(/^matchKicker:1\|division\.1\|2$/)).toBeInTheDocument();
    expect(document.querySelector("[data-duel-window='closed']")?.textContent).toBe("windowClosedPoints:Chappell Roan|3|Sabrina Carpenter|0");
  });
});

describe("DuelPage con un cruce de un torneo en vivo (add-tournaments-phase6)", () => {
  it("muestra la ronda, quién avanza y con qué criterio", async () => {
    mocks.getDuel.mockResolvedValue({
      id: DUEL,
      entityType: "artist",
      kind: "live",
      window: { opensAt: "2026-12-01T00:00:00.000Z", closesAt: "2026-12-02T00:00:00.000Z", state: "closed" },
      a: side("Chappell Roan", "/artist/chappell-roan-1"),
      b: side("Sabrina Carpenter", "/artist/sabrina-carpenter-2"),
      totalVotes: 10,
      viewerSide: null,
      results: { a: { votes: 5, percent: 50 }, b: { votes: 5, percent: 50 } },
      createdAt: "2026-12-01T00:00:00.000Z",
    });
    mocks.liveContext.mockResolvedValue({ tournamentId: "lv1", title: "Mundial del pop", participants: 4, winnerSide: "b", decidedBy: "rating" });
    render(await DuelPage(params(DUEL)));
    expect(mocks.leagueContext).not.toHaveBeenCalled();
    expect(screen.getByText("matchKicker:stages.semi")).toBeInTheDocument();
    expect(document.querySelector("[data-duel-window='closed']")?.textContent).toBe("advances:Sabrina Carpenter|decidedBy.rating");
  });
});
