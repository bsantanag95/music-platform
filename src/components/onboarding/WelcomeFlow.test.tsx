import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { act, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToStaticMarkup } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { renderWithIntl } from "@/test/i18n-test-utils";
import onboardingEs from "../../../messages/es/onboarding.json";
import { useWelcomeClosed } from "@/lib/welcome-exit";
import { WelcomeFlow } from "./WelcomeFlow";

const mocks = vi.hoisted(() => ({
  searchAlbums: vi.fn(),
  searchSongs: vi.fn(),
  searchArtists: vi.fn(),
  getSearchSuggestions: vi.fn(),
  followArtist: vi.fn(),
  unfollowArtist: vi.fn(),
  createListenEntry: vi.fn(),
  deleteListenEntry: vi.fn(),
  completeOnboarding: vi.fn(),
  getSuggestedArtists: vi.fn(),
  toggleWantToListen: vi.fn(),
  removeFromWantToListen: vi.fn(),
  toggleFavorite: vi.fn(),
  removeFavorite: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}));
vi.mock("@/lib/api/catalog", () => ({
  searchAlbums: mocks.searchAlbums,
  searchSongs: mocks.searchSongs,
  searchArtists: mocks.searchArtists,
  getSearchSuggestions: mocks.getSearchSuggestions,
  followArtist: mocks.followArtist,
  unfollowArtist: mocks.unfollowArtist,
}));
vi.mock("@/lib/api/diary", () => ({
  createListenEntry: mocks.createListenEntry,
  deleteListenEntry: mocks.deleteListenEntry,
}));
vi.mock("@/lib/api/want-to-listen", () => ({
  toggleWantToListen: mocks.toggleWantToListen,
  removeFromWantToListen: mocks.removeFromWantToListen,
}));
vi.mock("@/lib/api/onboarding", () => ({
  completeOnboarding: mocks.completeOnboarding,
  getSuggestedArtists: mocks.getSuggestedArtists,
}));
vi.mock("@/lib/api/favorites", () => ({ toggleFavorite: mocks.toggleFavorite, removeFavorite: mocks.removeFavorite }));
vi.mock("@/i18n/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
  Link: ({ href, children, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/LazyCoverImage", () => ({ LazyCoverImage: () => null }));

const inRainbowsId = "a1b2c3d4-0000-4000-8000-000000000090";
const radioheadId = "a1b2c3d4-0000-4000-8000-000000000091";

const albumResponse = {
  type: "album" as const,
  remoteFailed: false,
  total: 1,
  nextOffset: null,
  refine: null,
  results: [
    {
      kind: "release-group" as const,
      id: inRainbowsId,
      mbid: null,
      title: "In Rainbows",
      artistName: "Radiohead",
      category: "studio" as const,
      year: 2007,
      cached: true,
    },
  ],
};

const artistResponse = {
  type: "artist" as const,
  remoteFailed: false,
  results: [
    {
      kind: "artist" as const,
      id: radioheadId,
      mbid: null,
      name: "Radiohead",
      disambiguation: "rock británico",
      artistType: "group" as const,
      country: null,
      cached: true,
      exact: false,
    },
  ],
};

function renderFlow(props: Partial<Parameters<typeof WelcomeFlow>[0]> = {}) {
  return renderWithIntl(
    <WelcomeFlow userId="user-1" username="ana" favoriteAudience="public" diaryAudience="private" exploreEnabled notice={<p>aviso-email</p>} {...props} />,
  );
}

/** Los pasos inactivos están ocultos (`hidden`): solo uno es visible a la vez. */
function visibleSteps() {
  return screen
    .getAllByRole("heading", { level: 2, hidden: true })
    .filter((h) => !h.closest("[hidden]"))
    .map((h) => h.textContent);
}

/** Lo único que cierra el onboarding es «Terminar» en el paso 4: se llega desde el indicador de pasos. */
async function finishFromStepper(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /^Para después/ }));
  await user.click(screen.getByRole("button", { name: "Terminar" }));
}

beforeEach(() => {
  vi.clearAllMocks();
  window.sessionStorage.clear();
  mocks.getSearchSuggestions.mockResolvedValue({ suggestions: [] });
  mocks.searchAlbums.mockResolvedValue(albumResponse);
  mocks.searchArtists.mockResolvedValue(artistResponse);
  mocks.followArtist.mockResolvedValue({ following: true });
  mocks.createListenEntry.mockResolvedValue({ id: "a1b2c3d4-0000-4000-8000-0000000000e1" });
  mocks.toggleWantToListen.mockResolvedValue({ id: "w1" });
  mocks.removeFromWantToListen.mockResolvedValue(null);
  mocks.completeOnboarding.mockResolvedValue({ onboardedAt: "2026-10-09T00:00:00.000Z" });
  mocks.getSuggestedArtists.mockResolvedValue({ artists: [] });
  mocks.toggleFavorite.mockResolvedValue({ id: "f1" });
  mocks.removeFavorite.mockResolvedValue(null);
});

