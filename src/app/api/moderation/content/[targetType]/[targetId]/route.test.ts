import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { PATCH } from "./route";

const mocks = vi.hoisted(() => ({
  requirePermission: vi.fn(),
  hideComment: vi.fn(),
  restoreComment: vi.fn(),
  hideReview: vi.fn(),
  restoreReview: vi.fn(),
  hideList: vi.fn(),
  restoreList: vi.fn(),
  hideConcert: vi.fn(),
  restoreConcert: vi.fn(),
  hideLeague: vi.fn(),
  restoreLeague: vi.fn(),
  hideLive: vi.fn(),
  restoreLive: vi.fn(),
  hideListenLink: vi.fn(),
  restoreListenLink: vi.fn(),
  moderateTierItem: vi.fn(),
}));

vi.mock("@/services/concerts/community", () => ({
  hideConcert: mocks.hideConcert,
  restoreConcert: mocks.restoreConcert,
}));

vi.mock("@/services/auth/authorization", () => ({ requirePermission: mocks.requirePermission }));
vi.mock("@/services/moderation", () => ({
  hideComment: mocks.hideComment,
  restoreComment: mocks.restoreComment,
  hideReview: mocks.hideReview,
  restoreReview: mocks.restoreReview,
  hideList: mocks.hideList,
  restoreList: mocks.restoreList,
  hideLeague: mocks.hideLeague,
  restoreLeague: mocks.restoreLeague,
  hideLive: mocks.hideLive,
  restoreLive: mocks.restoreLive,
  hideListenLink: mocks.hideListenLink,
  restoreListenLink: mocks.restoreListenLink,
  moderateTierItem: mocks.moderateTierItem,
}));

const TARGET_ID = "00000000-0000-4000-8000-000000000004";

beforeEach(() => vi.clearAllMocks());

function patch(targetType: string, targetId: string, body: unknown) {
  return PATCH(
    new NextRequest("http://localhost", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }),
    { params: Promise.resolve({ targetType, targetId }) },
  );
}

