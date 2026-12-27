import { describe, expect, it } from "vitest";
import { colorDistance, contrastRatio, TEXT_CONTRAST } from "@/lib/color";
import { applyPick, bracketChampion, bracketFinalRound, bracketFormat, bracketLayoutOf, bracketRounds, bracketSizeOf, BRACKET_FORMATS, fittingBracketSize, nextOpenMatch } from "./seed";
import { arrangeSide, decodeVersus, encodeVersus, proposeArtistSongs, sharedSongs, swapSongs, versusAgreement, versusCommunity, versusLanes, versusLimit, versusModeOf, versusOutReason, versusSeeds, versusState, versusVotes, type VersusChoice, withoutEps, type PlacedSong, type VersusSong } from "./versus";
import { MIN_SIDE_DISTANCE, VERSUS_RESERVES, versusPalette } from "./versus-palette";

const items = (count: number) => Array.from({ length: count }, (_, index) => [`a${index}`, `b${index}`]).flat();
const picksOf = (choices: VersusChoice[]) =>
  choices.flatMap((choice, slot) => (choice ? [{ round: 1, slot, winner: `${choice === "b" ? "b" : "a"}${slot}`, automatic: choice === "skip" }] : []));
const song = (id: string, over: Partial<VersusSong> = {}): VersusSong => ({ id, title: id, durationSec: 200, own: null, house: null, ...over });

describe("artistas (add-versus-artists)", () => {
  const placed = (id: string, disc: number, place: number, over: Partial<PlacedSong> = {}): PlacedSong => ({ ...song(id, over), disc, place });

  it("sin notas, la propuesta alterna discos", () => {
    const songs = [placed("x1", 0, 0), placed("x2", 0, 1), placed("y1", 1, 0), placed("y2", 1, 1)];
    expect(proposeArtistSongs(songs, 3).map(({ id }) => id)).toEqual(["x1", "y1", "x2"]);
  });

  it("primero la nota propia, después la de la casa; sin intros ni títulos repetidos", () => {
    const songs = [
      placed("casa", 0, 0, { house: 5 }),
      placed("propia", 1, 3, { own: 60 }),
      placed("Propia!", 2, 0),
      placed("Intro", 0, 1, { own: 100, durationSec: 40 }),
      placed("última", 0, 2),
    ];
    expect(proposeArtistSongs(songs).map(({ id }) => id)).toEqual(["propia", "casa", "última"]);
  });

  it("los EP quedan fuera, salvo que sin ellos no alcance", () => {
    const [lp, ep] = [{ ep: false }, { ep: true }];
    expect(withoutEps([lp, ep, lp, lp])).toHaveLength(3);
    expect(withoutEps([lp, ep, lp, ep])).toHaveLength(4);
  });

  it("el modo sale del tipo de los lados y de los participantes", () => {
    expect([versusModeOf("release-group", "recording"), versusModeOf("artist", "recording"), versusModeOf("artist", "release-group")]).toEqual(["albumSongs", "artistSongs", "artistAlbums"]);
  });
});

describe("formato", () => {
  it("el número del formato son los cruces y el tamaño, los participantes", () => {
    expect(bracketFormat(24, "versus")).toBe("v12");
    expect(bracketLayoutOf("v12")).toBe("versus");
    expect(bracketSizeOf("v12")).toBe(24);
    expect(bracketFinalRound("v12")).toBe(1);
    expect(BRACKET_FORMATS.filter((format) => format.startsWith("v"))).toHaveLength(18);
  });

  it("solo entran de 3 a 20 cruces completos", () => {
    expect([4, 6, 7, 40, 42].map((count) => fittingBracketSize(count, "versus"))).toEqual([null, 6, null, 40, null]);
  });

  it("cada cruce tiene a sus dos participantes desde el principio y no hay campeón", () => {
    const rounds = bracketRounds(items(3), picksOf(["a", "b", "a"]), "versus");
    expect(rounds).toHaveLength(1);
    expect(rounds[0]!.map(({ a, b, winner }) => [a, b, winner])).toEqual([["a0", "b0", "a0"], ["a1", "b1", "b1"], ["a2", "b2", "a2"]]);
    expect(bracketChampion(rounds)).toBeNull();
    expect(nextOpenMatch(bracketRounds(items(3), picksOf(["a", null, "a"]), "versus"))?.slot).toBe(1);
  });

  it("cambiar un cruce no borra ninguno", () => {
    const result = applyPick(items(4), picksOf(["a", "b", "a", "b"]), { round: 1, slot: 0, winner: "b0" }, "versus")!;
    expect(result.removed).toEqual([]);
    expect(result.picks).toHaveLength(4);
    expect(applyPick(items(4), [], { round: 1, slot: 0, winner: "b1" }, "versus")).toBeNull();
    expect(applyPick(items(4), [], { round: 1, slot: 4, winner: "a0" }, "versus")).toBeNull();
  });
});

