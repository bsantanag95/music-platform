import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Editor propio de la tier list (openspec: separate-game-editors): solo su formulario, inspirado en `?from=` si se puede ver.

const ID = "5e0ce000-0000-4000-8000-000000000001";
const mocks = vi.hoisted(() => ({ tier: vi.fn(), form: vi.fn() }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.mock("@/i18n/client-messages", () => ({ withClientMessages: (_scope: string, Page: unknown) => Page }));
vi.mock("@/services/auth/page-auth", () => ({ requirePageUser: async () => ({ id: "u1", username: "ana" }) }));
vi.mock("@/services/laminas/tiers", () => ({ getTierInspiration: mocks.tier }));
vi.mock("@/components/laminas/GameEditorShell", () => ({ GameEditorShell: ({ children }: { children: React.ReactNode }) => <main>{children}</main> }));
vi.mock("@/components/laminas/TierListCreateForm", () => ({
  TierListCreateForm: (props: { inspiration: unknown }) => {
    mocks.form(props.inspiration);
    return <div data-form="tier" />;
  },
}));

import Page from "./page";

const NewTierListPage = Page as unknown as (props: { searchParams: Promise<Record<string, string>> }) => Promise<React.ReactElement>;
const open = async (params: Record<string, string>) => render(await NewTierListPage({ searchParams: Promise.resolve(params) }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.tier.mockResolvedValue(null);
});

describe("/tier-lists/new", () => {
  it("muestra solo el formulario de tier list, sin inspiración", async () => {
    const { container } = await open({});
    expect(container.querySelectorAll("[data-form]")).toHaveLength(1);
    expect(mocks.tier).not.toHaveBeenCalled();
    expect(mocks.form).toHaveBeenCalledWith(null);
  });

  it("con `from` visible lo pasa como inspiración", async () => {
    mocks.tier.mockResolvedValue({ title: "x" });
    await open({ from: ID });
    expect(mocks.tier).toHaveBeenCalledWith(ID, "u1");
    expect(mocks.form).toHaveBeenCalledWith({ title: "x" });
  });

  it("un `from` que no se ve o no es un id se ignora", async () => {
    await open({ from: ID });
    expect(mocks.form).toHaveBeenLastCalledWith(null);
    await open({ from: "x" });
    expect(mocks.tier).toHaveBeenCalledTimes(1);
  });
});
