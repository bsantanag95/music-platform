import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  deletes: [] as string[],
  pruneAllNotifications: vi.fn(async () => 4),
  pruneShareEvents: vi.fn(async () => 5),
  pruneSecurityEvents: vi.fn(async () => 6),
}));

vi.mock("@/db", () => ({
  db: {
    delete: (table: { [key: symbol]: unknown }) => {
      const name = String(table[Symbol.for("drizzle:Name")]);
      mocks.deletes.push(name);
      return { where: () => ({ returning: async () => (name === "session" ? [{ id: "s1" }, { id: "s2" }] : []) }) };
    },
  },
}));
vi.mock("@/services/notifications/read", () => ({ pruneAllNotifications: mocks.pruneAllNotifications }));
vi.mock("@/services/share/events", () => ({ pruneShareEvents: mocks.pruneShareEvents }));
vi.mock("@/services/auth/security-events", () => ({ pruneSecurityEvents: mocks.pruneSecurityEvents }));

const { runMaintenance } = await import("./maintenance");

describe("runMaintenance (fix-db-medium-priority)", () => {
  it("poda cada tipo con el mismo instante y cuenta las filas", async () => {
    const now = new Date("2026-12-01T10:00:00Z");
    const report = await runMaintenance(now);

    expect(report).toEqual({
      sessions: 2,
      passwordResetTokens: 0,
      emailVerificationTokens: 0,
      emailChangeTokens: 0,
      usernameAliases: 0,
      notifications: 4,
      shareEvents: 5,
      securityEvents: 6,
    });
    expect(mocks.deletes).toEqual([
      "session",
      "password_reset_token",
      "email_verification_token",
      "email_change_token",
      "username_alias",
    ]);
    expect(mocks.pruneAllNotifications).toHaveBeenCalledWith(now);
    expect(mocks.pruneShareEvents).toHaveBeenCalledWith(now);
    expect(mocks.pruneSecurityEvents).toHaveBeenCalledWith(now);
  });
});
