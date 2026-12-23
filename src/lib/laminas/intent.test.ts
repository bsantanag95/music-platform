import { describe, expect, it } from "vitest";
import { artistHref } from "@/lib/catalog-links";
import {
  buildIntentAuthHref,
  buildIntentParamsFrom,
  buildIntentDestination,
  buildIntentQuery,
  laminaBuildHref,
  normalizeBuildIntent,
  parseBuildIntent,
  parseCommentIntent,
  parseLaminaIntent,
} from "./intent";

const ID = "8d2c0c34-6a0f-4f61-9d7b-1f8a2c3d4e5f";
const ARTIST = "10000000-0000-4000-8000-000000000001";

describe("parseLaminaIntent", () => {
  it("acepta un identificador", () => {
    expect(parseLaminaIntent(ID)).toBe(ID);
    expect(parseLaminaIntent(ID.toUpperCase())).toBe(ID);
  });

  it.each([["https://otro.example"], ["//otro.example"], [`${ID}/../..`], [`${ID}&x=1`], [""], [null], [undefined], [[ID]]])("descarta %j", (value) => {
    expect(parseLaminaIntent(value)).toBeNull();
  });
});

describe("parseBuildIntent", () => {
  it("lee una Lámina o una discografía", () => {
    expect(parseBuildIntent({ lamina: ID })).toEqual({ kind: "lamina", id: ID });
    expect(parseBuildIntent({ discografia: ARTIST })).toEqual({ kind: "discography", artistId: ARTIST });
  });

  it("con las dos, manda la Lámina", () => {
    expect(parseBuildIntent({ lamina: ID, discografia: ARTIST })).toEqual({ kind: "lamina", id: ID });
  });

  it("un valor inválido se descarta", () => {
    expect(parseBuildIntent({ discografia: "https://otro.example" })).toBeNull();
    expect(parseBuildIntent({})).toBeNull();
  });
});

describe("normalizeBuildIntent", () => {
  it("revalida lo guardado", () => {
    expect(normalizeBuildIntent({ kind: "discography", artistId: ARTIST })).toEqual({ kind: "discography", artistId: ARTIST });
    expect(normalizeBuildIntent({ kind: "discography", artistId: "//x" })).toBeNull();
    expect(normalizeBuildIntent({ kind: "otro", id: ID })).toBeNull();
    expect(normalizeBuildIntent("lamina")).toBeNull();
  });
});

describe("rutas", () => {
  it("el destino lo arma el código, con el usuario autenticado", () => {
    expect(laminaBuildHref(ID)).toBe(`/me/cards?desde=${ID}`);
    expect(buildIntentDestination({ kind: "lamina", id: ID }, "ana")).toBe(`/me/cards?desde=${ID}`);
    expect(buildIntentDestination({ kind: "discography", artistId: ARTIST }, "ana b")).toBe(`/users/ana%20b/artist/${ARTIST}?valorar=1`);
  });

  it("registro y login conservan la intención solo si la hay", () => {
    expect(buildIntentAuthHref("/auth/register", { kind: "lamina", id: ID })).toBe(`/auth/register?lamina=${ID}`);
    expect(buildIntentAuthHref("/auth/login", { kind: "discography", artistId: ARTIST })).toBe(`/auth/login?discografia=${ARTIST}`);
    expect(buildIntentAuthHref("/auth/login", null)).toBe("/auth/login");
    expect(buildIntentQuery(null)).toBe("");
  });
});

describe("intención de año (ADR 0055)", () => {
  it("acepta un año entre 2000 y 2100 y lleva al año propio", () => {
    expect(parseBuildIntent({ anio: "2026" })).toEqual({ kind: "year", year: 2026 });
    expect(buildIntentDestination({ kind: "year", year: 2026 }, "ana b")).toBe("/users/ana%20b/year/2026");
    expect(buildIntentAuthHref("/auth/register", { kind: "year", year: 2026 })).toBe("/auth/register?anio=2026");
  });

  it.each(["1850", "2101", "abc", "2026.5", "", "20260", "/users/otra/year/2026"])("descarta %s", (anio) => {
    expect(parseBuildIntent({ anio })).toBeNull();
  });

  it("manda la de Lámina y después la de discografía", () => {
    expect(parseBuildIntent({ lamina: ID, anio: "2026" })).toEqual({ kind: "lamina", id: ID });
    expect(parseBuildIntent({ discografia: ARTIST, anio: "2026" })).toEqual({ kind: "discography", artistId: ARTIST });
  });

  it("se revalida al volver de Google", () => {
    expect(normalizeBuildIntent({ kind: "year", year: 2026 })).toEqual({ kind: "year", year: 2026 });
    expect(normalizeBuildIntent({ kind: "year", year: 1999 })).toBeNull();
    expect(normalizeBuildIntent({ kind: "year", year: "x" })).toBeNull();
  });
});

