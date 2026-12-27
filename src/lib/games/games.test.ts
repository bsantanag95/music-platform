import { describe, expect, it } from "vitest";
import { groupMembers } from "@/lib/brackets/groups";
import { proposeSeeds } from "@/lib/brackets/proposed-seeds";
import { bracketRounds } from "@/lib/brackets/seed";
import { validateLeagueShape } from "@/lib/leagues/rules";
import { bracketStatus, leagueStatus, liveStatus, versusStatus } from "./form-status";
import { previewGroups, previewRounds } from "./preview";

// Estado y vista previa de las altas (openspec: redesign-game-creation-forms).

const ids = (n: number) => Array.from({ length: n }, (_, index) => `p${index + 1}`);

describe("estado del cuadro", () => {
  it("pide lo que falta en orden: instrumento, artista, participantes y nombre", () => {
    expect(bracketStatus({ count: 0, layout: "knockout", title: "x", needsInstrument: true })).toMatchObject({ ok: false, field: "instrument" });
    expect(bracketStatus({ count: 0, layout: "knockout", title: "", source: "artist" })).toMatchObject({ ok: false, message: "artist" });
    expect(bracketStatus({ count: 2, layout: "knockout", title: "x" })).toMatchObject({ ok: false, message: "missing", values: { count: 2 } });
    expect(bracketStatus({ count: 4, layout: "groups", title: "x" })).toMatchObject({ message: "missing", values: { count: 4 } });
    expect(bracketStatus({ count: 4, layout: "knockout", title: "  " })).toMatchObject({ ok: false, field: "name" });
  });

  it("dice cómo queda", () => {
    expect(bracketStatus({ count: 6, layout: "knockout", title: "x" })).toEqual({ ok: true, message: "bracketByes", values: { size: 8, byes: 2 } });
    expect(bracketStatus({ count: 64, layout: "knockout", title: "x" })).toEqual({ ok: true, message: "bracketFull", values: { size: 64 } });
    expect(bracketStatus({ count: 19, layout: "groups", title: "x" })).toEqual({ ok: true, message: "groupsOut", values: { groups: 4, out: 3 } });
  });
});

describe("estado del torneo en vivo", () => {
  it("exige un cuadro lleno y dice cuántos agregar o quitar", () => {
    expect(liveStatus({ count: 3, title: "x", start: "ok" })).toMatchObject({ message: "missing", values: { count: 1 } });
    expect(liveStatus({ count: 6, title: "x", start: "ok" })).toMatchObject({ message: "toSize", values: { add: 2, up: 8, remove: 2, down: 4 } });
    expect(liveStatus({ count: 8, title: "x", start: "ok" })).toEqual({ ok: true, message: "live", values: { rounds: 3 } });
  });

  it("señala la fecha que falta o no vale", () => {
    expect(liveStatus({ count: 4, title: "x", start: "missing" })).toMatchObject({ field: "start", message: "start" });
    expect(liveStatus({ count: 4, title: "x", start: "range" })).toMatchObject({ field: "start", message: "startRange" });
  });
});

describe("estado de la liga", () => {
  it("dice cuántos faltan y en qué división", () => {
    expect(leagueStatus({ counts: [3], spots: 1, title: "x" })).toMatchObject({ message: "missing", values: { count: 1 } });
    expect(leagueStatus({ counts: [4, 2], spots: 1, title: "x" })).toMatchObject({ message: "missingDivision", values: { count: 2, division: 2 } });
    expect(leagueStatus({ counts: [4, 4], spots: 2, title: "x" })).toMatchObject({ message: "missingDivision", values: { count: 1, division: 1 } });
    expect(leagueStatus({ counts: [5, 4], spots: 1, title: "x" })).toEqual({ ok: true, message: "league", values: { matchdays: 5 } });
  });

  it("coincide con la regla que aplica el servidor", () => {
    for (const spots of [1, 2, 3])
      for (const a of [3, 4, 5, 6, 7, 8])
        for (const b of [4, 5, 6, 7]) {
          const divisions = [ids(a), ids(b).map((id) => `b${id}`)];
          expect(leagueStatus({ counts: [a, b], spots, title: "x" }).ok).toBe(validateLeagueShape({ title: "x", divisions, promotionSpots: spots }) === null);
        }
  });
});

describe("vista previa", () => {
  it("de 4 a 64 participantes muestra los mismos cruces que el cuadro creado", () => {
    for (let n = 4; n <= 64; n++) {
      const created = bracketRounds(ids(n), []);
      expect(previewRounds(ids(n)).map((round) => round.map(({ a, b }) => [a, b]))).toEqual(created.map((round) => round.map(({ a, b }) => [a, b])));
    }
  });

  it("con 6, las siembras 1 y 2 pasan directo y ya están en la ronda siguiente", () => {
    const [first, second] = previewRounds(ids(6));
    expect(first!.filter((match) => match.bye).map((match) => match.a)).toEqual(["p1", "p2"]);
    expect(second!.map((match) => match.a)).toEqual(["p1", "p2"]);
  });

  it("los lugares que hay que llenar quedan libres, no como pase directo", () => {
    expect(previewRounds([])).toHaveLength(2);
    expect(previewRounds(ids(2)).flat().some((match) => match.bye)).toBe(false);
    const live = previewRounds(ids(6), { exact: true });
    expect(live[0]!.filter((match) => match.b === null)).toHaveLength(2);
    expect(live[0]!.some((match) => match.bye)).toBe(false);
  });

  it("los grupos son los del cuadro creado", () => {
    expect(previewGroups(ids(8))).toEqual(groupMembers(ids(8)));
    expect(previewGroups(ids(19))).toEqual(groupMembers(ids(16)));
    expect(previewGroups(ids(3)).flat().filter(Boolean)).toHaveLength(3);
  });

  it("la siembra propuesta ordena por nota y conserva el orden entre iguales", () => {
    const scores = new Map([["p3", { stars: "4.5", detailedScore: 90 }], ["p2", { stars: 4.5, detailedScore: null }], ["p1", null]]);
    expect(proposeSeeds(ids(5), scores, 4)).toEqual(["p3", "p2", "p1", "p4"]);
  });
});

describe("versusStatus (add-versus-albums)", () => {
  const status = (a: number | "album" | "loading" | "failed", b: number | "album" | "loading" | "failed", title = "x") => versusStatus({ sides: { a, b }, crossings: 5, title });

  it("dice lo primero que falta: discos, canciones, nombre", () => {
    expect(status("album", 12)).toMatchObject({ ok: false, field: "entrants", message: "album" });
    expect(status("failed", "loading")).toMatchObject({ message: "failedSongs", values: { side: "a" } });
    expect(status(12, "loading")).toMatchObject({ message: "loadingSongs" });
    expect(status(12, 1)).toMatchObject({ message: "missingSongs", values: { side: "b", count: 2 } });
    expect(status(12, 12, "  ")).toMatchObject({ ok: false, field: "name" });
    expect(status(12, 12)).toEqual({ ok: true, message: "versus", values: { crossings: 5 } });
  });
});