describe("marcador", () => {
  it("gana quien se lleva más, y un salto no suma", () => {
    const state = versusState(items(5), picksOf(["a", "a", "skip", "b", "a"]));
    expect(state).toMatchObject({ score: { a: 3, b: 1 }, resolved: 5, finished: true, winner: "a", tied: false });
    expect(state.choices[2]).toBe("skip");
  });

  it("con empate falta la pregunta final, y la respuesta no cambia el marcador", () => {
    const picks = picksOf(["a", "b", "skip"]);
    expect(versusState(items(3), picks)).toMatchObject({ tied: true, finished: false, winner: null });
    expect(versusState(items(3), picks, "b")).toMatchObject({ tied: true, finished: true, winner: "b", tieSide: "b", score: { a: 1, b: 1 } });
  });

  it("una respuesta sin empate no vale", () => {
    expect(versusState(items(3), picksOf(["a", "a", "b"]), "b")).toMatchObject({ tieSide: null, winner: "a" });
    expect(versusState(items(3), picksOf(["a", "b", null]), "b")).toMatchObject({ tieSide: null, finished: false });
  });

  it("dice cuándo ya no lo alcanzan", () => {
    const seven: VersusChoice[] = [...Array<VersusChoice>(7).fill("a"), "b", "b", null, null, null];
    expect(versusState(items(12), picksOf(seven)).decided).toBe("a");
    expect(versusState(items(12), picksOf([...Array<VersusChoice>(5).fill("a"), "b", "b"])).decided).toBeNull();
  });
});

describe("comunidad", () => {
  it("gana quien se lleva más cruces; un cruce igualado no es de nadie", () => {
    expect(versusCommunity([{ a: 2, b: 1 }, { a: 3, b: 3 }, { a: 0, b: 9 }, { a: 4, b: 1 }])).toEqual({ score: { a: 2, b: 1 }, votes: { a: 9, b: 14 }, winner: "a", basis: "crossings" });
  });

  it("con los cruces empatados decide el total de votos, y si no, es empate", () => {
    expect(versusCommunity([{ a: 5, b: 1 }, { a: 1, b: 2 }])).toMatchObject({ winner: "a", basis: "votes" });
    expect(versusCommunity([{ a: 2, b: 1 }, { a: 1, b: 2 }])).toMatchObject({ winner: null, basis: null });
  });

  it("los saltos no votan y una partida solo de saltos no es una jugada", () => {
    const order = items(3);
    const { plays, crossings } = versusVotes(3, [{ items: order, picks: picksOf(["a", "skip", "b"]) }, { items: order, picks: picksOf(["skip", "skip", "skip"]) }]);
    expect(plays).toBe(1);
    expect(crossings).toEqual([{ a: 1, b: 0 }, { a: 0, b: 0 }, { a: 0, b: 1 }]);
  });

  it("coincidencias con la mayoría, sin contar lo saltado", () => {
    expect(versusAgreement(["a", "skip", "b"], [{ a: 3, b: 1 }, { a: 3, b: 1 }, { a: 3, b: 1 }])).toEqual({ same: 1, voted: 2 });
    // Un cruce empatado entre la gente no tiene mayoría.
    expect(versusAgreement(["a", "b"], [{ a: 2, b: 2 }, { a: 0, b: 1 }])).toEqual({ same: 1, voted: 1 });
  });
});

