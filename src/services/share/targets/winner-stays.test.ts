// @vitest-environment node
import { describe, expect, it } from "vitest";
import { winnerStaysCard } from "./winner-stays";

// Imagen de «El que gana sigue» (openspec: add-winner-stays-format, D11): una sola foto o carátula, con su crédito.

const entrant = (n: number, over: Record<string, unknown> = {}) => ({
  id: `i${n}`,
  name: `Diva ${n}`,
  face: { imageUrl: `https://img/${n}.jpg`, imageCredit: { author: `Autor ${n}`, license: "CC BY 4.0", sourceUrl: null, licenseUrl: null }, imageKind: "photo" as const, initials: "D", color: "#333333", ...over },
});
const pick = (round: number, winner: number, automatic = false) => ({ round, slot: 0, winner: `i${winner}`, automatic });

describe("winnerStaysCard", () => {
  it("el campeón con su foto y su crédito, y la mejor racha si es de otro", () => {
    const { card, credits } = winnerStaysCard([1, 2, 3, 4].map((n) => entrant(n)), [pick(1, 1), pick(2, 1), pick(3, 4)], "es", "Ana · @ana");
    expect(card).toMatchObject({ name: "Diva 4", label: "Quedó en pie", side: { image: { url: "https://img/4.jpg" }, imageKind: "photo" } });
    expect(card.lines).toEqual(["Entró al final y ganó el último duelo.", "La mejor racha fue de Diva 1, con 2."]);
    expect(credits).toEqual(["Foto: Autor 4 · CC BY 4.0"]);
  });

  it("con carátula, el crédito de las carátulas; sin imagen, ninguno", () => {
    const picks = [pick(1, 1), pick(2, 1), pick(3, 1)];
    const cover = winnerStaysCard([1, 2, 3, 4].map((n) => entrant(n, { imageKind: "cover", imageCredit: null })), picks, "es", "x");
    expect(cover.credits).toEqual(["Carátulas: Cover Art Archive"]);
    expect(cover.card.lines).toEqual(["Ganó 3 seguidos y nadie pudo sacarle el puesto."]);
    expect(winnerStaysCard([1, 2, 3, 4].map((n) => entrant(n, { imageUrl: null, imageCredit: null })), picks, "es", "x").credits).toEqual([]);
  });

  it("a medias no muestra a nadie; sin saber qué se eligió a mano, no habla de rachas", () => {
    const entrants = [1, 2, 3, 4].map((n) => entrant(n));
    expect(winnerStaysCard(entrants, [pick(1, 1)], "es", "x")).toEqual({ card: { byline: "x", label: "En juego", name: null, side: null, lines: [] }, credits: [] });
    expect(winnerStaysCard(entrants, [pick(1, 1), pick(2, 1), pick(3, 1)], "es", "x", { runs: false }).card.lines).toEqual([]);
  });
});
