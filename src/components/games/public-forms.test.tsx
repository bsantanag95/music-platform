import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/client";
import { renderWithIntl } from "@/test/i18n-test-utils";

// Altas de torneo en vivo y de liga (openspec: redesign-game-creation-forms).

const mocks = vi.hoisted(() => ({ live: vi.fn(), league: vi.fn(), push: vi.fn(), suggest: vi.fn(), resolve: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("@/lib/api/live", () => ({ createLive: mocks.live }));
vi.mock("@/lib/api/leagues", () => ({ createLeague: mocks.league }));
vi.mock("@/lib/api/games", () => ({ resolveGameEntrants: mocks.resolve, suggestGameEntrants: mocks.suggest }));
vi.mock("@/components/quick-actions/use-target-search", () => ({
  useTargetSearch: (_type: string, query: string) => ({ candidates: [], searchable: query.length >= 2, pending: false, failed: false }),
}));

import { LeagueCreateForm } from "@/components/leagues/LeagueCreateForm";
import { LiveCreateForm } from "@/components/live/LiveCreateForm";

const NAMES = ["Ratt", "Dokken", "Warrant", "Poison", "Cinderella", "Tesla"];
const id = (name: string) => `70000000-0000-4000-8000-00000000000${NAMES.indexOf(name) + 1}`;
const press = (name: string | RegExp) => screen.getByRole("button", { name });
const status = () => screen.getByRole("status");
const firstRound = () => [...document.querySelectorAll("[data-preview-match]")].slice(0, 2).map((match) => match.textContent);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.live.mockResolvedValue({ id: "t1" });
  mocks.league.mockResolvedValue({ id: "l1" });
  mocks.resolve.mockResolvedValue([]);
  mocks.suggest.mockResolvedValue(
    NAMES.map((name) => ({ id: id(name), title: name, artistName: null, face: { imageUrl: null, imageCredit: null, initials: name[0], color: "hsl(0 55% 42%)" }, score: null })),
  );
});

async function pick(user: ReturnType<typeof userEvent.setup>, ...names: string[]) {
  for (const name of names) await user.click(await screen.findByRole("button", { name }));
}

describe("alta de un torneo en vivo", () => {
  it("muestra los cruces en el orden elegido, dice qué falta y publica", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LiveCreateForm />);
    expect(screen.getByText("Es público y no se edita después")).toBeInTheDocument();
    await pick(user, "Ratt", "Dokken", "Warrant", "Poison", "Tesla");
    expect(status()).toHaveTextContent("Agrega 3 para llegar a 8, o quita 1 para quedar en 4");
    await user.click(press("Publicar torneo"));
    expect(mocks.live).not.toHaveBeenCalled();

    await user.click(press("Quitar Tesla"));
    expect(firstRound()[0]).toMatch(/Ratt.*Poison/);
    await user.click(press("Bajar Ratt"));
    expect(firstRound()[0]).toMatch(/Dokken.*Poison/);
    expect(status()).toHaveTextContent(/^2 rondas, termina /);
    await user.click(press("Publicar torneo"));
    expect(mocks.live).toHaveBeenCalledWith({
      title: "Torneo de artistas",
      entityType: "artist",
      roundLength: "day",
      startsAt: null,
      entries: ["Dokken", "Ratt", "Warrant", "Poison"].map(id),
    });
    expect(mocks.push).toHaveBeenCalledWith("/live/t1");
  });

  it("pide una fecha dentro de los próximos 14 días", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LiveCreateForm />);
    await pick(user, "Ratt", "Dokken", "Warrant", "Poison");
    await user.click(press("En una fecha"));
    expect(status()).toHaveTextContent("Elige cuándo empieza");
    await user.click(press("Publicar torneo"));
    const date = screen.getByLabelText("Fecha y hora");
    expect(date).toHaveFocus();
    fireEvent.change(date, { target: { value: "2020-01-01T10:00" } });
    expect(status()).toHaveTextContent("El inicio debe caer en los próximos 14 días");
    await user.click(press("Publicar torneo"));
    expect(mocks.live).not.toHaveBeenCalled();
  });

  it("cambiar de tipo vacía lo elegido y propone otro nombre", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LiveCreateForm />);
    await pick(user, "Ratt");
    await user.click(press("Discos"));
    expect(screen.queryByRole("button", { name: "Quitar Ratt" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Nombre" })).toHaveValue("Torneo de discos");
  });
});

describe("alta de una liga", () => {
  it("con dos divisiones lleva a la que está incompleta y muestra quién sube y baja", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LeagueCreateForm />);
    await pick(user, "Ratt", "Dokken", "Warrant", "Poison");
    expect(status()).toHaveTextContent("3 jornadas, lista para empezar");
    await user.click(press("2"));
    expect(status()).toHaveTextContent("Faltan 4 participantes en Segunda");
    await user.click(press("Publicar liga"));
    expect(press("Segunda · 0")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("searchbox")).toHaveFocus();
    const tables = within(screen.getByRole("region", { name: "Así queda" }));
    expect(tables.getAllByText(/baja$/)).toHaveLength(1);
    expect(tables.getAllByText(/sube$/)).toHaveLength(1);
    expect(mocks.league).not.toHaveBeenCalled();
  });

  it("confirma antes de quitar una división con participantes", async () => {
    const user = userEvent.setup();
    renderWithIntl(<LeagueCreateForm />);
    await user.click(press("2"));
    await user.click(press("Segunda · 0"));
    await pick(user, "Ratt");
    await user.click(within(screen.getByRole("group", { name: "Divisiones" })).getByRole("button", { name: "1" }));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByText("Se quitará 1 participante de las divisiones que sobran.")).toBeInTheDocument();
    await user.click(dialog.getByRole("button", { name: "Cancelar" }));
    expect(press("Segunda · 1")).toBeInTheDocument();
    await user.click(within(screen.getByRole("group", { name: "Divisiones" })).getByRole("button", { name: "1" }));
    await user.click(screen.getByRole("button", { name: "Quitar" }));
    expect(screen.queryByRole("button", { name: /^Segunda/ })).not.toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Ratt" })).toBeInTheDocument();
  });

  it("muestra el motivo del servidor y conserva lo elegido", async () => {
    mocks.league.mockRejectedValue(new ApiError("LEAGUE_LIMIT_REACHED", 409, "x"));
    const user = userEvent.setup();
    renderWithIntl(<LeagueCreateForm />);
    await pick(user, "Ratt", "Dokken", "Warrant", "Poison");
    await user.click(press("Diarias"));
    await user.click(press("Publicar liga"));
    expect(mocks.league).toHaveBeenCalledWith(expect.objectContaining({ title: "Liga de artistas", cadence: "daily", promotionSpots: 1, divisions: [["Ratt", "Dokken", "Warrant", "Poison"].map(id)] }));
    await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
    expect(screen.getByRole("alert")).not.toHaveTextContent("No se pudo crear");
    expect(press("Quitar Ratt")).toBeInTheDocument();
  });
});