describe("alta", () => {
  it("propone fuera interludios, intros y pistas cortas, y no palabras que solo se parecen", () => {
    const reason = (title: string, durationSec: number | null = 200) => versusOutReason({ title, durationSec });
    expect(reason("Be Yourself (Interlude)")).toBe("interlude");
    expect(reason("Interludio")).toBe("interlude");
    expect(reason("Intro")).toBe("intro");
    expect(reason("The Outro")).toBe("outro");
    expect(reason("Skit #2")).toBe("skit");
    expect(reason("Solo (Reprise)", 78)).toBe("short");
    expect(reason("Introspection")).toBeNull();
    expect(reason("Solo", 90)).toBeNull();
    expect(reason("Solo", null)).toBeNull();
    expect(reason("constructor")).toBeNull();
  });

  it("encuentra las canciones que están en los dos", () => {
    expect([...sharedSongs([song("x"), song("y")], [song("y"), song("z")])]).toEqual(["y"]);
  });

  it("el máximo es el lado más corto, hasta 20", () => {
    expect([versusLimit(12, 14), versusLimit(30, 25)]).toEqual([12, 20]);
  });

  it("por fuerza: nota propia, después la de la casa y después el orden", () => {
    const songs = [song("s1"), song("s2", { house: 4 }), song("s3", { own: 3000 }), song("s4", { own: 4500 }), song("s5", { house: 4.5 }), song("s6")];
    expect(arrangeSide(songs, "strength")).toEqual(["s4", "s3", "s5", "s2", "s1", "s6"]);
    expect(arrangeSide(songs, "order")).toEqual(["s1", "s2", "s3", "s4", "s5", "s6"]);
  });

  it("intercambia también con una sin cruce y arma los participantes de a pares", () => {
    const lane = swapSongs(["a1", "a2", "a3", "a4"], 0, 3);
    expect(lane).toEqual(["a4", "a2", "a3", "a1"]);
    expect(swapSongs(lane, 0, 9)).toEqual(lane);
    const seeds = versusSeeds(lane, ["b1", "b2", "b3"], 3);
    expect(seeds).toEqual(["a4", "b1", "a2", "b2", "a3", "b3"]);
    expect(versusLanes(seeds)).toEqual({ a: ["a4", "a2", "a3"], b: ["b1", "b2", "b3"] });
  });
});

describe("código para compartir", () => {
  it("va y vuelve con saltos y desempate", () => {
    const picks = picksOf(["a", "b", "skip"]);
    const code = encodeVersus(items(3), picks, "b");
    expect(code).toBe("1232");
    expect(decodeVersus(items(3), code)).toEqual({ picks, tieSide: "b" });
  });

  it("rechaza lo que no encaja", () => {
    expect(["123", "12345", "1a30", "1233", ""].map((code) => decodeVersus(items(3), code))).toEqual([null, null, null, null, null]);
  });
});

describe("colores", () => {
  it("conserva los de las carátulas si se distinguen", () => {
    const { a, b } = versusPalette("#7a1f2b", "#9cc4e4");
    expect(a.color).toBe("#7a1f2b");
    expect(b.color).toBe("#9cc4e4");
  });

  it("dos carátulas parecidas, dos negras y dos sin color se distinguen igual", () => {
    for (const [x, y] of [["#8fb7d9", "#8db5d8"], ["#000000", "#050505"], [null, null], [null, "#3f6f8f"], ["#c9682f", null]] as const) {
      const { a, b } = versusPalette(x, y);
      expect(colorDistance(a.color, b.color)).toBeGreaterThanOrEqual(MIN_SIDE_DISTANCE);
      for (const tone of [a, b]) expect(contrastRatio(tone.color, tone.ink)).toBeGreaterThanOrEqual(TEXT_CONTRAST);
    }
  });

  it("las reservas se distinguen entre sí lo bastante para que siempre haya una libre", () => {
    const [x, y, z] = VERSUS_RESERVES;
    for (const [p, q] of [[x, y], [y, z], [x, z]] as const) expect(colorDistance(p, q)).toBeGreaterThan(MIN_SIDE_DISTANCE * 2 - 0.12);
  });
});