describe("intención de tier de un artista (add-artist-community-tiers, ADR 0079)", () => {
  it("lee el artista y vuelve a su estante de tier lists", () => {
    const intent = parseBuildIntent({ tier: ARTIST.toUpperCase() });
    expect(intent).toEqual({ kind: "tier", artistId: ARTIST });
    expect(buildIntentDestination(intent!, "ana")).toBe(`${artistHref("", ARTIST)}#tier-lists`);
    expect(buildIntentQuery(intent)).toBe(`tier=${ARTIST}`);
    expect(buildIntentAuthHref("/auth/register", intent)).toBe(`/auth/register?tier=${ARTIST}`);
  });

  it.each([["https://otro.example"], [`${ARTIST}#x`], ["../me/cards"], [""], [null]])("descarta %j", (tier) => {
    expect(parseBuildIntent({ tier })).toBeNull();
  });

  it("va después de la de año y antes de la de comentar", () => {
    expect(parseBuildIntent({ anio: "2026", tier: ARTIST })).toEqual({ kind: "year", year: 2026 });
    expect(parseBuildIntent({ tier: ARTIST, comentar: `song:${ID}` })).toEqual({ kind: "tier", artistId: ARTIST });
  });

  it("sobrevive al estado del flujo de Google y lee la URL", () => {
    expect(normalizeBuildIntent({ kind: "tier", artistId: ARTIST })).toEqual({ kind: "tier", artistId: ARTIST });
    expect(normalizeBuildIntent({ kind: "tier", artistId: "//x" })).toBeNull();
    expect(parseBuildIntent(buildIntentParamsFrom(new URLSearchParams(`tier=${ARTIST}`)))).toEqual({ kind: "tier", artistId: ARTIST });
  });
});

describe("intención de comentar (redesign-comment-box-phase2)", () => {
  it("lee el tipo de página y el id", () => {
    expect(parseCommentIntent(`album:${ID.toUpperCase()}`)).toEqual({ target: "album", id: ID });
    expect(parseBuildIntent({ comentar: `artist:${ARTIST}` })).toEqual({ kind: "comment", target: "artist", id: ARTIST });
  });

  it.each([["album:../../admin"], [`user:${ID}`], [ID], [`song:${ID}/x`], [`:${ID}`], [""], [null], [42]])("descarta %j", (value) => {
    expect(parseCommentIntent(value)).toBeNull();
    expect(parseBuildIntent({ comentar: value })).toBeNull();
  });

  it("tiene la menor prioridad", () => {
    expect(parseBuildIntent({ anio: "2024", comentar: `song:${ID}` })).toEqual({ kind: "year", year: 2024 });
    expect(parseBuildIntent({ lamina: ID, comentar: `song:${ARTIST}` })).toEqual({ kind: "lamina", id: ID });
  });

  it("vuelve a la página con el formulario abierto", () => {
    const intent = parseBuildIntent({ comentar: `song:${ID}` });
    expect(buildIntentDestination(intent!, "ana")).toBe(`/song/${ID}#comentar`);
    expect(buildIntentQuery(intent)).toBe(`comentar=song:${ID}`);
    expect(buildIntentAuthHref("/auth/register", intent)).toBe(`/auth/register?comentar=song:${ID}`);
  });

  it("sobrevive al estado del flujo de Google y lee la URL", () => {
    expect(normalizeBuildIntent({ kind: "comment", target: "album", id: ID })).toEqual({ kind: "comment", target: "album", id: ID });
    expect(normalizeBuildIntent({ kind: "comment", target: "user", id: ID })).toBeNull();
    expect(normalizeBuildIntent({ kind: "comment", target: "album", id: "x" })).toBeNull();
    const params = buildIntentParamsFrom(new URLSearchParams(`comentar=artist:${ARTIST}`));
    expect(parseBuildIntent(params)).toEqual({ kind: "comment", target: "artist", id: ARTIST });
  });
});

