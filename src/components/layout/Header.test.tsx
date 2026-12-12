import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { act, screen, fireEvent, within } from "@testing-library/react";
import { Header } from "./Header";
// El diálogo "+ Añadir" se carga al abrirlo. Importarlo aquí deja su módulo ya transformado: si no, la prueba que lo abre
// pagaba esa transformación en frío dentro de su plazo y se pasaba cuando la suite completa carga la máquina.
import "@/components/quick-actions/QuickActionsDialog";
import { USER_MENU_CLOSE_DELAY_MS, USER_MENU_OPEN_DELAY_MS } from "./UserMenu";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { setWelcomeClosed } from "@/lib/welcome-exit";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  push: vi.fn(),
  apiFetch: vi.fn(),
  getSearchSuggestions: vi.fn(async () => ({ suggestions: [] })),
  pathname: "/album/rg-1",
  search: "",
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
  usePathname: () => mocks.pathname,
  useSearchParams: () => new URLSearchParams(mocks.search),
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh, push: mocks.push }),
}));

vi.mock("@/lib/api/client", () => ({
  apiFetch: mocks.apiFetch,
  ApiError: class ApiError extends Error {
    code: string;
    constructor(code: string) {
      super(code);
      this.code = code;
    }
  },
}));

vi.mock("@/lib/api/catalog", () => ({
  getSearchSuggestions: mocks.getSearchSuggestions,
}));

// Se mockea la campana para no necesitar `QueryClientProvider` en este archivo:
// su comportamiento (contador, panel, "9+") tiene pruebas propias.
vi.mock("@/components/notifications/NotificationBell", () => ({
  NotificationBell: ({
    initialCount,
    variant = "desktop",
  }: {
    initialCount: number;
    variant?: "desktop" | "mobile";
  }) =>
    variant === "mobile" ? (
      // Expresión (no literal) para que la regla de Next no marque este mock.
      <a href={"/me/" + "notifications"} data-testid="bell-mobile">
        {`Notificaciones ${initialCount}`}
      </a>
    ) : (
      <button type="button" data-testid="bell-desktop">
        {`Notificaciones ${initialCount}`}
      </button>
    ),
}));

vi.mock("next-intl", async () => {
  const actual = await vi.importActual("next-intl");
  return {
    ...actual,
    useLocale: () => "es",
    useTranslations: () => (key: string, values?: Record<string, unknown>) => {
      const map: Record<string, string> = {
        home: "Inicio",
        appName: "music-platform",
        createAccount: "Crear cuenta",
        search: "Buscar",
        fieldLabel: "Buscar artista",
        "placeholder.artist": "Buscar artistas",
        login: "Iniciar sesión",
        register: "Registrarse",
        logout: "Cerrar sesión",
        logoutPending: "Cerrando sesión...",
        signedInAs: "Sesión iniciada como",
        localeSwitcher: "Idioma",
        finishLater: "Terminar más tarde",
        diary: "Diario",
        feed: "Actividad",
        favorites: "Favoritos",
        lists: "Listas",
        tournaments: "Torneos",
        community: "Comunidad",
        progress: "Progreso",
        "menuGroups.music": "Tu música",
        "menuGroups.social": "Social",
        collection: "Colección física",
        profile: "Perfil",
        artists: "Artistas seguidos",
        followers: "Seguidores",
        following: "Seguidos",
        followRequests: "Solicitudes",
        blocks: "Cuentas bloqueadas",
        settings: "Ajustes",
        userMenu: "Menú de usuario",
        viewProfile: "Ver perfil",
        ratings: "Valoraciones",
        generalNav: "Navegación general",
        moderation: "Moderación",
        administration: "Administración",
        openMenu: "Abrir menú",
        closeMenu: "Cerrar menú",
        openSearch: "Abrir búsqueda",
        closeSearch: "Cerrar búsqueda",
        trigger: "Añadir",
      };
      if (map[key]) return map[key];
      if (values && "count" in values) return `${key}:${values.count}`;
      return key;
    },
  };
});

