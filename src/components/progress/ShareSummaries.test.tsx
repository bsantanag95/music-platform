import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = { laminas: (await import("../../../messages/es/laminas.json")).default };
  return { getTranslations: async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as never }) };
});
vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

import { ShareSummaries } from "./ShareSummaries";

const render = async (props: Partial<Parameters<typeof ShareSummaries>[0]>) =>
  renderWithIntl(await ShareSummaries({ username: "ana", years: [], currentYear: 2026, discographies: [], ...props }));

describe("ShareSummaries (spec progress-hub)", () => {
  it("enlaza cada año y cada discografía a su página pública", async () => {
    await render({ years: [2026, 2025], discographies: [{ artistId: "a1", artistName: "Robyn", discCount: 8 } as never] });
    expect(screen.getByRole("heading", { name: "Para compartir" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "2025" })).toHaveAttribute("href", "/users/ana/year/2025");
    expect(screen.getAllByRole("link")[0]).toHaveAttribute("href", "/users/ana/year/2026");
    expect(screen.getByRole("link", { name: /Robyn/ })).toHaveAttribute("href", "/users/ana/artist/a1");
  });

  it("solo muestra la parte que tiene datos, y nada si no hay ninguna", async () => {
    const { unmount } = await render({ years: [2025] });
    expect(screen.queryByRole("heading", { name: "Tus discografías valoradas" })).not.toBeInTheDocument();
    unmount();
    await render({});
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });
});