describe("intención de votar en un duelo (add-tournaments-phase1, ADR 0082)", () => {
  const DUEL = "00000000-0000-4000-8000-0000000000d1";

  it("lee el duelo y el lado, y vuelve al duelo con el voto pedido", () => {
    const intent = parseBuildIntent({ duelo: `${DUEL}:b` });
    expect(intent).toEqual({ kind: "duel", id: DUEL, side: "b" });
    expect(buildIntentDestination(intent!, "ana")).toBe(`/duels/${DUEL}?votar=b`);
    expect(buildIntentAuthHref("/auth/login", intent)).toBe(`/auth/login?duelo=${DUEL}:b`);
  });

  it("descarta un id o un lado inválidos", () => {
    expect(parseBuildIntent({ duelo: "no-es-uuid:a" })).toBeNull();
    expect(parseBuildIntent({ duelo: `${DUEL}:c` })).toBeNull();
    expect(parseBuildIntent({ duelo: DUEL })).toBeNull();
  });

  it("tiene menor prioridad que la de Lámina y la de comentar", () => {
    expect(parseBuildIntent({ lamina: DUEL, duelo: `${DUEL}:a` })?.kind).toBe("lamina");
    expect(parseBuildIntent({ comentar: `duel:${DUEL}`, duelo: `${DUEL}:a` })?.kind).toBe("comment");
  });

  it("sobrevive al estado del flujo de Google y lee la URL", () => {
    expect(normalizeBuildIntent({ kind: "duel", id: DUEL, side: "a" })).toEqual({ kind: "duel", id: DUEL, side: "a" });
    expect(normalizeBuildIntent({ kind: "duel", id: DUEL, side: "x" })).toBeNull();
    expect(parseBuildIntent(buildIntentParamsFrom(new URLSearchParams(`duelo=${DUEL}:a`)))?.kind).toBe("duel");
  });

  it("comentar en un duelo vuelve a su página con el formulario abierto", () => {
    expect(buildIntentDestination({ kind: "comment", target: "duel", id: DUEL }, "ana")).toBe(`/duels/${DUEL}#comentar`);
  });

  it("enfrentar vuelve a la creación con el lado fijado, después de todas las demás", () => {
    const intent = parseBuildIntent({ enfrentar: `release-group:${DUEL}` });
    expect(intent).toEqual({ kind: "duelCreate", entityType: "release-group", id: DUEL });
    expect(buildIntentDestination(intent!, "ana")).toBe(`/duels/new?a=release-group:${DUEL}`);
    expect(parseBuildIntent({ enfrentar: `genre:${DUEL}` })).toBeNull();
    expect(parseBuildIntent({ duelo: `${DUEL}:a`, enfrentar: `artist:${DUEL}` })?.kind).toBe("duel");
    expect(normalizeBuildIntent({ kind: "duelCreate", entityType: "artist", id: DUEL })?.kind).toBe("duelCreate");
  });

  it("torneo vuelve a la página del torneo a guardar lo jugado sin sesión, la última de todas (add-anonymous-tournament-play)", () => {
    const intent = parseBuildIntent({ torneo: DUEL.toUpperCase() });
    expect(intent).toEqual({ kind: "tournament", id: DUEL });
    expect(buildIntentDestination(intent!, "ana")).toBe(`/tournaments/${DUEL}?guardar=1`);
    expect(buildIntentQuery(intent)).toBe(`torneo=${DUEL}`);
    expect(buildIntentParamsFrom(new URLSearchParams(`torneo=${DUEL}`)).torneo).toBe(DUEL);
    expect(parseBuildIntent({ torneo: "no-es-un-id" })).toBeNull();
    expect(parseBuildIntent({ enfrentar: `artist:${DUEL}`, torneo: DUEL })?.kind).toBe("duelCreate");
    expect(normalizeBuildIntent({ kind: "tournament", id: DUEL })).toEqual({ kind: "tournament", id: DUEL });
    expect(normalizeBuildIntent({ kind: "tournament", id: 7 })).toBeNull();
  });
});
