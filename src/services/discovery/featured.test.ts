import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const mocks = vi.hoisted(() => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn(), transaction: vi.fn() },
  requirePermissionForUser: vi.fn(),
}));

vi.mock("@/db", () => ({ db: mocks.db }));
vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/services/auth/authorization", () => ({ requirePermissionForUser: mocks.requirePermissionForUser }));
vi.mock("@/services/lists/editorial", () => ({ recordEditorialAction: vi.fn() }));

import {
  featureList,
  listFeaturedAdmin,
  pauseTemplate,
  reorderFeatured,
  resumeTemplate,
  runTemplateNow,
  unfeatureList,
  updateFeaturedSchedule,
} from "./featured";

const LIST = "00000000-0000-4000-8000-000000000001";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requirePermissionForUser.mockResolvedValue(undefined);
});

describe("escrituras de destacadas: permisos", () => {
  const denied = () => mocks.requirePermissionForUser.mockRejectedValue(new ApiError("ROLE_REQUIRED", 403, "Sin permiso"));

  it.each([
    ["featureList", () => featureList("u", LIST)],
    ["updateFeaturedSchedule", () => updateFeaturedSchedule("u", LIST, { weight: 1 })],
    ["unfeatureList", () => unfeatureList("u", LIST)],
    ["reorderFeatured", () => reorderFeatured("u", [LIST])],
    ["pauseTemplate", () => pauseTemplate("u", "new-releases")],
    ["resumeTemplate", () => resumeTemplate("u", "new-releases")],
    ["runTemplateNow", () => runTemplateNow("u", "new-releases")],
  ])("%s exige editorial.publish y no toca la BD sin él", async (_name, call) => {
    denied();

    await expect(call()).rejects.toMatchObject({ code: "ROLE_REQUIRED" });

    expect(mocks.requirePermissionForUser).toHaveBeenCalledWith("u", "editorial.publish");
    for (const method of Object.values(mocks.db)) expect(method).not.toHaveBeenCalled();
  });
});

describe("listFeaturedAdmin: vigencia según la base", () => {
  const row = (listId: string, patch: Record<string, unknown>) => ({
    listId,
    id: listId, // lo lee la consulta del riel
    title: listId,
    audience: "public",
    moderationStatus: "visible",
    isOfficial: false,
    officialWithdrawnAt: null,
    source: "template",
    templateKey: "anniversaries",
    periodKey: "2026",
    family: "ephemeris",
    rank: 1,
    weight: 0,
    startsAt: new Date(Date.now() - 60_000),
    expiresAt: null,
    expired: false,
    scheduled: false,
    itemCount: 6,
    ...patch,
  });

  function selectReturns(rows: unknown[]) {
    const query: Record<string, unknown> = {};
    for (const method of ["from", "innerJoin", "where", "orderBy", "limit"]) query[method] = () => query;
    query.then = (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve);
    mocks.db.select.mockReturnValue(query);
  }

  it("no compara con la hora de Node: un reloj desfasado no cambia el estado", async () => {
    const ahead = new Date(Date.now() + 60_000);
    selectReturns([
      // Vencida para la base, cuyo reloj va adelantado: con la hora de Node seguiría vigente.
      row("vencida", { expiresAt: ahead, expired: true }),
      // Ya empezada para la base: con la hora de Node saldría programada.
      row("vigente", { startsAt: ahead }),
      row("programada", { scheduled: true }),
    ]);

    const rows = await listFeaturedAdmin();

    expect(rows.map((item) => [item.listId, item.status, item.orderable])).toEqual([
      ["vigente", "in_rail", true],
      ["programada", "scheduled", true],
      ["vencida", "expired", false],
    ]);
  });

  it("una generada con sección propia lleva su estado, no «fuera del tope», y sigue en el orden; una curada no", async () => {
    selectReturns([
      row("novedades", { templateKey: "new-releases" }),
      row("premiada", { source: "curated", templateKey: null, family: "awards", isOfficial: true }),
      row("vencida", { expired: true }),
    ]);

    const rows = await listFeaturedAdmin();

    expect(rows.map((item) => [item.listId, item.status, item.orderable])).toEqual([
      ["novedades", "own_section", true],
      ["premiada", "in_rail", true],
      ["vencida", "expired", false],
    ]);
  });
});

describe("plantillas", () => {
  it.each([
    ["pauseTemplate", pauseTemplate],
    ["resumeTemplate", resumeTemplate],
    ["runTemplateNow", runTemplateNow],
  ] as const)("%s rechaza una clave desconocida con TEMPLATE_NOT_FOUND", async (_name, call) => {
    await expect(call("u", "no-existe")).rejects.toMatchObject({ code: "TEMPLATE_NOT_FOUND", status: 404 });
    expect(mocks.db.transaction).not.toHaveBeenCalled();
  });
});
