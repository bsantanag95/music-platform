import { ApiError } from "@/lib/api/errors";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { collectionHref, listSegment } from "@/lib/catalog-links";
import UserListDetailPage from "./page";

vi.mock("@/services/share/metadata", () => ({ buildShareMetadata: vi.fn().mockResolvedValue({}), buildAccountShareMetadata: vi.fn().mockResolvedValue({}) }));
vi.mock("@/components/share/ShareAction", () => ({ ShareAction: () => null }));
vi.mock("@/services/profiles/renamed-redirect", () => ({
  redirectIfRenamed: (...a: unknown[]) => mocks.redirectIfRenamed(...a),
}));

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn().mockResolvedValue((key: string) => key),
  getLocale: vi.fn().mockResolvedValue("es"),
}));

const notFound = vi.fn(() => {
  throw new Error("NEXT_NOT_FOUND");
});
const redirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const permanentRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_PERMANENT_REDIRECT:${url}`);
});
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  redirect: (url: string) => redirect(url),
  permanentRedirect: (url: string) => permanentRedirect(url),
}));

const mocks = vi.hoisted(() => ({
  resolveSession: vi.fn(),
  getProfileByUsername: vi.fn(),
  getUserListDetail: vi.fn(),
  savedStateFor: vi.fn(),
  saveCountsFor: vi.fn(),
  countsByListId: vi.fn(),
  redirectIfRenamed: vi.fn(),
  generatedRefsFor: vi.fn(),
}));
vi.mock("@/services/auth/sessions", () => ({ resolveSession: () => mocks.resolveSession() }));
vi.mock("@/services/social/profiles", () => ({
  getProfileByUsername: (...a: unknown[]) => mocks.getProfileByUsername(...a),
}));
vi.mock("@/services/discovery/collections/generated", () => ({
  generatedRefsFor: (...a: unknown[]) => mocks.generatedRefsFor(...a),
}));
vi.mock("@/services/lists/lists", () => ({
  getUserListDetail: (...a: unknown[]) => mocks.getUserListDetail(...a),
}));
vi.mock("@/services/lists/saved-lists", () => ({
  savedStateFor: (...a: unknown[]) => mocks.savedStateFor(...a),
  saveCountsFor: (...a: unknown[]) => mocks.saveCountsFor(...a),
}));
vi.mock("@/services/journeys/progress", () => ({
  countsByListId: (...a: unknown[]) => mocks.countsByListId(...a),
}));
vi.mock("@/components/lists/ListDetailHeader", () => ({ ListDetailHeader: () => null }));
vi.mock("@/components/lists/ListItemsView", () => ({ ListItemsView: () => null }));
vi.mock("@/components/ui/EmptyState", () => ({ EmptyState: () => null }));

const LIST_ID = "a1b2c3d4-0000-4000-8000-000000000001";
const SEGMENT = listSegment("Discos", LIST_ID);

function run(username = "ana", listId = SEGMENT) {
  return UserListDetailPage({ params: Promise.resolve({ username, listId }) });
}

describe("UserListDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.redirectIfRenamed.mockResolvedValue(undefined);
    mocks.resolveSession.mockResolvedValue({ user: { id: "viewer" } });
    mocks.savedStateFor.mockResolvedValue(new Map());
    mocks.saveCountsFor.mockResolvedValue(new Map());
    mocks.countsByListId.mockResolvedValue(new Map());
    mocks.generatedRefsFor.mockResolvedValue(new Map());
  });

  it("segmento inválido → notFound", async () => {
    await expect(run("ana", "no-slug")).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });

  it("perfil inexistente → redirectIfRenamed y notFound", async () => {
    mocks.getProfileByUsername.mockRejectedValue(new ApiError("USER_NOT_FOUND", 404, "x"));
    await expect(run()).rejects.toThrow("NEXT_NOT_FOUND");
    expect(mocks.redirectIfRenamed).toHaveBeenCalledWith("ana", `/lists/${SEGMENT}`);
  });

  it("lista no visible → notFound", async () => {
    mocks.getProfileByUsername.mockResolvedValue({ id: "ana", username: "ana", displayName: null, relation: "none" });
    mocks.getUserListDetail.mockRejectedValue(new ApiError("LIST_NOT_FOUND", 404, "x"));
    await expect(run()).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("dueño → redirige a /me/lists/[id] con el UUID decodificado", async () => {
    mocks.getProfileByUsername.mockResolvedValue({ id: "ana", username: "ana", displayName: null, relation: "self" });
    await expect(run()).rejects.toThrow(`NEXT_REDIRECT:/es/me/lists/${LIST_ID}`);
  });

  it("lista visible → renderiza el detalle y no redirige", async () => {
    mocks.getProfileByUsername.mockResolvedValue({ id: "ana", username: "ana", displayName: "Ana", relation: "following" });
    mocks.getUserListDetail.mockResolvedValue({
      id: LIST_ID,
      entityType: "release-group",
      title: "Discos",
      items: [{ id: "i1", position: 1, target: { id: "t1", title: "X", artistName: null, coverThumbUrl: null } }],
    });
    const element = await run();
    expect(element).toBeTruthy();
    expect(mocks.getUserListDetail).toHaveBeenCalledWith("ana", LIST_ID, "viewer");
    expect(permanentRedirect).not.toHaveBeenCalled();
  });

  it("UUID hexadecimal viejo → 308 a la dirección canónica con slug", async () => {
    mocks.getProfileByUsername.mockResolvedValue({ id: "ana", username: "ana", displayName: "Ana", relation: "following" });
    mocks.getUserListDetail.mockResolvedValue({
      id: LIST_ID,
      entityType: "release-group",
      title: "Discos",
      items: [],
    });
    await expect(run("ana", LIST_ID)).rejects.toThrow(
      `NEXT_PERMANENT_REDIRECT:/es/users/ana/lists/${SEGMENT}`,
    );
  });

  it("colección generada → 308 a su ruta bajo Explorar con el título del idioma", async () => {
    mocks.getProfileByUsername.mockResolvedValue({ id: "exp", username: "exploracion", displayName: "Exploración", relation: "none" });
    mocks.getUserListDetail.mockResolvedValue({ id: LIST_ID, entityType: "release-group", title: "Cumplen años en octubre", items: [] });
    mocks.generatedRefsFor.mockResolvedValue(new Map([[LIST_ID, { templateKey: "anniversaries", periodKey: "2026-10" }]]));

    await expect(run("exploracion", listSegment("Cumplen años en octubre", LIST_ID))).rejects.toThrow(
      `NEXT_PERMANENT_REDIRECT:/es${collectionHref("Cumplen años en octubre de 2026", LIST_ID)}`,
    );
    expect(mocks.generatedRefsFor).toHaveBeenCalledWith([LIST_ID]);
  });

  it("colección generada con plantilla desconocida → redirige con el título guardado", async () => {
    mocks.getProfileByUsername.mockResolvedValue({ id: "exp", username: "exploracion", displayName: null, relation: "none" });
    mocks.getUserListDetail.mockResolvedValue({ id: LIST_ID, entityType: "release-group", title: "Vieja", items: [] });
    mocks.generatedRefsFor.mockResolvedValue(new Map([[LIST_ID, { templateKey: "ya-no-existe", periodKey: "evergreen" }]]));

    await expect(run("exploracion", listSegment("Vieja", LIST_ID))).rejects.toThrow(
      `NEXT_PERMANENT_REDIRECT:/es${collectionHref("Vieja", LIST_ID)}`,
    );
  });

  it("una lista de una persona no se redirige a Explorar", async () => {
    mocks.getProfileByUsername.mockResolvedValue({ id: "ana", username: "ana", displayName: "Ana", relation: "following" });
    mocks.getUserListDetail.mockResolvedValue({ id: LIST_ID, entityType: "release-group", title: "Discos", items: [] });

    await run();

    expect(permanentRedirect).not.toHaveBeenCalled();
  });
});
