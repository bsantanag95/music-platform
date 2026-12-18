import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Editor propio del Top (openspec: separate-game-editors): solo su formulario, inspirado en `?from=` si se puede ver.

const ID = "5e0ce000-0000-4000-8000-000000000001";
const mocks = vi.hoisted(() => ({ top: vi.fn(), form: vi.fn() }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, getTimeZone: async () => "America/Lima" }));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_scope: string, Page: unknown) => Page }));
vi.mock("@/services/auth/page-auth", () => ({ requirePageUser: async () => ({ id: "u1", username: "ana" }) }));
vi.mock("@/services/laminas/laminas", () => ({ getLaminaInspiration: mocks.top }));
vi.mock("@/services/laminas/year", () => ({ currentYearIn: () => 2026 }));
vi.mock("@/components/laminas/GameEditorShell", () => ({ GameEditorShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("@/components/laminas/LaminaCreateForm", () => ({
  LaminaCreateForm: (props: { inspiration: unknown; currentYear: number }) => {
    mocks.form(props);
    return <div data-form="top" />;
  },
}));

import Page from "./page";

const NewTopPage = Page as unknown as (props: { searchParams: Promise<Record<string, string>> }) => Promise<React.ReactElement>;
const open = async (params: Record<string, string>) => render(await NewTopPage({ searchParams: Promise.resolve(params) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.top.mockResolvedValue(null);
});

describe("/tops/new", () => {
  it("muestra solo el formulario del Top con el año de la persona", async () => {
    const { container } = await open({});
    expect(container.querySelectorAll("[data-form]")).toHaveLength(1);
    expect(mocks.form).toHaveBeenCalledWith({ currentYear: 2026, inspiration: null });
    expect(mocks.top).not.toHaveBeenCalled();
  });

  it("con `from` visible lo pasa como inspiración", async () => {
    mocks.top.mockResolvedValue({ title: "x" });
    await open({ from: ID });
    expect(mocks.top).toHaveBeenCalledWith(ID, "u1");
    expect(mocks.form).toHaveBeenCalledWith({ currentYear: 2026, inspiration: { title: "x" } });
  });
});
