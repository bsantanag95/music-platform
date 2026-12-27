import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Página y juego de un cuadro propio (specs bracket-laminas y bracket-groups, redesign-bracket-play): los tres momentos, el juego como
// pantalla aparte, volver a un cruce sin borrar nada, el cuadro para resolver, la siembra por intercambio y quién lo ve. En jsdom las dos
// disposiciones del cuadro conviven: las consultas se acotan a la de rondas.

const mocks = vi.hoisted(() => ({ picks: vi.fn(), seeds: vi.fn(), participants: vi.fn(), reset: vi.fn(), update: vi.fn(), del: vi.fn(), push: vi.fn(), refresh: vi.fn(), createTier: vi.fn(), publish: vi.fn(), withdraw: vi.fn(), deleteOfficial: vi.fn() }));
const router = { push: mocks.push, refresh: mocks.refresh };

vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(window.location.search) }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
  useRouter: () => router,
}));
vi.mock("@/lib/api/laminas", () => ({
  setBracketPicks: mocks.picks,
  setBracketSeeds: mocks.seeds,
  setBracketParticipants: mocks.participants,
  resetBracketPicks: mocks.reset,
  updateBracket: mocks.update,
  deleteLamina: mocks.del,
  createTierList: mocks.createTier,
  publishOfficialBracket: mocks.publish,
  withdrawOfficialBracket: mocks.withdraw,
  deleteOfficialBracket: mocks.deleteOfficial,
}));
vi.mock("@/components/quick-actions/use-target-search", () => ({
  useTargetSearch: (_type: string, query: string) => ({
    candidates: query ? [{ id: "10000000-0000-4000-8000-000000000009", title: "Disco 9", subtitle: "Banda", year: null }] : [],
    searchable: query.length >= 2,
  }),
}));
vi.mock("@/components/share/OwnShareSheet", () => ({ OwnShareButton: () => <button>Compartir</button> }));

import { BracketWorkspace } from "./BracketWorkspace";

// Un id por prueba: lo guardado sin sincronizar se recuerda por cuadro.
let ID = "";
let latest: BracketDetail;
const itemId = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
const item = (n: number, score: { stars: string; detailedScore: number | null } | null = null) => ({
  id: itemId(n),
  position: n,
  seed: n,
  target: { id: `10000000-0000-4000-8000-00000000000${n}`, title: `Disco ${n}`, artistName: "Banda", coverThumbUrl: null },
  score,
  face: { imageUrl: null, imageCredit: null, imageKind: "photo" as const, initials: `D${n}`, color: "#333333" },
  bands: [],
  listen: null,
});
const bracket = (over: Partial<BracketDetail> = {}): BracketDetail => ({
  id: ID,
  kind: "bracket",
  title: "Cuadro de Banda",
  tournamentId: "30000000-0000-4000-8000-000000000001",
  editsListenLinks: false,
  editsParticipants: false,
  official: false,
  withdrawn: false,
  entityType: "release-group",
  instrument: null,
  size: 4,
  layout: "knockout",
    entryOrder: null,
  audience: "private",
  updatedAt: "2026-12-10T00:00:00.000Z",
  // Cruces: 1 contra 4 y 2 contra 3. Solo 3 tiene nota.
  items: [item(1), item(2), item(3, { stars: "5", detailedScore: 95 }), item(4)],
  picks: [],
  versus: null,
  ...over,
});
const pick = (round: number, slot: number, winner: number) => ({ round, slot, winner: itemId(winner), automatic: false });
const won = [pick(1, 0, 1), pick(1, 1, 2), pick(2, 0, 1)];



function open(over: Partial<BracketDetail> = {}, query = "") {
  latest = bracket(over);
  window.history.replaceState(null, "", `/es/me/cards/${ID}${query}`);
  return renderWithIntl(<BracketWorkspace initial={latest} ownerUsername="ana" attribution={<p>Datos de MusicBrainz</p>} />);
}
const rounds = () => within(screen.getByTestId("bracket-rounds"));
const game = () => screen.queryByRole("dialog", { name: "Jugar Cuadro de Banda" });

