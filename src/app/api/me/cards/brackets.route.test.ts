// @vitest-environment node
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import { BracketDetailSchema } from "@/lib/api/schemas/laminas";
import { sampleOf, testUuid } from "@/test/contract-fixtures";

// Rutas del cuadro (openspec: add-tournaments-phase1 tramo B): alta, siembra, elecciones y audiencia.

const ID = testUuid(1);
const ITEMS = Array.from({ length: 4 }, (_, index) => testUuid(10 + index));

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  allowed: vi.fn(),
  kind: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  seeds: vi.fn(),
  participants: vi.fn(),
  picks: vi.fn(),
  reset: vi.fn(),
  getOwned: vi.fn(),
  createOfficial: vi.fn(),
  createVersus: vi.fn(),
  acting: vi.fn(),
}));

vi.mock("@/services/auth/authorization", () => ({ requireUser: mocks.user, requireSocialActivityAllowed: mocks.allowed }));
vi.mock("@/services/laminas/laminas", () => ({
  listMyLaminas: vi.fn(),
  createLamina: vi.fn(),
  updateLamina: vi.fn(),
  getOwnedLamina: vi.fn(),
  deleteLamina: vi.fn(),
  ownedLaminaKind: mocks.kind,
}));
vi.mock("@/services/laminas/tiers", () => ({ createTierList: vi.fn(), updateTierList: vi.fn(), getOwnedTierList: vi.fn() }));
vi.mock("@/services/laminas/brackets", () => ({
  createBracket: mocks.create,
  createVersus: mocks.createVersus,
  updateBracket: mocks.update,
  getOwnedBracket: mocks.getOwned,
  setBracketSeeds: mocks.seeds,
  setBracketParticipants: mocks.participants,
  setBracketPicks: mocks.picks,
  resetBracketPicks: mocks.reset,
}));

vi.mock("@/services/laminas/official", () => ({ createOfficialBracket: mocks.createOfficial, actingBracketOwner: mocks.acting }));

import { GET, PATCH } from "./[id]/route";
import { DELETE as resetPicks, PUT as putPicks } from "./[id]/picks/route";
import { PUT as putParticipants } from "./[id]/participants/route";
import { PUT as putSeeds } from "./[id]/seeds/route";
import { POST } from "./route";

const req = (method: string, body?: unknown) =>
  new NextRequest("http://localhost/api/me/cards", {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
  });
const context = { params: Promise.resolve({ id: ID }) };
const bracket = sampleOf(BracketDetailSchema, { id: ID });

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ id: "u1" });
  mocks.allowed.mockResolvedValue(undefined);
  mocks.kind.mockResolvedValue("bracket");
  // Sin ser admin, el dueño que actúa es quien llama; con un cuadro oficial es la cuenta curadora (add-official-tournaments).
  mocks.acting.mockImplementation(async (actor: string) => actor);
  for (const fn of [mocks.createOfficial, mocks.createVersus, mocks.create, mocks.update, mocks.seeds, mocks.participants, mocks.picks, mocks.reset, mocks.getOwned]) fn.mockResolvedValue(bracket);
});