describe("PATCH acciones de moderación sobre contenido", () => {
  it("oculta y restaura un concierto (add-shared-concerts-phase2)", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });

    expect((await patch("concert", TARGET_ID, { action: "hide", reason: "No ocurrió" })).status).toBe(200);
    expect(mocks.hideConcert).toHaveBeenCalledWith("moderator", TARGET_ID, "No ocurrió");
    expect((await patch("concert", TARGET_ID, { action: "restore", reason: "Sí ocurrió" })).status).toBe(200);
    expect(mocks.restoreConcert).toHaveBeenCalledWith("moderator", TARGET_ID, "Sí ocurrió");
  });

  it("rechaza a quien no tiene permiso", async () => {
    mocks.requirePermission.mockRejectedValue(new ApiError("ROLE_REQUIRED", 403, "Sin permiso"));

    const response = await patch("comment", TARGET_ID, { action: "hide", reason: "Spam" });

    expect(response.status).toBe(403);
    expect(mocks.hideComment).not.toHaveBeenCalled();
  });

  it("rechaza un body sin motivo", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });

    const response = await patch("comment", TARGET_ID, { action: "hide", reason: "" });

    expect(response.status).toBe(400);
    expect(mocks.hideComment).not.toHaveBeenCalled();
  });

  it("rechaza un targetType desconocido", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });

    const response = await patch("artist", TARGET_ID, { action: "hide", reason: "Spam" });

    expect(response.status).toBe(400);
    expect(mocks.hideComment).not.toHaveBeenCalled();
  });

  it("rechaza un targetId no-UUID", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });

    const response = await patch("comment", "no-es-uuid", { action: "hide", reason: "Spam" });

    expect(response.status).toBe(400);
    expect(mocks.hideComment).not.toHaveBeenCalled();
  });

  it("oculta un comentario", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });
    mocks.hideComment.mockResolvedValue(undefined);

    const response = await patch("comment", TARGET_ID, { action: "hide", reason: "Spam" });

    expect(response.status).toBe(200);
    expect(mocks.hideComment).toHaveBeenCalledWith("moderator", TARGET_ID, "Spam");
  });

  it("restaura una reseña", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });
    mocks.restoreReview.mockResolvedValue(undefined);

    const response = await patch("review", TARGET_ID, { action: "restore", reason: "Falsa alarma" });

    expect(response.status).toBe(200);
    expect(mocks.restoreReview).toHaveBeenCalledWith("moderator", TARGET_ID, "Falsa alarma");
  });

  it("oculta una lista", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });
    mocks.hideList.mockResolvedValue(undefined);

    const response = await patch("list", TARGET_ID, { action: "hide", reason: "Spam" });

    expect(response.status).toBe(200);
    expect(mocks.hideList).toHaveBeenCalledWith("moderator", TARGET_ID, "Spam");
  });

  it("oculta y restaura una liga (add-tournaments-phase5)", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });
    expect((await patch("league", TARGET_ID, { action: "hide", reason: "Spam" })).status).toBe(200);
    expect(mocks.hideLeague).toHaveBeenCalledWith("moderator", TARGET_ID, "Spam");
    expect((await patch("league", TARGET_ID, { action: "restore", reason: "Revisada" })).status).toBe(200);
    expect(mocks.restoreLeague).toHaveBeenCalledWith("moderator", TARGET_ID, "Revisada");
    expect(mocks.hideList).not.toHaveBeenCalled();
  });

  it("oculta y restaura un torneo en vivo (add-tournaments-phase6)", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });
    expect((await patch("live", TARGET_ID, { action: "hide", reason: "Spam" })).status).toBe(200);
    expect(mocks.hideLive).toHaveBeenCalledWith("moderator", TARGET_ID, "Spam");
    expect((await patch("live", TARGET_ID, { action: "restore", reason: "Revisado" })).status).toBe(200);
    expect(mocks.restoreLive).toHaveBeenCalledWith("moderator", TARGET_ID, "Revisado");
    expect(mocks.hideLeague).not.toHaveBeenCalled();
  });

  it("oculta y restaura un enlace «Escuchar» (add-tournament-listen-links)", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });
    expect((await patch("listen-link", TARGET_ID, { action: "hide", reason: "Es otra canción" })).status).toBe(200);
    expect(mocks.hideListenLink).toHaveBeenCalledWith("moderator", TARGET_ID, "Es otra canción");
    expect((await patch("listen-link", TARGET_ID, { action: "restore", reason: "Revisado" })).status).toBe(200);
    expect(mocks.restoreListenLink).toHaveBeenCalledWith("moderator", TARGET_ID, "Revisado");
  });

  it("oculta un elemento de una tier list o solo su imagen (add-tier-list-kinds)", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });
    for (const action of ["hide", "restore", "hide_image", "restore_image"]) {
      expect((await patch("tier-item", TARGET_ID, { action, reason: "Derechos de autor" })).status).toBe(200);
      expect(mocks.moderateTierItem).toHaveBeenLastCalledWith("moderator", TARGET_ID, "Derechos de autor", action);
    }
  });

  it("retirar una imagen solo vale para un elemento de una tier list", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });
    expect((await patch("comment", TARGET_ID, { action: "hide_image", reason: "x" })).status).toBe(400);
    expect(mocks.hideComment).not.toHaveBeenCalled();
    expect(mocks.restoreComment).not.toHaveBeenCalled();
  });

  it("propaga 404 cuando el objetivo no existe", async () => {
    mocks.requirePermission.mockResolvedValue({ id: "moderator" });
    mocks.hideComment.mockRejectedValue(new ApiError("COMMENT_NOT_FOUND", 404, "El comentario no existe"));

    const response = await patch("comment", TARGET_ID, { action: "hide", reason: "Spam" });

    expect(response.status).toBe(404);
  });
});