let run = 0;
beforeEach(() => {
  vi.clearAllMocks();
  ID = `20000000-0000-4000-8000-${String(++run).padStart(12, "0")}`;
  // El servidor confirma lo que llega: aplica las elecciones sobre las que ya había.
  mocks.picks.mockImplementation(async (_id: string, picks: BracketDetail["picks"]) => {
    const current = latest.picks.filter((own) => !picks.some((next) => next.round === own.round && next.slot === own.slot));
    latest = { ...latest, picks: [...current, ...picks] };
    return latest;
  });
});

window.scrollTo = () => {};

describe("la página del cuadro", () => {
  it("sin jugar: «Así quedará el cuadro», la siembra y «Empezar torneo»; quién lo ve, sin compartir", () => {
    open();
    expect(screen.getByRole("heading", { name: "Así quedará el cuadro" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Empezar torneo" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar la siembra" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Compartir" })).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Quién lo ve" })).toBeInTheDocument();
    expect(rounds().queryByRole("button", { name: /Disco/ })).not.toBeInTheDocument();
    expect(game()).not.toBeInTheDocument();
  });

  it("a medias: «Así va el cuadro», cuánto falta y «Continuar torneo»; la siembra ya no se cambia", () => {
    open({ picks: [pick(1, 0, 1)] });
    expect(screen.getByRole("heading", { name: "Así va el cuadro" })).toBeInTheDocument();
    expect(screen.getByText("1 de 3 cruces")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continuar torneo" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Cambiar la siembra" })).not.toBeInTheDocument();
  });

  it("completo: el campeón con su camino, compartir y «Así terminó el cuadro»", () => {
    open({ picks: won });
    expect(screen.getByRole("heading", { name: "Disco 1" })).toBeInTheDocument();
    const path = within(screen.getByRole("list", { name: "A quién le ganó" })).getAllByRole("listitem");
    expect(path.map((entry) => entry.textContent)).toEqual([expect.stringContaining("Disco 2"), expect.stringContaining("Disco 4")]);
    expect(screen.getByRole("button", { name: "Compartir" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Así terminó el cuadro" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /torneo$/ })).not.toBeInTheDocument();
  });

  it("quién lo ve solo cambia al guardar", async () => {
    mocks.update.mockImplementation(async () => bracket({ picks: won, audience: "public" }));
    const user = userEvent.setup();
    open({ picks: won });
    await user.click(screen.getByRole("button", { name: "Todos" }));
    expect(mocks.update).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(mocks.update).toHaveBeenCalledWith(ID, { audience: "public" });
    expect(await screen.findByRole("link", { name: "Ver página" })).toHaveAttribute("href", `/users/ana/cards/${ID}`);
  });

  it("uno visible y sin terminar dice quién lo ve y deja cambiarlo", () => {
    open({ audience: "public" });
    expect(screen.getByRole("group", { name: "Quién lo ve" })).toBeInTheDocument();
    // Lo dice una vez, en «Quién lo ve»: el resumen no lo repite.
    expect(screen.getAllByText(/Lo puede ver cualquiera/)).toHaveLength(1);
  });

  it("uno privado sin terminar deja abrirlo antes de terminarlo, con «Guardar» y sin compartir (show-bracket-audience-always)", async () => {
    mocks.update.mockImplementation(async () => bracket({ audience: "followers" }));
    const user = userEvent.setup();
    open();
    expect(screen.getByRole("button", { name: "Solo yo" })).toHaveAttribute("aria-pressed", "true");
    // Lo dice una vez, en «Quién lo ve»: el resumen no lo repite.
    expect(screen.getAllByText(/Solo lo ves tú\./)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Compartir" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Seguidores" }));
    expect(mocks.update).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Guardar" }));
    expect(mocks.update).toHaveBeenCalledWith(ID, { audience: "followers" });
  });

  it("la siembra se cambia tocando dos participantes y se guarda de una vez", async () => {
    mocks.seeds.mockImplementation(async () => bracket({ items: [item(1), item(3), item(2), item(4)].map((entry, index) => ({ ...entry, seed: index + 1, position: index + 1 })) }));
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: "Cambiar la siembra" }));
    await user.click(rounds().getByRole("button", { name: /Disco 2/ }));
    expect(screen.getByText("Elige con quién cambia de lugar Disco 2.")).toBeInTheDocument();
    await user.click(rounds().getByRole("button", { name: /Disco 3/ }));
    expect(screen.getByText("Disco 2 y Disco 3 cambiaron de lugar.")).toBeInTheDocument();
    expect(mocks.seeds).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Guardar siembra" }));
    expect(mocks.seeds).toHaveBeenCalledWith(ID, [itemId(1), itemId(3), itemId(2), itemId(4)]);
    expect(await screen.findByText("Siembra guardada.")).toBeInTheDocument();
  });

  it("cancelar la siembra descarta los cambios", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: "Cambiar la siembra" }));
    await user.click(rounds().getByRole("button", { name: /Disco 1/ }));
    await user.click(rounds().getByRole("button", { name: /Disco 4/ }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(mocks.seeds).not.toHaveBeenCalled();
    expect(rounds().getAllByRole("listitem")[0]).toHaveTextContent(/Disco 1.*1.*Disco 4.*4/);
  });

  it("«Volver a empezar» pide confirmación", async () => {
    mocks.reset.mockImplementation(async () => bracket());
    const user = userEvent.setup();
    open({ picks: won });
    await user.click(screen.getByRole("button", { name: "Volver a empezar" }));
    expect(mocks.reset).not.toHaveBeenCalled();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Volver a empezar" }));
    expect(await screen.findByRole("button", { name: "Empezar torneo" })).toBeInTheDocument();
  });

  it("completo, arma una tier list con los mismos participantes y abre su editor", async () => {
    mocks.createTier.mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ id: "t1" });
    const toTier = { name: "Ordénalos en una tier list" };
    const user = userEvent.setup();
    open({ picks: won });
    await user.click(screen.getByRole("button", toTier));
    expect(await screen.findByText("No se pudo armar la tier list. Inténtalo de nuevo.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", toTier));
    expect(mocks.createTier).toHaveBeenLastCalledWith({
      title: "Cuadro de Banda",
      entityType: "release-group",
      instrument: null,
      source: { type: "picked", targetIds: [1, 2, 3, 4].map((n) => item(n).target.id) },
    });
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/me/cards/t1"));
  });

  // add-tier-list-kinds: un cuadro de artistas arma una de artistas; uno de músicos, una de músicos del mismo instrumento.
  it("uno de músicos arma una tier list de músicos del mismo instrumento", async () => {
    mocks.createTier.mockResolvedValue({ id: "t2" });
    open({ picks: won, entityType: "artist", instrument: "drums" });
    await userEvent.click(screen.getByRole("button", { name: "Ordénalos en una tier list" }));
    expect(mocks.createTier).toHaveBeenLastCalledWith(expect.objectContaining({ entityType: "artist", instrument: "drums" }));
  });
});