describe("cuadro", () => {
  it("cambia los participantes antes de jugar (add-bracket-byes)", async () => {
    const response = await putParticipants(req("PUT", { targetIds: ITEMS }), context);
    expect(response.status).toBe(200);
    expect(mocks.participants).toHaveBeenCalledWith(ID, "u1", ITEMS);
  });

  it("menos de 4 participantes se rechaza sin llegar al servicio", async () => {
    const response = await putParticipants(req("PUT", { targetIds: ITEMS.slice(0, 3) }), context);
    expect(response.status).toBe(400);
    expect(mocks.participants).not.toHaveBeenCalled();
  });

  it("sin cuadro propio responde 404", async () => {
    mocks.participants.mockRejectedValueOnce(new ApiError("LAMINA_NOT_FOUND", 404, "La Lámina no existe"));
    const response = await putParticipants(req("PUT", { targetIds: ITEMS }), context);
    expect(response.status).toBe(404);
  });

  it("crea desde una discografía sin pedir la comprobación social: nace privado", async () => {
    const response = await POST(
      req("POST", { kind: "bracket", title: "Cuadro", entityType: "release-group", size: 16, source: { type: "discography", artistId: ITEMS[0] } }),
    );
    expect(response.status).toBe(201);
    expect(mocks.create).toHaveBeenCalledWith("u1", expect.objectContaining({ source: { type: "discography", artistId: ITEMS[0] } }));
    // El tamaño sale de cuántos participantes hay (add-bracket-byes): el de un cliente viejo no llega al servicio.
    expect(mocks.create.mock.calls[0]![1]).not.toHaveProperty("size");
    expect(mocks.allowed).not.toHaveBeenCalled();
  });

  it("«Canción por canción» va a su propio servicio, con su modo, los dos lados y de 3 a 20 cruces (add-versus-albums, add-versus-artists)", async () => {
    const sideIds = { a: testUuid(50), b: testUuid(51) };
    const songs = Array.from({ length: 42 }, (_, index) => testUuid(100 + index));
    const body = (count: number, over = {}) => ({ kind: "bracket", layout: "versus", title: "A contra B", source: { type: "versus", mode: "albumSongs", sideIds, targetIds: songs.slice(0, count) }, ...over });
    expect((await POST(req("POST", body(6)))).status).toBe(201);
    expect(mocks.createVersus).toHaveBeenCalledWith("u1", { title: "A contra B", mode: "albumSongs", sides: sideIds, targetIds: songs.slice(0, 6) });
    expect((await POST(req("POST", body(40)))).status).toBe(201);
    mocks.createVersus.mockClear();
    for (const invalid of [body(4), body(42), body(6, { source: { type: "versus", mode: "otro", sideIds, targetIds: songs.slice(0, 6) } }), body(6, { title: " " })]) expect((await POST(req("POST", invalid))).status).toBe(400);
    // Sin los lados no es un duelo, y no cae en el alta de un cuadro.
    expect((await POST(req("POST", body(6, { source: { type: "picked", targetIds: songs.slice(0, 6) } })))).status).toBe(400);
    expect(mocks.createVersus).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("armado como torneo oficial: va a su servicio sin la opción, y el servidor decide el permiso", async () => {
    const body = { kind: "bracket", title: "Grammy", entityType: "release-group", official: true, source: { type: "picked", targetIds: ITEMS } };
    expect((await POST(req("POST", body))).status).toBe(201);
    expect(mocks.createOfficial).toHaveBeenCalledWith("u1", expect.objectContaining({ title: "Grammy", source: { type: "picked", targetIds: ITEMS } }));
    expect(mocks.createOfficial.mock.calls[0]![1]).not.toHaveProperty("official");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("sin permiso para publicar, el torneo oficial se rechaza con 403", async () => {
    mocks.createOfficial.mockRejectedValueOnce(new ApiError("ROLE_REQUIRED", 403, "La sesión no tiene el permiso requerido"));
    const body = { kind: "bracket", title: "Grammy", entityType: "release-group", official: true, source: { type: "picked", targetIds: ITEMS } };
    const response = await POST(req("POST", body));
    expect(response.status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("un admin abre, siembra y edita los participantes de un torneo oficial como si fuera suyo", async () => {
    const curator = testUuid(99);
    mocks.acting.mockResolvedValue(curator);
    expect((await GET(req("GET"), context)).status).toBe(200);
    expect(mocks.getOwned).toHaveBeenCalledWith(ID, curator);
    expect((await putSeeds(req("PUT", { itemIds: ITEMS }), context)).status).toBe(200);
    expect(mocks.seeds).toHaveBeenCalledWith(ID, curator, ITEMS);
    expect((await putParticipants(req("PUT", { targetIds: ITEMS }), context)).status).toBe(200);
    expect(mocks.participants).toHaveBeenCalledWith(ID, curator, ITEMS);
  });

  it("las elecciones siguen siendo de quien llama: un torneo oficial no se juega", async () => {
    mocks.acting.mockResolvedValue(testUuid(99));
    const picks = [{ round: 1, slot: 0, winner: ITEMS[0] }];
    expect((await putPicks(req("PUT", { picks }), context)).status).toBe(200);
    expect(mocks.picks).toHaveBeenCalledWith(ID, "u1", picks, undefined);
  });

  it("un tamaño que no es potencia de dos se rechaza sin llegar al servicio", async () => {
    const response = await POST(req("POST", { kind: "bracket", title: "Cuadro", entityType: "artist", size: 12, source: { type: "picked", targetIds: ITEMS } }));
    expect(response.status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("lee y cambia la audiencia despachando por tipo; abrirla respeta la suspensión", async () => {
    expect((await GET(req("GET"), context)).status).toBe(200);
    expect(mocks.getOwned).toHaveBeenCalledWith(ID, "u1");
    mocks.allowed.mockRejectedValueOnce(new ApiError("SOCIAL_SUSPENSION_ACTIVE", 403, "x"));
    expect((await PATCH(req("PATCH", { audience: "public" }), context)).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled();
    expect((await PATCH(req("PATCH", { audience: "private" }), context)).status).toBe(200);
    expect(mocks.update).toHaveBeenCalledWith(ID, "u1", { audience: "private" });
  });

  it("guarda la siembra y las elecciones, y vuelve a empezar", async () => {
    expect((await putSeeds(req("PUT", { itemIds: ITEMS }), context)).status).toBe(200);
    expect(mocks.seeds).toHaveBeenCalledWith(ID, "u1", ITEMS);
    const picks = [{ round: 1, slot: 0, winner: ITEMS[0] }];
    expect((await putPicks(req("PUT", { picks }), context)).status).toBe(200);
    expect(mocks.picks).toHaveBeenCalledWith(ID, "u1", picks, undefined);
    // El desempate de «Canción por canción» puede ir solo; uno que no existe, no.
    expect((await putPicks(req("PUT", { picks: [], tieSide: "b" }), context)).status).toBe(200);
    expect(mocks.picks).toHaveBeenLastCalledWith(ID, "u1", [], "b");
    expect((await putPicks(req("PUT", { picks: [], tieSide: "c" }), context)).status).toBe(400);
    expect((await resetPicks(req("DELETE"), context)).status).toBe(200);
    expect(mocks.reset).toHaveBeenCalledWith(ID, "u1");
  });

  it("una elección fuera de rango o sin elecciones se rechaza", async () => {
    expect((await putPicks(req("PUT", { picks: [] }), context)).status).toBe(400);
    expect((await putPicks(req("PUT", { picks: [{ round: 64, slot: 0, winner: ITEMS[0] }] }), context)).status).toBe(400);
    expect((await putSeeds(req("PUT", { itemIds: ITEMS.slice(0, 3) }), context)).status).toBe(400);
    expect(mocks.picks).not.toHaveBeenCalled();
    expect(mocks.seeds).not.toHaveBeenCalled();
  });

  it("el rechazo del servicio llega con su código", async () => {
    mocks.picks.mockRejectedValueOnce(new ApiError("VALIDATION_ERROR", 400, "El ganador no llega a ese cruce"));
    const response = await putPicks(req("PUT", { picks: [{ round: 2, slot: 0, winner: ITEMS[3] }] }), context);
    expect(response.status).toBe(400);
    expect((await response.json()).code).toBe("VALIDATION_ERROR");
  });
});
