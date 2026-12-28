import { createTranslator } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { MyGame } from "@/services/play/my-games";
import type { DuelSideView } from "@/services/duels/duels";
import duels from "../../../messages/es/duels.json";
import laminas from "../../../messages/es/laminas.json";
import { creditedFaces, ProfileGameCard, shownFaces, type ProfileGameTexts } from "./ProfileGameCard";

// Tarjeta de un juego en el perfil (openspec: redesign-profile-tournaments, spec profile-tournaments).

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const messages = { duels, laminas };
const texts = {
  t: createTranslator({ locale: "es", messages, namespace: "duels.games" }),
  tLamina: createTranslator({ locale: "es", messages, namespace: "laminas" }),
  format: { dateTime: (date: Date) => date.toISOString().slice(0, 10) },
} as unknown as ProfileGameTexts;

const side = (name: string, credit = false): DuelSideView => ({
  id: `id-${name}`,
  name,
  artistName: null,
  href: `/artist/${name}`,
  imageUrl: null,
  imageCredit: credit ? { author: `Autor de ${name}`, license: "CC BY 4.0", sourceUrl: null, licenseUrl: null } : null,
  imageKind: "photo",
  initials: name.slice(0, 2).toUpperCase(),
  color: "#335",
});
const faces = ["Dokken", "Ratt", "Poison", "Warrant"].map((name) => side(name));
const bracket = (over: Partial<Extract<MyGame, { kind: "bracket" }>> = {}): MyGame => ({
  kind: "bracket",
  layout: "knockout",
  id: "b1",
  title: "Glam Metal Bands",
  entityType: "artist",
  audience: "followers",
  hidden: false,
  instrument: null,
  size: 16,
  remaining: 0,
  champion: null,
  versus: null,
  faces,
  ...over,
});
const calendar = (state: "open" | "upcoming" | "finished") => ({ state, participants: 8, startsAt: "2026-12-20T00:00:00.000Z", closesAt: "2026-12-21T00:00:00.000Z" });

function show(game: MyGame, own = false) {
  const { container } = renderWithIntl(<ProfileGameCard game={game} username="ana" own={own} texts={texts} />);
  const card = container.querySelector<HTMLElement>("[data-game]")!;
  return { text: card.textContent ?? "", href: card.getAttribute("href"), links: container.querySelectorAll("a").length };
}

describe("ProfileGameCard", () => {
  it("un cuadro completo: el campeón sobre la imagen, un solo enlace a la página del cuadro", () => {
    const card = show(bracket({ champion: side("Mötley Crüe") }));
    expect(card.text).toContain("Campeón: Mötley Crüe");
    expect(card.text).toContain("16 artistas");
    expect(card.href).toBe("/users/ana/cards/b1");
    expect(card.links).toBe(1);
  });

  it("un cuadro sin terminar dice cuántos cruces faltan y muestra cuatro caras", () => {
    const game = bracket({ remaining: 5 });
    expect(show(game).text).toContain("Faltan 5 cruces");
    expect(shownFaces(game)).toHaveLength(4);
  });

  it("la audiencia de un cuadro solo la ve la dueña", () => {
    expect(show(bracket(), true).text).toContain("Seguidores");
    expect(show(bracket()).text).not.toContain("Seguidores");
  });

  it("un torneo en vivo abierto dice «Se vota ahora» y lleva a su página", () => {
    const card = show({ kind: "live", id: "l1", title: "Rock 2000", entityType: "artist", hidden: false, calendar: calendar("open"), champion: null, versus: null, faces });
    expect(card.text).toContain("Se vota ahora");
    expect(card.href).toBe("/live/l1");
  });

  it("un «Canción por canción» en vivo muestra sus dos lados y, al cierre, el marcador", () => {
    const versus = { sideType: "release-group" as const, crossings: 12, score: null, winnerSide: null };
    const game: MyGame = { kind: "live", id: "l2", title: "Brat o Crash", entityType: "recording", hidden: false, calendar: { ...calendar("open"), participants: null }, champion: null, versus, faces: [side("Brat"), side("Crash")] };
    expect(show(game).text).toContain("VS");
    expect(show(game).text).toContain("12 cruces");
    const closed: MyGame = { ...game, calendar: calendar("finished"), champion: side("Brat"), versus: { ...versus, score: { a: 7, b: 5 }, winnerSide: "a" } };
    expect(show(closed).text).toContain("Gana Brat, 7 a 5");
    expect(shownFaces(closed).map((face) => face.name)).toEqual(["Brat"]);
  });

  it("una liga con jornada abierta dice «Se vota ahora»; oculta, la ve su dueña marcada y sin enlace", () => {
    const league: MyGame = { kind: "league", id: "g1", title: "Liga Indie", entityType: "release-group", hidden: false, season: 2, finished: false, matchday: { number: 3, total: 9 }, faces };
    expect(show(league).href).toBe("/leagues/g1");
    expect(show(league).text).toContain("Se vota ahora");
    const hidden = show({ ...league, hidden: true }, true);
    expect(hidden.href).toBeNull();
    expect(hidden.text).toContain("Oculta por moderación");
  });

  it("un duelo muestra sus dos lados con «VS» y sus votos", () => {
    const game: MyGame = { kind: "duel", id: "d1", entityType: "artist", a: side("Blur"), b: side("Oasis"), votes: 12 };
    const card = show(game);
    expect(card.text).toContain("Blur o Oasis");
    expect(card.text).toContain("VS");
    expect(card.text).toContain("12 votos");
    expect(card.href).toBe("/duels/d1");
    expect(shownFaces(game).map((face) => face.name)).toEqual(["Blur", "Oasis"]);
  });

  it("los créditos son los de las fotos que se ven", () => {
    const games = [bracket({ champion: side("Dio", true) }), bracket({ id: "b2", faces: [side("Ratt", true), side("Kix", true)] })];
    expect(creditedFaces(games).map((face) => face.name)).toEqual(["Dio", "Ratt", "Kix"]);
  });
});

describe("ProfileGameCard, cuadro de músicos", () => {
  it("dice el instrumento una sola vez", () => {
    const text = show(bracket({ instrument: "guitar", size: 32 })).text;
    expect(text).toContain("32 guitarristas");
    expect(text).not.toContain("32 artistas");
  });
});