describe("un torneo oficial (add-official-tournaments)", () => {
  it("sin publicar: dice que es oficial, no se juega y ofrece publicar; siembra y participantes siguen", () => {
    open({ official: true, editsParticipants: true });
    expect(screen.getByText("Torneo oficial")).toBeInTheDocument();
    expect(screen.getByText(/Sin publicar/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publicar" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Empezar torneo" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Eliminar cuadro" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "Quién lo ve" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cambiar la siembra" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Editar participantes" })).toBeInTheDocument();
  });

  it("publicar lo pasa a publicado: enlaza a su página y ofrece retirar", async () => {
    mocks.publish.mockImplementation(async () => ({ ...latest, audience: "public" }));
    const user = userEvent.setup();
    open({ official: true });
    await user.click(screen.getByRole("button", { name: "Publicar" }));
    expect(mocks.publish).toHaveBeenCalledWith(ID);
    expect(await screen.findByRole("button", { name: "Retirar" })).toBeEnabled();
    expect(screen.getByRole("link", { name: "Ver la página del torneo" })).toHaveAttribute("href", `/tournaments/${latest.tournamentId}`);
    expect(screen.queryByRole("button", { name: "Publicar" })).not.toBeInTheDocument();
  });

  it("retirar pide confirmación y no toca nada hasta confirmar", async () => {
    mocks.withdraw.mockImplementation(async () => ({ ...latest, audience: "private", withdrawn: true }));
    const user = userEvent.setup();
    open({ official: true, audience: "public" });
    await user.click(screen.getByRole("button", { name: "Retirar" }));
    expect(mocks.withdraw).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "¿Retirar el torneo oficial?" });
    await user.click(within(dialog).getByRole("button", { name: "Retirar" }));
    expect(mocks.withdraw).toHaveBeenCalledWith(ID);
    expect(await screen.findByRole("button", { name: "Publicar" })).toBeInTheDocument();
    // Retirado no es «sin publicar»: lo dice, y que se puede volver a publicar.
    expect(screen.getByText(/^Retirado: no se lista/)).toBeInTheDocument();
    expect(screen.queryByText(/Sin publicar/)).not.toBeInTheDocument();
  });

  it("sin publicar ofrece borrar, pide confirmación y vuelve a /admin (add-official-tournament-delete)", async () => {
    mocks.deleteOfficial.mockResolvedValue(null);
    const user = userEvent.setup();
    open({ official: true });
    expect(screen.getByText(/Solo se puede borrar si nadie lo jugó/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Borrar torneo" }));
    expect(mocks.deleteOfficial).not.toHaveBeenCalled();
    const dialog = screen.getByRole("dialog", { name: "¿Borrar el torneo oficial?" });
    await user.click(within(dialog).getByRole("button", { name: "Borrar torneo" }));
    expect(mocks.deleteOfficial).toHaveBeenCalledWith(ID);
    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/admin"));
  });

  it("si ya lo jugaron, lo dice y no se va de la página", async () => {
    mocks.deleteOfficial.mockRejectedValue(new ApiError("OFFICIAL_TOURNAMENT_PLAYED", 409, "jugado"));
    const user = userEvent.setup();
    open({ official: true });
    await user.click(screen.getByRole("button", { name: "Borrar torneo" }));
    await user.click(within(screen.getByRole("dialog", { name: "¿Borrar el torneo oficial?" })).getByRole("button", { name: "Borrar torneo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/otras personas ya tienen su cuadro/);
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("publicado no ofrece borrar: primero se retira", () => {
    open({ official: true, audience: "public" });
    expect(screen.queryByRole("button", { name: "Borrar torneo" })).not.toBeInTheDocument();
  });

  it("mientras se cambia la siembra, publicar espera", async () => {
    const user = userEvent.setup();
    open({ official: true });
    await user.click(screen.getByRole("button", { name: "Cambiar la siembra" }));
    expect(screen.getByRole("button", { name: "Publicar" })).toBeDisabled();
  });

  it("un cuadro propio no muestra nada de oficial", () => {
    open();
    expect(screen.queryByText("Torneo oficial")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Publicar" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Eliminar cuadro" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Empezar torneo" })).toBeInTheDocument();
  });
});

describe("jugar el cuadro", () => {
  it("«Empezar torneo» abre otra pantalla con el primer duelo, en la misma ruta, y salir vuelve a la página", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: "Empezar torneo" }));
    expect(game()).toBeInTheDocument();
    expect(window.location.search).toBe("?view=play");
    expect(screen.queryByRole("heading", { name: "Así quedará el cuadro" })).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Semifinales · cruce 1 de 2" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Elige a Disco 1" })).toHaveFocus();
    expect(screen.getByText("Datos de MusicBrainz")).toBeInTheDocument();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(game()).not.toBeInTheDocument());
    await waitFor(() => expect(window.location.search).toBe(""));
    expect(screen.getByRole("button", { name: "Empezar torneo" })).toHaveFocus();
  });

  it("«Atrás» del navegador sale del juego y recargar vuelve a él", () => {
    open({}, "?view=play");
    expect(game()).toBeInTheDocument();
    act(() => {
      window.history.replaceState(null, "", `/es/me/cards/${ID}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(game()).not.toBeInTheDocument();
  });

  it("se elige con las flechas, se anuncia y entra el cruce siguiente", async () => {
    const user = userEvent.setup();
    open({}, "?view=play");
    await user.keyboard("{ArrowRight}");
    expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 1, slot: 0, winner: itemId(4), automatic: false }]);
    expect(screen.getByText("Elegiste a Disco 4.")).toBeInTheDocument();
    // Mientras se guarda, otro toque no elige.
    await user.keyboard("{ArrowRight}");
    expect(mocks.picks).toHaveBeenCalledTimes(1);
    // El foco llega en un efecto posterior al cambio de cruce: se espera el foco, no solo el botón.
    await waitFor(() => expect(screen.getByRole("button", { name: "Elige a Disco 2" })).toHaveFocus());
  });

  it("entre rondas muestra quiénes pasan; al decidir la final vuelve a la página con el campeón", async () => {
    const user = userEvent.setup();
    open({ picks: [pick(1, 0, 1)] }, "?view=play");
    await user.click(screen.getByRole("button", { name: "Elige a Disco 2" }));
    expect(await screen.findByRole("heading", { name: "Solo quedan dos" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Jugar la final" }));
    await user.click(screen.getByRole("button", { name: "Elige a Disco 2" }));
    expect(await screen.findByText("Campeón de Cuadro de Banda")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Disco 2" })).toHaveFocus();
  });

  it("«Cruce anterior» no borra nada: dejar el mismo ganador sigue sin guardar; otro lo guarda", async () => {
    const user = userEvent.setup();
    open({ picks: [pick(1, 0, 1)] }, "?view=play");
    await user.keyboard("z");
    const chosen = screen.getByRole("button", { name: "Disco 1, elegido" });
    expect(chosen).toHaveAttribute("aria-pressed", "true");
    expect(mocks.picks).not.toHaveBeenCalled();
    await user.click(chosen);
    expect(screen.getByRole("button", { name: "Elige a Disco 2" })).toBeInTheDocument();
    expect(mocks.picks).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /Cruce anterior/ }));
    await user.click(screen.getByRole("button", { name: "Elige a Disco 4" }));
    expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 1, slot: 0, winner: itemId(4), automatic: false }]);
  });

  it("volver a montar la página con los datos de antes de jugar muestra lo guardado y pide los nuevos", async () => {
    const user = userEvent.setup();
    const view = open({}, "?view=play");
    await user.click(screen.getByRole("button", { name: "Elige a Disco 1" }));
    await screen.findByRole("button", { name: "Elige a Disco 2" });
    view.unmount();
    mocks.refresh.mockClear();
    open();
    expect(screen.getByRole("heading", { name: "Así va el cuadro" })).toBeInTheDocument();
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("si el servidor rechaza la elección, sigue en el mismo cruce y lo dice", async () => {
    mocks.picks.mockRejectedValueOnce(new Error("x"));
    const user = userEvent.setup();
    open({}, "?view=play");
    await user.click(screen.getByRole("button", { name: "Elige a Disco 4" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
    expect(await screen.findByRole("button", { name: "Elige a Disco 4" })).toHaveAttribute("aria-pressed", "false");
  });

  it("«Resolver por mis notas» elige por la nota y no cuenta como voto", async () => {
    const user = userEvent.setup();
    open({ picks: [pick(1, 0, 1)] }, "?view=play");
    await user.click(screen.getByRole("button", { name: "Resolver por mis notas" }));
    expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 1, slot: 1, winner: itemId(3), automatic: true }]);
  });

  it("el cuadro es la segunda forma de resolver: cualquier cruce definido, o la ronda entera por notas", async () => {
    const user = userEvent.setup();
    open({}, "?view=play");
    await user.click(screen.getByRole("button", { name: "Cuadro" }));
    await user.click(rounds().getByRole("button", { name: /Disco 2/ }));
    expect(mocks.picks).toHaveBeenLastCalledWith(ID, [{ round: 1, slot: 1, winner: itemId(2), automatic: false }]);
    await waitFor(() => expect(screen.getByRole("button", { name: "Resolver la ronda por mis notas" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Resolver la ronda por mis notas" }));
    expect(mocks.picks).toHaveBeenLastCalledWith(ID, [{ round: 1, slot: 0, winner: itemId(1), automatic: true }]);
  });

  it("mientras se guarda lo resuelto por notas, Duelo y Cuadro esperan: el toque no se pierde", async () => {
    let release: () => void = () => {};
    const user = userEvent.setup();
    open({}, "?view=play");
    await user.click(screen.getByRole("button", { name: "Cuadro" }));
    const saving = mocks.picks.getMockImplementation()!;
    mocks.picks.mockImplementationOnce((...args: Parameters<typeof saving>) => new Promise((resolve) => (release = () => resolve(saving(...args)))));
    await user.click(screen.getByRole("button", { name: "Resolver la ronda por mis notas" }));
    expect(screen.getByRole("button", { name: "Duelo" })).toBeDisabled();
    release();
    await waitFor(() => expect(screen.getByRole("button", { name: "Duelo" })).toBeEnabled());
    await user.click(screen.getByRole("button", { name: "Duelo" }));
    expect(screen.getByRole("button", { name: "Duelo" })).toHaveAttribute("aria-pressed", "true");
  });

  it("cambiar un resultado avisa cuántas elecciones se borran; con el aviso abierto, Escape no sale del juego", async () => {
    const user = userEvent.setup();
    open({ picks: won });
    await user.click(screen.getByRole("button", { name: "Cambiar un resultado" }));
    await user.click(rounds().getByRole("button", { name: "Semifinales" }));
    await user.click(rounds().getByRole("button", { name: /Disco 4/ }));
    expect(screen.getByText("Se borra 1 elección posterior que dependía de ella.")).toBeInTheDocument();
    fireEvent.keyDown(document.body, { key: "Escape" });
    expect(game()).toBeInTheDocument();
    expect(mocks.picks).not.toHaveBeenCalled();
    if (!screen.queryByRole("button", { name: "Cambiar" })) await user.click(rounds().getByRole("button", { name: /Disco 4/ }));
    await user.click(screen.getByRole("button", { name: "Cambiar" }));
    await waitFor(() => expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 1, slot: 0, winner: itemId(4), automatic: false }]));
  });

  it("escuchar no elige ni sale del juego: ni las flechas, ni Escape, ni escribir un reporte (spec listen-links)", async () => {
    const user = userEvent.setup();
    const link = { id: "40000000-0000-4000-8000-000000000001", provider: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } as const;
    open({ items: [{ ...item(1), listen: link }, item(2), item(3), item(4)] }, "?view=play");
    await user.click(screen.getByRole("button", { name: "Escuchar: Disco 1" }));
    expect(screen.getByRole("link", { name: "Escuchar en YouTube" })).toHaveAttribute("href", link.url);
    await user.keyboard("{ArrowDown}{ArrowRight}");
    expect(screen.getByRole("link", { name: "Buscar en Spotify" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(game()).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Escuchar: Disco 1" })).toHaveFocus();
    await user.keyboard("{ArrowRight}{Enter}");
    await user.click(screen.getByRole("button", { name: "Reportar enlace" }));
    await user.type(screen.getByRole("textbox"), "zzz");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(game()).toBeInTheDocument();
    expect(mocks.picks).not.toHaveBeenCalled();
    // Cerrado el menú, Escape vuelve a ser del juego.
    await user.keyboard("{Escape}");
    expect(game()).not.toBeInTheDocument();
  });

  it("solo quien creó el torneo ve «Enlaces para escuchar»", () => {
    open();
    expect(screen.queryByText("Enlaces para escuchar")).not.toBeInTheDocument();
    open({ editsListenLinks: true });
    expect(screen.getByText("Enlaces para escuchar")).toBeInTheDocument();
  });

  it("grupos: un duelo a la vez, se resuelve por grupo en el cuadro y la eliminación espera", async () => {
    // Grupo A = siembras 1, 4, 5, 8; grupo B = 2, 3, 6, 7.
    const user = userEvent.setup();
    open({ size: 8, layout: "groups", items: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => item(n)) }, "?view=play");
    expect(screen.getByRole("heading", { name: "Grupo A" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Grupo A · duelo 1 de 6" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cuadro" }));
    expect(screen.getByText("La eliminación empieza cuando todos los grupos estén decididos.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Resolver el grupo por mis notas" }));
    await waitFor(() => expect(mocks.picks).toHaveBeenCalledTimes(1));
    const sent = mocks.picks.mock.calls[0]![1] as BracketDetail["picks"];
    expect(sent).toHaveLength(6);
    expect(sent.every((own) => own.round === 0 && own.slot < 6 && own.automatic)).toBe(true);
    await waitFor(() => expect(screen.getByRole("table", { name: "Grupo A" })).toHaveTextContent("Pasa"));
    await user.click(screen.getByRole("button", { name: "Duelo" }));
    expect(screen.getByRole("heading", { name: "Grupo B" })).toBeInTheDocument();
  });

  it("de músicos: se ven sus bandas y nada se resuelve por notas", async () => {
    const user = userEvent.setup();
    const musicians = [1, 2, 3, 4].map((n) => ({ ...item(n), bands: n === 1 ? ["Queen", "Smile"] : [], target: { ...item(n).target, title: `Músico ${n}`, artistName: null } }));
    open({ entityType: "artist", instrument: "guitar", items: musicians }, "?view=play");
    const first = screen.getByRole("button", { name: "Elige a Músico 1" });
    expect(first).toHaveTextContent("Siembra 1 · Queen · Smile");
    expect(screen.queryByRole("button", { name: "Resolver por mis notas" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Cuadro" }));
    expect(screen.queryByRole("button", { name: "Resolver la ronda por mis notas" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Duelo" }));
    await user.click(screen.getByRole("button", { name: "No conozco a ninguno" }));
    await waitFor(() => expect(mocks.picks).toHaveBeenCalledWith(ID, [{ round: 1, slot: 0, winner: itemId(1), automatic: true }]));
  });

  it("de músicos: la página dice el instrumento", () => {
    open({ entityType: "artist", instrument: "drums" });
    expect(screen.getByText(/^4 bateristas, eliminación directa/)).toBeInTheDocument();
  });
});

// Pases directos y participantes antes de jugar (openspec: add-bracket-byes).
describe("pases directos y participantes", () => {
  beforeEach(() => {
    ID = crypto.randomUUID();
    vi.clearAllMocks();
  });

  it("5 discos: cuadro de 8 con tres pases directos, sin contar como jugado", () => {
    open({ size: 8, items: [1, 2, 3, 4, 5].map((n) => item(n)) });
    expect(screen.getByRole("heading", { name: "Así quedará el cuadro" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Empezar torneo" })).toBeInTheDocument();
    expect(rounds().getAllByText("Pase directo")).toHaveLength(3);
  });

  it("solo con permiso se ofrece «Editar participantes»", () => {
    open();
    expect(screen.queryByRole("button", { name: "Editar participantes" })).not.toBeInTheDocument();
  });

  it("quita uno y reemplaza otro: guarda los ids del catálogo en orden de siembra", async () => {
    const user = userEvent.setup();
    open({ editsParticipants: true, size: 8, items: [1, 2, 3, 4, 5].map((n) => item(n)) });
    mocks.participants.mockImplementation(async (_id: string, targetIds: string[]) => bracket({ items: targetIds.slice(0, 4).map((_, index) => item(index + 1)) }));
    await user.click(screen.getByRole("button", { name: "Editar participantes" }));
    expect(screen.getByText("5 elegidos · cuadro de 8 con 3 pases directos")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Quitar a Disco 5" }));
    expect(screen.getByText("4 elegidos · cuadro de 4")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Reemplazar a Disco 2" }));
    await user.type(screen.getByRole("searchbox", { name: "¿Quién entra en lugar de Disco 2?" }), "disco");
    await user.click(screen.getByRole("button", { name: /Disco 9/ }));
    await user.click(screen.getByRole("button", { name: "Guardar participantes" }));
    const target = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
    expect(mocks.participants).toHaveBeenCalledWith(ID, [target(1), target(9), target(3), target(4)]);
    expect(await screen.findByText("Participantes guardados.")).toBeInTheDocument();
  });
});