describe("WelcomeFlow", () => {
  it("muestra un solo paso a la vez, con progreso y el aviso de email", () => {
    renderFlow();

    expect(screen.getByText("Paso 1 de 4")).toBeInTheDocument();
    expect(screen.getByText("aviso-email")).toBeInTheDocument();
    expect(visibleSteps()).toEqual(["Discos que te definen"]);
    expect(screen.getByRole("button", { current: "step" })).toHaveTextContent("Discos que te definen");
  });

  it("avanza, retrocede y conserva lo elegido en cada paso", async () => {
    const user = userEvent.setup();
    renderFlow();

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));
    await user.click(screen.getByRole("button", { name: /^Siguiente:/ }));

    expect(screen.getByText("Paso 2 de 4")).toBeInTheDocument();
    expect(visibleSteps()).toEqual(["Artistas a seguir"]);
    await user.click(screen.getByRole("button", { name: "Atrás" }));

    expect(screen.getByText("Paso 1 de 4")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar In Rainbows" })).toBeInTheDocument();
  });

  it("el botón de avance dice «Saltar este paso» mientras el paso está vacío", async () => {
    const user = userEvent.setup();
    renderFlow();

    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));

    expect(screen.getByText("Paso 2 de 4")).toBeInTheDocument();
    expect(mocks.followArtist).not.toHaveBeenCalled();
  });

  it("muestra el aviso de audiencia efectiva de favoritos y de diario", async () => {
    const user = userEvent.setup();
    renderFlow({ favoriteAudience: "followers", diaryAudience: "private" });

    expect(screen.getByText("Visibilidad de tus favoritos: Tus seguidores")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    expect(screen.getByText("Visibilidad de tu diario: Solo tú")).toBeInTheDocument();
  });

  it("sin haber hecho nada, «Terminar» en el paso 4 cierra con cero álbumes y muestra el resumen vacío", async () => {
    const user = userEvent.setup();
    renderFlow();

    await finishFromStepper(user);

    await waitFor(() => expect(mocks.completeOnboarding).toHaveBeenCalledWith([]));
    expect(await screen.findByRole("heading", { name: "Todo listo" })).toBeInTheDocument();
    expect(screen.getByText(/No guardaste nada por ahora/)).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("con algo hecho, «Terminar» en el paso 4 envía los álbumes y resume lo hecho", async () => {
    const user = userEvent.setup();
    renderFlow();

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));
    await user.click(screen.getByRole("button", { name: /^Siguiente:/ }));
    await user.type(screen.getByRole("combobox"), "radiohead");
    await user.click(await screen.findByRole("button", { name: /rock británico/ }));
    await finishFromStepper(user);

    await waitFor(() => expect(mocks.completeOnboarding).toHaveBeenCalledWith([inRainbowsId]));
    expect(await screen.findByRole("heading", { name: "Todo listo" })).toBeInTheDocument();
    expect(screen.getByText("álbum favorito")).toBeInTheDocument();
    expect(screen.getByText("artista seguido")).toBeInTheDocument();
    expect(screen.queryByText(/escucha en tu diario/)).not.toBeInTheDocument();
    // La estantería en abanico, decorativa, y «Ver mi perfil» como salida secundaria (redesign-welcome-phase3).
    expect(screen.getByTestId("summary-fan")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("link", { name: "Ver mi perfil" })).toHaveAttribute("href", "/users/ana");
  });

  it("al mostrar el resumen marca la bienvenida como cerrada para la cabecera, y al desmontarse la reabre", async () => {
    const user = userEvent.setup();
    const { result } = renderHook(() => useWelcomeClosed());
    const flow = renderFlow();
    expect(result.current).toBe(false);

    await finishFromStepper(user);
    await screen.findByRole("heading", { name: "Todo listo" });

    expect(result.current).toBe(true);
    act(() => flow.unmount());
    expect(result.current).toBe(false);
  });

  it("en el último paso «Terminar» cierra y «Ir a Inicio» navega y refresca", async () => {
    const user = userEvent.setup();
    renderFlow();

    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    expect(screen.queryByRole("button", { name: "Saltar por ahora" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Terminar" }));
    await user.click(await screen.findByRole("button", { name: "Ir a Inicio" }));

    expect(mocks.push).toHaveBeenCalledWith("/");
    // Sin `router.refresh()`: pedía Inicio dos veces y el layout no cambia con el cierre.
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("el resumen cuenta lo guardado en Pendientes y sugiere géneros y valorar si no registró escuchas", async () => {
    const user = userEvent.setup();
    renderFlow();
    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));
    await screen.findByRole("button", { name: "Quitar In Rainbows de Pendientes" });
    await user.click(screen.getByRole("button", { name: "Terminar" }));

    await screen.findByRole("heading", { name: "Todo listo" });
    expect(screen.getByText("en Pendientes")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Elegir tus géneros" })).toHaveAttribute("href", "/me/settings/profile");
    expect(screen.getByRole("link", { name: "Valorar un disco" })).toBeInTheDocument();
  });

  it("sugiere valorar un disco también si ya registró una escucha", async () => {
    const user = userEvent.setup();
    renderFlow();
    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));
    await screen.findByRole("button", { name: "Deshacer el registro de In Rainbows" });
    await finishFromStepper(user);

    await screen.findByRole("heading", { name: "Todo listo" });
    expect(screen.getByRole("link", { name: "Valorar un disco" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Elegir tus géneros" })).toBeInTheDocument();
  });

  it("el resumen tiene una sola acción principal y las demás salidas van en una lista secundaria", async () => {
    const user = userEvent.setup();
    renderFlow();
    await finishFromStepper(user);

    await screen.findByRole("heading", { name: "Todo listo" });
    // Un único botón de acción: «Ir a Inicio». Lo demás son enlaces dentro de «También puedes».
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Ir a Inicio" })).toBeInTheDocument();
    const also = screen.getByRole("navigation", { name: "También puedes" });
    expect(within(also).getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Elegir tus géneros",
      "Valorar un disco",
      "Explorar álbumes",
      "Buscar gente",
    ]);
  });

  it("ofrece Explorar en el resumen solo si está activo", async () => {
    const user = userEvent.setup();
    const { unmount } = renderFlow({ exploreEnabled: false });
    await finishFromStepper(user);
    await screen.findByRole("heading", { name: "Todo listo" });
    expect(screen.queryByRole("link", { name: /Explorar álbumes/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Buscar gente/ })).toBeInTheDocument();
    unmount();

    renderFlow({ exploreEnabled: true });
    await finishFromStepper(user);
    expect(await screen.findByRole("link", { name: /Explorar álbumes/ })).toBeInTheDocument();
  });

  it("recargar la pestaña conserva el paso, los álbumes elegidos, lo seguido y lo registrado", async () => {
    const user = userEvent.setup();
    const first = renderFlow();

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));
    await user.click(screen.getByRole("button", { name: /^Siguiente:/ }));
    await user.type(screen.getByRole("combobox"), "radiohead");
    await user.click(await screen.findByRole("button", { name: /rock británico/ }));
    await screen.findByRole("button", { name: "Dejar de seguir a Radiohead" });
    await user.click(screen.getByRole("button", { name: /^Siguiente:/ }));
    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));
    await screen.findByRole("button", { name: "Deshacer el registro de In Rainbows" });
    await user.click(screen.getByRole("button", { name: /^Siguiente:/ }));
    // In Rainbows ya es favorito (paso 1): en Pendientes se marca y no se ofrece; se guarda el artista.
    await user.type(screen.getByRole("combobox"), "in rainbows");
    expect(await screen.findByText("Ya es favorito")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Radiohead · 2007/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: "Artista" }));
    await user.clear(screen.getByRole("combobox"));
    await user.type(screen.getByRole("combobox"), "radiohead");
    await user.click(await screen.findByRole("button", { name: /rock británico/ }));
    await screen.findByRole("button", { name: "Quitar Radiohead de Pendientes" });
    first.unmount();

    renderFlow();

    expect(await screen.findByText("Paso 4 de 4")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Quitar Radiohead de Pendientes" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Atrás" }));
    expect(screen.getByRole("button", { name: "Deshacer el registro de In Rainbows" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Atrás" }));
    expect(screen.getByRole("button", { name: "Dejar de seguir a Radiohead" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Atrás" }));
    expect(screen.getByRole("button", { name: "Quitar In Rainbows" })).toBeInTheDocument();
    expect(screen.getByText("1 de 3–5")).toBeInTheDocument();
    // Recorre cuatro pasos con búsquedas de debounce: bajo carga paralela supera los 5 s por defecto.
  }, 30_000);

  it("el HTML del servidor no muestra ningún paso: solo el marcador, hasta leer lo guardado", () => {
    const html = renderToStaticMarkup(
      <NextIntlClientProvider locale="es" messages={{ onboarding: onboardingEs }}>
        <WelcomeFlow userId="user-1" username="ana" favoriteAudience="public" diaryAudience="private" exploreEnabled />
      </NextIntlClientProvider>,
    );
    const container = document.createElement("div");
    container.innerHTML = html;

    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    // El paso 1 existe (montado) pero dentro del contenedor oculto: nada de «Paso 1 de 4» a la vista.
    const progress = [...container.querySelectorAll("p")].find((p) => p.textContent === "Paso 1 de 4");
    expect(progress?.closest("[hidden]")).not.toBeNull();
  });

  it("al cambiar de paso el foco va al título del paso nuevo", async () => {
    const user = userEvent.setup();
    renderFlow();

    await user.click(screen.getByRole("button", { name: "Saltar este paso" }));
    expect(screen.getByRole("heading", { level: 2, name: "Artistas a seguir" })).toHaveFocus();

    await user.click(screen.getByRole("button", { name: "Atrás" }));
    expect(screen.getByRole("heading", { level: 2, name: "Discos que te definen" })).toHaveFocus();
  });

  it("lo guardado es por persona: otra cuenta en la misma pestaña empieza de cero", async () => {
    const user = userEvent.setup();
    const first = renderFlow({ userId: "user-1" });
    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));
    first.unmount();

    renderFlow({ userId: "user-2" });

    expect(screen.getByText("0 de 3–5")).toBeInTheDocument();
  });

  it("al cerrar borra lo guardado en la pestaña", async () => {
    const user = userEvent.setup();
    renderFlow();
    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));
    await waitFor(() => expect(window.sessionStorage.getItem("welcome:user-1:albums")).not.toBeNull());

    await finishFromStepper(user);

    await screen.findByRole("heading", { name: "Todo listo" });
    expect(window.sessionStorage.getItem("welcome:user-1:albums")).toBeNull();
  });

  it("descarta lo guardado que no tiene la forma esperada", () => {
    window.sessionStorage.setItem("welcome:user-1:albums", JSON.stringify([{ id: 1 }]));
    window.sessionStorage.setItem("welcome:user-1:step", JSON.stringify(9));

    renderFlow();

    expect(screen.getByText("Paso 1 de 4")).toBeInTheDocument();
    expect(screen.getByText("0 de 3–5")).toBeInTheDocument();
  });

  it("si cerrar falla, muestra el error y se queda en el flujo", async () => {
    mocks.completeOnboarding.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    renderFlow();

    await finishFromStepper(user);

    expect(await screen.findByText("No pudimos completar el paso. Prueba de nuevo.")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Todo listo" })).not.toBeInTheDocument();
    expect(screen.getByText("Paso 4 de 4")).toBeInTheDocument();
  });

  it("el indicador de pasos es navegable y muestra cuánto se hizo en cada paso", async () => {
    const user = userEvent.setup();
    renderFlow();

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));

    expect(await screen.findByRole("button", { name: /^Discos que te definen\s*1 elegido/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /^Qué suena ahora/ }));

    expect(screen.getByText("Paso 3 de 4")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "¿Qué estás escuchando ahora?" })).toHaveFocus();
  });

  it("la barra dice adónde lleva el siguiente paso y no ofrece cerrar antes del último", async () => {
    const user = userEvent.setup();
    renderFlow();

    await user.type(screen.getByRole("combobox"), "in rainbows");
    await user.click(await screen.findByRole("button", { name: /Radiohead · 2007/ }));

    expect(await screen.findByRole("button", { name: "Siguiente: Artistas a seguir" })).toBeInTheDocument();
    expect(screen.getByText("1 disco en tu estantería")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Saltar por ahora|Terminar ahora/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Terminar" })).not.toBeInTheDocument();
  });

  it("pasa las sugerencias «Para empezar» al paso 1", () => {
    renderFlow({
      starters: [{ id: inRainbowsId, title: "In Rainbows", artistName: "Radiohead", year: 2007, coverThumbUrl: null, coverResolved: true }],
    });

    expect(screen.getByRole("button", { name: "Añadir In Rainbows de Radiohead" })).toBeInTheDocument();
  });
});