vi.mock("@/lib/api/schemas/auth", () => ({ LogoutResponseSchema: {} }));

vi.mock("@/i18n/routing", () => ({
  routing: { locales: ["es", "en"], defaultLocale: "es" },
}));

describe("Header", () => {
  it("muestra un campo de búsqueda persistente", () => {
    renderWithIntl(<Header />);

    expect(screen.getByLabelText("Buscar artista")).toBeInTheDocument();
  });

  it("muestra un logo que enlaza al inicio", () => {
    renderWithIntl(<Header />);

    expect(screen.getByRole("link", { name: "music-platform — Inicio" })).toHaveAttribute("href", "/");
  });

  it("no muestra el buscador de usuarios como navegación principal", () => {
    renderWithIntl(<Header />);

    expect(screen.queryByRole("link", { name: "Usuarios" })).not.toBeInTheDocument();
  });

  it("muestra login y registro como acciones primarias para visitantes", () => {
    renderWithIntl(<Header />);

    expect(screen.getByRole("link", { name: "Iniciar sesión" })).toHaveAttribute(
      "href",
      "/auth/login",
    );
    expect(screen.getByRole("link", { name: "Crear cuenta" })).toHaveAttribute(
      "href",
      "/auth/register",
    );
  });

  it("permite cerrar sesión y refresca el estado de la ruta", async () => {
    mocks.apiFetch.mockResolvedValueOnce({ ok: true });
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Ana" }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(await screen.findByRole("link", { name: "Iniciar sesión" })).toBeInTheDocument();
    expect(mocks.apiFetch).toHaveBeenCalledWith("/api/auth/logout", expect.anything(), {
      method: "DELETE",
    });
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("muestra el error localizado sin exponer el mensaje del backend", async () => {
    mocks.apiFetch.mockRejectedValueOnce({ code: "INTERNAL_ERROR" });
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Ana" }));
    fireEvent.click(screen.getByRole("button", { name: "Cerrar sesión" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("INTERNAL_ERROR.description");
  });

  it("muestra botones para cada locale", () => {
    renderWithIntl(<Header />);

    expect(screen.getByRole("button", { name: "es" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "en" })).toBeInTheDocument();
  });

  it("marca el locale activo con aria-current", () => {
    renderWithIntl(<Header />);

    expect(screen.getByRole("button", { name: "es" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(screen.queryByRole("button", { name: "en" })).not.toHaveAttribute("aria-current");
  });

  it("cambia de locale preservando la ruta actual", () => {
    renderWithIntl(<Header />);

    fireEvent.click(screen.getByRole("button", { name: "en" }));

    expect(mocks.replace).toHaveBeenCalledWith("/album/rg-1", { locale: "en" });
  });

  it("cambia de locale preservando el query string (ej. ?q= en /search)", () => {
    const previous = { pathname: mocks.pathname, search: mocks.search };
    mocks.pathname = "/search";
    mocks.search = "q=Sabrina";
    try {
      renderWithIntl(<Header />);
      fireEvent.click(screen.getByRole("button", { name: "en" }));

      expect(mocks.replace).toHaveBeenCalledWith("/search?q=Sabrina", { locale: "en" });
    } finally {
      Object.assign(mocks, previous);
    }
  });

  it("el botón de menú mobile pliega la barra general y la zona de usuario", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );

    const toggle = screen.getByRole("button", { name: "Abrir menú" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    // Con el panel cerrado, las superficies personales no están en el DOM: el
    // menú de escritorio está plegado y el panel mobile no se ha abierto.
    expect(screen.queryByRole("link", { name: "Diario" })).not.toBeInTheDocument();

    fireEvent.click(toggle);

    expect(screen.getByRole("button", { name: "Cerrar menú" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("link", { name: "Diario" })).toBeInTheDocument();
  });

  describe("composición de escritorio (redesign-site-header)", () => {
    it("ordena marca, navegación y buscador, con el buscador en su propia zona", () => {
      renderWithIntl(<Header exploreEnabled />);

      const brand = screen.getByRole("link", { name: "music-platform — Inicio" });
      const nav = screen.getAllByRole("navigation", { name: "Navegación general" })[0]!;
      const search = document.getElementById("header-desktop-search")!;
      expect(brand.compareDocumentPosition(nav) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(nav.compareDocumentPosition(search) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(within(search).getByLabelText("Buscar artista")).toBeInTheDocument();
      expect(within(nav).queryByRole("search")).not.toBeInTheDocument();
    });

    it("muestra el nombre de la aplicación junto al monograma", () => {
      renderWithIntl(<Header />);

      expect(screen.getByRole("link", { name: "music-platform — Inicio" })).toHaveTextContent("music-platform");
    });
  });

  describe("en la página de resultados (/search)", () => {
    const onPath = (pathname: string, run: () => void) => {
      const previous = mocks.pathname;
      mocks.pathname = pathname;
      try {
        run();
      } finally {
        mocks.pathname = previous;
      }
    };

    it("oculta el campo central sin desmontarlo y lo deja fuera del foco", () => {
      onPath("/search", () => {
        renderWithIntl(<Header />);
        const search = document.getElementById("header-desktop-search")!;
        expect(search).toHaveClass("invisible");
        expect(search).toHaveAttribute("aria-hidden", "true");
        expect(search).toHaveAttribute("inert");
      });
    });

    it.each(["/search/advanced", "/album/rg-1"])("en %s el campo central sigue visible", (pathname) => {
      onPath(pathname, () => {
        renderWithIntl(<Header />);
        const search = document.getElementById("header-desktop-search")!;
        expect(search).not.toHaveClass("invisible");
        expect(search).not.toHaveAttribute("inert");
      });
    });

    it("el atajo / enfoca el campo de la página", () => {
      onPath("/search", () => {
        renderWithIntl(
          <>
            <Header />
            <input aria-label="Texto a buscar" data-search-page-field="" defaultValue="pink" />
          </>,
        );
        const headerField = within(document.getElementById("header-desktop-search")!).getByLabelText("Buscar artista");
        Object.defineProperty(headerField, "offsetParent", { configurable: true, get: () => document.body });

        fireEvent.keyDown(window, { key: "/" });

        expect(screen.getByLabelText("Texto a buscar")).toHaveFocus();
      });
    });
  });

  describe("atajo /", () => {
    it("lleva el foco al buscador de escritorio cuando está visible", () => {
      renderWithIntl(<Header />);
      const field = within(document.getElementById("header-desktop-search")!).getByLabelText("Buscar artista");
      // jsdom no calcula layout: se simula que el contenedor de escritorio está visible.
      Object.defineProperty(field, "offsetParent", { configurable: true, get: () => document.body });

      fireEvent.keyDown(window, { key: "/" });

      expect(field).toHaveFocus();
    });

    it("debajo de lg abre la fila de búsqueda", () => {
      renderWithIntl(<Header />);

      fireEvent.keyDown(window, { key: "/" });

      expect(document.getElementById("header-mobile-search")).not.toBeNull();
    });

    it("no actúa mientras se escribe en otro campo ni con Ctrl", () => {
      renderWithIntl(
        <>
          <textarea aria-label="Reseña" />
          <Header />
        </>,
      );
      const textarea = screen.getByLabelText("Reseña");
      textarea.focus();

      fireEvent.keyDown(textarea, { key: "/" });
      fireEvent.keyDown(window, { key: "/", ctrlKey: true });

      expect(textarea).toHaveFocus();
      expect(document.getElementById("header-mobile-search")).toBeNull();
    });
  });

  describe("búsqueda en pantallas angostas", () => {
    it.each([
      ["sin sesión", null],
      ["con sesión", { id: "u1", username: "ana", displayName: "Ana" }],
    ])("%s, el botón abre la búsqueda en su fila con el foco en el campo", (_label, user) => {
      renderWithIntl(<Header user={user} />);

      const toggle = screen.getByRole("button", { name: "Abrir búsqueda" });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(document.getElementById("header-mobile-search")).toBeNull();

      fireEvent.click(toggle);

      const row = document.getElementById("header-mobile-search")!;
      expect(row).not.toBeNull();
      expect(within(row).getByLabelText("Buscar artista")).toHaveFocus();
      expect(screen.getByRole("button", { name: "Cerrar búsqueda" })).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      expect(document.getElementById("header-mobile-menu")).toBeNull();
    });

    it("Escape cierra la fila y devuelve el foco al botón", () => {
      renderWithIntl(<Header />);

      fireEvent.click(screen.getByRole("button", { name: "Abrir búsqueda" }));
      fireEvent.keyDown(window, { key: "Escape" });

      expect(document.getElementById("header-mobile-search")).toBeNull();
      expect(screen.getByRole("button", { name: "Abrir búsqueda" })).toHaveFocus();
    });

    it("Escape con el foco en el campo vacío también cierra la fila", () => {
      renderWithIntl(<Header />);

      fireEvent.click(screen.getByRole("button", { name: "Abrir búsqueda" }));
      const row = document.getElementById("header-mobile-search")!;
      fireEvent.keyDown(within(row).getByLabelText("Buscar artista"), { key: "Escape" });

      expect(document.getElementById("header-mobile-search")).toBeNull();
      expect(screen.getByRole("button", { name: "Abrir búsqueda" })).toHaveFocus();
    });

    it("menú y búsqueda se excluyen: abrir uno cierra el otro", () => {
      renderWithIntl(<Header />);

      fireEvent.click(screen.getByRole("button", { name: "Abrir búsqueda" }));
      fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));

      expect(document.getElementById("header-mobile-search")).toBeNull();
      expect(document.getElementById("header-mobile-menu")).not.toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Abrir búsqueda" }));

      expect(document.getElementById("header-mobile-menu")).toBeNull();
      expect(document.getElementById("header-mobile-search")).not.toBeNull();
    });

    it("el menú ya no contiene un campo de búsqueda", () => {
      renderWithIntl(<Header />);

      fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));

      const panel = document.getElementById("header-mobile-menu")!;
      expect(within(panel).queryByRole("search")).not.toBeInTheDocument();
    });
  });

  it("la barra general de escritorio no muestra enlaces a superficies personales", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );

    for (const label of ["Diario", "Actividad", "Favoritos", "Colección física", "Progreso"]) {
      expect(screen.queryByRole("link", { name: label })).not.toBeInTheDocument();
    }
  });

  it("la barra general muestra 'Listas' hacia la superficie pública /lists", () => {
    renderWithIntl(<Header />);

    const listsLink = screen.getByRole("link", { name: "Listas" });
    expect(listsLink).toHaveAttribute("href", "/lists");
  });

  it.each([
    ["/tournaments", true],
    ["/tournaments/brackets", true],
    ["/live/lv1", true],
    ["/duels/d1", true],
    ["/leagues/new", true],
    ["/lists/tier-lists", false],
  ])("'Torneos' en %s: actual = %s (split-play-hub-phase1)", (pathname, current) => {
    const previous = mocks.pathname;
    mocks.pathname = pathname;
    try {
      renderWithIntl(<Header />);
      const link = screen.getByRole("link", { name: "Torneos" });
      expect(link).toHaveAttribute("href", "/tournaments");
      if (current) expect(link).toHaveAttribute("aria-current", "page");
      else expect(link).not.toHaveAttribute("aria-current");
    } finally {
      mocks.pathname = previous;
    }
  });

  it("la barra general muestra 'Comunidad' hacia la superficie pública /activity, con y sin sesión", () => {
    renderWithIntl(<Header />);
    expect(screen.getByRole("link", { name: "Comunidad" })).toHaveAttribute("href", "/activity");

    renderWithIntl(<Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />);
    expect(screen.getAllByRole("link", { name: "Comunidad" })[0]).toHaveAttribute("href", "/activity");
  });

  it("la barra general no ofrece un enlace a /caminos", () => {
    renderWithIntl(<Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />);
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs).not.toContain("/caminos");
  });

  it("el control 'Añadir' no aparece sin sesión", () => {
    renderWithIntl(<Header />);
    expect(screen.queryByRole("button", { name: /Añadir/ })).not.toBeInTheDocument();
  });

  it("el control 'Añadir' aparece con sesión, en la zona de usuario y no en la barra general", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );
    // Uno en la zona de usuario de escritorio; el panel móvil está cerrado.
    const add = screen.getByRole("button", { name: /Añadir/ });
    expect(add).toBeInTheDocument();
    const generalNav = screen.getAllByRole("navigation", { name: "Navegación general" })[0]!;
    expect(generalNav).not.toContainElement(add);
  });

  it("el control 'Añadir' va entre el selector de idioma y el menú de usuario", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );
    const locale = screen.getByRole("navigation", { name: "Idioma" });
    const add = screen.getByRole("button", { name: /Añadir/ });
    const userMenu = screen.getByRole("button", { name: "Ana" });
    expect(locale.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(add.compareDocumentPosition(userMenu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("en el panel colapsado 'Añadir' encabeza el bloque de usuario y no está en la barra general", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));

    const panel = document.getElementById("header-mobile-menu")!;
    const [panelGeneralNav] = [...panel.querySelectorAll('nav[aria-label="Navegación general"]')];
    const add = within(panel).getByRole("button", { name: /Añadir/ });
    expect(panelGeneralNav).not.toContainElement(add);
    const profile = panel.querySelector('a[href="/users/ana"]')!;
    expect(add.compareDocumentPosition(profile) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("abre el diálogo de acciones rápidas aunque no haya QueryClientProvider en su árbol", async () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );

    // El diálogo se carga al abrirlo (`LazyQuickActionsDialog`): llega en el siguiente ciclo, no en el mismo render.
    fireEvent.click(screen.getByRole("button", { name: /Añadir/ }));

    expect(await screen.findByRole("dialog", {}, { timeout: 5000 })).toBeInTheDocument();
  });

  describe("menú de usuario: cursor (redesign-user-menu, D5)", () => {
    const renderMenu = (pathname = "/album/rg-1") => {
      mocks.pathname = pathname;
      renderWithIntl(<Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />);
      const trigger = screen.getByRole("button", { name: "Ana" });
      return { trigger, container: trigger.parentElement as HTMLElement };
    };
    const hoverOpen = (container: HTMLElement) => {
      fireEvent.mouseEnter(container);
      act(() => vi.advanceTimersByTime(USER_MENU_OPEN_DELAY_MS));
    };

    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
      vi.useRealTimers();
      mocks.pathname = "/album/rg-1";
    });

    it("despliega el menú al posar el cursor, sin clic, y lo repliega tras el margen", () => {
      const { trigger, container } = renderMenu();
      expect(trigger).toHaveAttribute("aria-expanded", "false");
      expect(trigger).not.toHaveAttribute("aria-haspopup");

      hoverOpen(container);
      expect(trigger).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByRole("link", { name: "Diario" })).toBeInTheDocument();

      fireEvent.mouseLeave(container);
      // Margen de gracia: un desvío corto del cursor no lo cierra al instante.
      expect(screen.getByRole("link", { name: "Diario" })).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(USER_MENU_CLOSE_DELAY_MS));
      expect(screen.queryByRole("link", { name: "Diario" })).not.toBeInTheDocument();
    });

    it("pasar de largo sobre el control no abre el menú", () => {
      const { trigger, container } = renderMenu();
      fireEvent.mouseEnter(container);
      act(() => vi.advanceTimersByTime(USER_MENU_OPEN_DELAY_MS - 60));
      fireEvent.mouseLeave(container);
      act(() => vi.advanceTimersByTime(USER_MENU_OPEN_DELAY_MS * 3));
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    it("si el cursor vuelve al menú dentro del margen, el menú sigue abierto", () => {
      const { container } = renderMenu();
      hoverOpen(container);
      fireEvent.mouseLeave(container);
      act(() => vi.advanceTimersByTime(USER_MENU_CLOSE_DELAY_MS - 100));
      fireEvent.mouseEnter(container);
      act(() => vi.advanceTimersByTime(USER_MENU_CLOSE_DELAY_MS * 2));
      expect(screen.getByRole("link", { name: "Diario" })).toBeInTheDocument();
    });

    it("tras desplazar el menú con la rueda, salir con el cursor no lo cierra", () => {
      const { trigger, container } = renderMenu();
      hoverOpen(container);
      fireEvent.wheel(screen.getByRole("link", { name: "Diario" }), { deltaY: 120 });
      fireEvent.mouseLeave(container);
      act(() => vi.advanceTimersByTime(USER_MENU_CLOSE_DELAY_MS * 3));
      expect(screen.getByRole("link", { name: "Diario" })).toBeInTheDocument();

      // Fijado, se cierra con un clic fuera.
      fireEvent.pointerDown(document.body);
      expect(screen.queryByRole("link", { name: "Diario" })).not.toBeInTheDocument();
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    it("abierto con clic, no se cierra al salir el cursor; un segundo clic lo cierra", () => {
      const { trigger, container } = renderMenu();
      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute("aria-expanded", "true");
      fireEvent.mouseLeave(container);
      act(() => vi.advanceTimersByTime(USER_MENU_CLOSE_DELAY_MS * 3));
      expect(trigger).toHaveAttribute("aria-expanded", "true");

      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    it("un clic sobre el menú ya desplegado por el cursor lo fija en vez de cerrarlo", () => {
      const { trigger, container } = renderMenu();
      hoverOpen(container);
      fireEvent.click(trigger);
      expect(trigger).toHaveAttribute("aria-expanded", "true");
      fireEvent.mouseLeave(container);
      act(() => vi.advanceTimersByTime(USER_MENU_CLOSE_DELAY_MS * 3));
      expect(trigger).toHaveAttribute("aria-expanded", "true");
    });
  });

  describe("menú de usuario: panel de dos columnas (redesign-user-menu)", () => {
    afterEach(() => {
      mocks.pathname = "/album/rg-1";
    });

    const openMenu = (permissions?: string[]) => {
      renderWithIntl(
        <Header
          user={{ id: "u1", username: "ana", displayName: "Ana" }}
          {...(permissions ? { platformPermissions: permissions as never } : {})}
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: "Ana" }));
      return document.getElementById(
        screen.getByRole("button", { name: "Ana" }).getAttribute("aria-controls")!,
      )!;
    };

    it("cabecera con «Ver perfil» y sin ítem suelto «Perfil»", () => {
      openMenu();
      expect(screen.getByRole("link", { name: /Ver perfil/ })).toHaveAttribute("href", "/users/ana");
      expect(screen.queryByRole("link", { name: "Perfil" })).not.toBeInTheDocument();
    });

    it("Tu música a la izquierda; Social, Ajustes y Cerrar sesión a la derecha, en orden de lectura", () => {
      const nav = openMenu();
      const [left, right] = [...nav.children] as HTMLElement[];
      expect(within(left!).getByText("Tu música")).toBeInTheDocument();
      expect(within(left!).getByRole("link", { name: "Diario" })).toHaveAttribute("href", "/me/diary");
      expect(within(left!).getByRole("link", { name: "Progreso" })).toHaveAttribute("href", "/me/progress");
      expect(within(right!).getByText("Social")).toBeInTheDocument();
      expect(within(right!).getByRole("link", { name: "Actividad" })).toHaveAttribute("href", "/me/feed");
      expect(within(right!).getByRole("link", { name: "Ajustes" })).toBeInTheDocument();
      expect(within(right!).getByRole("button", { name: "Cerrar sesión" })).toBeInTheDocument();
      // Los rótulos de grupo son texto, no enlaces.
      expect(screen.queryByRole("link", { name: "Tu música" })).not.toBeInTheDocument();

      const names = within(nav).getAllByRole("link").map((link) => link.textContent);
      expect(names.indexOf("Progreso")).toBeLessThan(names.indexOf("Actividad"));
      expect(names.at(-1)).toBe("Ajustes");
    });

    it("las herramientas de rol van en la columna derecha, antes de Ajustes", () => {
      const nav = openMenu(["moderation.review_content", "editorial.author"]);
      const right = nav.children[1] as HTMLElement;
      const names = within(right).getAllByRole("link").map((link) => link.textContent);
      expect(names.slice(-3)).toEqual(["Moderación", "Administración", "Ajustes"]);
    });

    it("marca la página actual con aria-current", () => {
      mocks.pathname = "/me/ratings";
      openMenu();
      expect(screen.getByRole("link", { name: "Valoraciones" })).toHaveAttribute("aria-current", "page");
      const current = document.querySelectorAll('[aria-current="page"]');
      expect([...current].map((el) => el.textContent)).toEqual(["Valoraciones"]);
    });

    it("los íconos son decorativos", () => {
      const nav = openMenu();
      const icons = nav.querySelectorAll("svg");
      expect(icons.length).toBeGreaterThan(0);
      for (const svg of icons) expect(svg).toHaveAttribute("aria-hidden", "true");
    });
  });

  it("cierra el menú de usuario con Escape y devuelve el foco al disparador", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );

    const trigger = screen.getByRole("button", { name: "Ana" });
    fireEvent.click(trigger);
    expect(screen.getByRole("link", { name: "Diario" })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });

    expect(screen.queryByRole("link", { name: "Diario" })).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });

  it("la campana va entre 'Añadir' y el menú de usuario, con el contador del servidor", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} notificationCount={4} />,
    );

    const add = screen.getByRole("button", { name: /Añadir/ });
    const bell = screen.getByTestId("bell-desktop");
    const userMenu = screen.getByRole("button", { name: "Ana" });
    expect(bell).toHaveTextContent("4");
    expect(add.compareDocumentPosition(bell) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bell.compareDocumentPosition(userMenu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("debajo de lg la campana es un enlace a la página de notificaciones", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} notificationCount={2} />,
    );

    const mobile = screen.getByTestId("bell-mobile");
    expect(mobile).toHaveAttribute("href", "/me/notifications");
    expect(mobile).toHaveTextContent("2");
  });

  it("la campana no aparece sin sesión", () => {
    renderWithIntl(<Header notificationCount={3} />);

    expect(screen.queryByTestId("bell-desktop")).not.toBeInTheDocument();
    expect(screen.queryByTestId("bell-mobile")).not.toBeInTheDocument();
  });

  it("el menú de usuario ya no repite el contador de solicitudes pendientes", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} notificationCount={3} />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Ana" }));

    const requests = screen.getByRole("link", { name: /Solicitudes/ });
    expect(requests).toHaveAttribute("href", "/me/follow-requests");
    // El aviso vive en la campana; el destino no lleva cifra.
    expect(requests).not.toHaveTextContent("3");
  });

  it("un usuario normal no ve moderación ni administración, ni en la barra ni en el menú", () => {
    renderWithIntl(
      <Header user={{ id: "u1", username: "ana", displayName: "Ana" }} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ana" }));

    expect(screen.queryByRole("link", { name: "Moderación" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Administración" })).not.toBeInTheDocument();
  });

  it("un moderador encuentra moderación en el menú de usuario, no en la barra general", () => {
    renderWithIntl(
      <Header
        user={{ id: "u1", username: "ana", displayName: "Ana" }}
        platformPermissions={["moderation.review_content"]}
      />,
    );
    const generalNav = screen.getAllByRole("navigation", { name: "Navegación general" })[0]!;
    expect(generalNav).not.toHaveTextContent("Moderación");

    fireEvent.click(screen.getByRole("button", { name: "Ana" }));
    expect(screen.getByRole("link", { name: "Moderación" })).toHaveAttribute("href", "/moderation");
    expect(screen.queryByRole("link", { name: "Administración" })).not.toBeInTheDocument();
  });

  it("un administrador encuentra administración y moderación en el menú de usuario", () => {
    renderWithIntl(
      <Header
        user={{ id: "u1", username: "ana", displayName: "Ana" }}
        platformPermissions={["moderation.review_content", "moderation.suspend_social", "editorial.author", "editorial.publish", "platform.manage_roles"]}
      />,
    );
    expect(screen.queryByRole("link", { name: "Administración" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Ana" }));
    expect(screen.getByRole("link", { name: "Administración" })).toHaveAttribute("href", "/admin");
    expect(screen.getByRole("link", { name: "Moderación" })).toHaveAttribute("href", "/moderation");
  });

  it("un curador con editorial.author ve administración sin permisos de moderación", () => {
    renderWithIntl(
      <Header
        user={{ id: "u1", username: "ana", displayName: "Ana" }}
        platformPermissions={["editorial.author"]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Ana" }));

    expect(screen.getByRole("link", { name: "Administración" })).toHaveAttribute("href", "/admin");
    expect(screen.queryByRole("link", { name: "Moderación" })).not.toBeInTheDocument();
  });

  it("en el panel colapsado las herramientas de rol van en el bloque de usuario", () => {
    renderWithIntl(
      <Header
        user={{ id: "u1", username: "ana", displayName: "Ana" }}
        platformPermissions={["moderation.review_content"]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Abrir menú" }));

    const panel = document.getElementById("header-mobile-menu")!;
    const [panelGeneralNav] = [...panel.querySelectorAll('nav[aria-label="Navegación general"]')];
    expect(panelGeneralNav).not.toHaveTextContent("Moderación");
    expect(panel.querySelector('a[href="/moderation"]')).not.toBeNull();
  });

  describe("en una pantalla de foco (/welcome)", () => {
    const withPathname = (pathname: string) => {
      const previous = mocks.pathname;
      mocks.pathname = pathname;
      return () => {
        mocks.pathname = previous;
      };
    };

    it("se reduce al logo, «Terminar más tarde» y el selector de idioma", () => {
      const restore = withPathname("/welcome");
      try {
        renderWithIntl(<Header user={{ id: "u1", username: "ana", displayName: "Ana" }} exploreEnabled />);

        expect(screen.getByRole("link", { name: "music-platform — Inicio" })).toHaveAttribute("href", "/");
        // Sale a Inicio sin llamar a la API: el onboarding sigue pendiente (redesign-welcome-phase2).
        expect(screen.getByRole("link", { name: "Terminar más tarde" })).toHaveAttribute("href", "/");
        expect(screen.getByRole("navigation", { name: "Idioma" })).toBeInTheDocument();
        expect(screen.queryByLabelText("Buscar artista")).not.toBeInTheDocument();
        expect(screen.queryByRole("navigation", { name: "Navegación general" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Ana" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Abrir menú" })).not.toBeInTheDocument();
      } finally {
        restore();
      }
    });

    it("con la bienvenida ya cerrada (resumen) deja de ofrecer «Terminar más tarde»", () => {
      const restore = withPathname("/welcome");
      setWelcomeClosed(true);
      try {
        renderWithIntl(<Header user={{ id: "u1", username: "ana", displayName: "Ana" }} exploreEnabled />);

        expect(screen.queryByRole("link", { name: "Terminar más tarde" })).not.toBeInTheDocument();
        expect(screen.getByRole("link", { name: "music-platform — Inicio" })).toBeInTheDocument();
        expect(screen.getByRole("navigation", { name: "Idioma" })).toBeInTheDocument();
      } finally {
        setWelcomeClosed(false);
        restore();
      }
    });

    it("cambiar de idioma conserva la ruta de la bienvenida", () => {
      const restore = withPathname("/welcome");
      try {
        mocks.replace.mockClear();
        mocks.search = "";
        renderWithIntl(<Header />);
        fireEvent.click(screen.getByRole("button", { name: "en" }));

        expect(mocks.replace).toHaveBeenCalledWith("/welcome", { locale: "en" });
      } finally {
        restore();
      }
    });

    it("fuera de ella sigue mostrando la barra completa", () => {
      renderWithIntl(<Header />);

      expect(screen.getByLabelText("Buscar artista")).toBeInTheDocument();
    });
  });
});
