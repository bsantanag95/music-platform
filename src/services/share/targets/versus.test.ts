// @vitest-environment node
import { describe, expect, it } from "vitest";
import { encodeVersus, versusCommunity } from "@/lib/brackets/versus";
import type { TournamentPage } from "@/services/tournaments/tournaments";
import type { VersusSides } from "@/services/tournaments/versus";
import { versusGameCard, versusTournamentTarget } from "./versus";

// Imagen de «Canción por canción» (openspec: add-versus-albums): solo texto y color, sin carátulas ni video.

const side = (name: string) => ({ id: name, name, artistName: "Banda", href: "/x", imageUrl: "https://img/x.jpg", imageCredit: null, initials: "X", color: "#111111", ink: "#eeeeee" });
const sides = { mode: "albumSongs", a: side("Uno"), b: side("Dos") } as unknown as VersusSides;
const songs = Array.from({ length: 8 }, (_, index) => ({ id: `s${index}`, name: `${index % 2 ? "B" : "A"}${(index >> 1) + 1}` }));
const ids = songs.map((song) => song.id);
const votes = (code: string) => [...code].map((choice, slot) => ({ round: 1, slot, winner: `s${slot * 2 + (choice === "b" ? 1 : 0)}`, automatic: choice === "-" }));
const page = (over: object = {}) => ({ id: "t1", title: "Uno contra Dos", plays: 4, entries: songs, versus: { ...sides, community: null }, ...over }) as unknown as TournamentPage;

describe("versusGameCard", () => {
  it("quién ganó, el marcador y las canciones que le dieron el triunfo", () => {
    expect(versusGameCard(sides, songs, votes("abaa"), null, "es", "@ana")).toEqual({
      byline: "@ana",
      label: "Gana Uno",
      winner: "a",
      songs: ["A1", "A3", "A4"],
      a: { name: "Uno", artist: "Banda", score: 3, color: "#111111", ink: "#eeeeee" },
      b: { name: "Dos", artist: "Banda", score: 1, color: "#111111", ink: "#eeeeee" },
    });
  });

  it("el empate se dice, con quién se quedó; sin terminar no hay ganador", () => {
    expect(versusGameCard(sides, songs, votes("ab-" + "-"), "b", "es", "x")).toMatchObject({ winner: "b", label: "Empate. Se queda con Dos", songs: ["B2"] });
    expect(versusGameCard(sides, songs, votes("ab"), null, "es", "x")).toMatchObject({ winner: null, songs: [] });
  });
});

describe("versusTournamentTarget", () => {
  it("entre artistas con sus discos enteros se llama «Disco por disco» (add-versus-artists)", () => {
    const whole = { ...sides, mode: "artistAlbums" } as VersusSides;
    const target = versusTournamentTarget(page({ versus: { ...whole, community: null } }), whole, null, "es")!;
    expect(target.card.kicker).toBe("Disco por disco");
    expect(target.card.versus!.label).toBe("¿Quién gana, disco por disco?");
    expect(versusTournamentTarget(page(), sides, null, "es")!.card.kicker).toBe("Canción por canción");
  });

  it("antes de tener resultado no adelanta nada", () => {
    const target = versusTournamentTarget(page(), sides, null, "es")!;
    expect(target.card.versus).toMatchObject({ winner: null, songs: [], a: { score: null }, b: { score: null } });
    expect(target.card.credits).toEqual([]);
    expect(target).not.toHaveProperty("video");
  });

  it("con resultado, las canciones que ganaron por más diferencia", () => {
    const crossings = [{ a: 3, b: 1 }, { a: 4, b: 0 }, { a: 1, b: 3 }, { a: 2, b: 2 }];
    const target = versusTournamentTarget(page({ versus: { ...sides, community: { ...versusCommunity(crossings), crossings } } }), sides, null, "es")!;
    expect(target.card.versus).toMatchObject({ winner: "a", songs: ["A2", "A1"], a: { score: 2 }, b: { score: 1 } });
  });

  it("la partida jugada sin cuenta viaja en el código, con su desempate; a medias o ajeno no hay imagen", () => {
    const code = encodeVersus(ids, votes("abab"), "b");
    const target = versusTournamentTarget(page(), sides, code, "es")!;
    expect(target.ref).toBe(`t1.${code}`);
    expect(target.card.versus).toMatchObject({ winner: "b", a: { score: 2 }, b: { score: 2 } });
    expect(versusTournamentTarget(page(), sides, encodeVersus(ids, votes("ab"), null), "es")).toBeNull();
    expect(versusTournamentTarget(page(), sides, "99999", "es")).toBeNull();
  });
});
