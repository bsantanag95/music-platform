import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { EntityTournaments } from "@/services/tournaments/tournaments";

const mocks = vi.hoisted(() => ({ data: vi.fn() }));

vi.mock("next-intl/server", async () => {
  const { createTranslator } = await import("next-intl");
  const messages = { laminas: (await import("../../../messages/es/laminas.json")).default };
  return {
    getTranslations: vi.fn(async (namespace: string) => createTranslator({ locale: "es", messages, namespace: namespace as "laminas" })),
  };
});
vi.mock("@/services/tournaments/tournaments", () => ({ getEntityTournaments: mocks.data }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import { EntityTournamentsSection, PlayersBlock } from "./EntityTournamentsSection";

const ENTITY = "10000000-0000-4000-8000-000000000001";
const base: EntityTournaments = { palmares: [], tournamentCount: 2, duels: [], players: null, crownedBy: null, versus: [] };

async function renderSection(data: Partial<EntityTournaments>) {
  const node = await PlayersBlock({ data: { ...base, ...data }, SubHeading: "h3" });
  return renderWithIntl(<>{node}</>);
}

describe("EntityTournamentsSection — lo que dicen los cuadros", () => {
  beforeEach(() => mocks.data.mockReset());

  it("suma las cifras y lista los cuadros visibles con «ves N de M»", async () => {
    await renderSection({
      players: { tournaments: 2, finished: 12, champion: 5, finals: 7, won: 16, played: 25 },
      crownedBy: { visible: 2, brackets: [{ id: "b1", title: "Mi mundial", username: "ana", displayName: null }] },
    });
    expect(screen.getByText("Lo que dicen los cuadros")).toBeInTheDocument();
    expect(screen.getByText("Campeón en 5 de 12 cuadros terminados · finalista en 7 · ganó el 64 % de sus cruces · en 2 torneos")).toBeInTheDocument();
    expect(screen.getByText("ves 2 de 5")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /@ana/ })).toHaveAttribute("href", "/users/ana/cards/b1");
  });

  it("si ninguno de los cuadros campeones es visible, lo dice sin nombres", async () => {
    await renderSection({
      players: { tournaments: 1, finished: 4, champion: 3, finals: 3, won: 6, played: 8 },
      crownedBy: { visible: 0, brackets: [] },
    });
    expect(screen.getByText("ninguno de los 3 cuadros es visible para ti")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Lo coronaron" })).not.toBeInTheDocument();
  });

  it("las cifras solas ya hacen que se muestre la sección; sin nada, no", async () => {
    mocks.data.mockResolvedValue({ ...base, tournamentCount: 0, players: { tournaments: 1, finished: 3, champion: 0, finals: 1, won: 2, played: 6 } });
    expect(await EntityTournamentsSection({ entityType: "release-group", entityId: ENTITY, viewerId: null })).not.toBeNull();
    mocks.data.mockResolvedValue({ ...base, tournamentCount: 0 });
    expect(await EntityTournamentsSection({ entityType: "release-group", entityId: ENTITY, viewerId: null })).toBeNull();
  });

  it("sin títulos ni cruces jugados lo dice sin porcentaje ni lista", async () => {
    await renderSection({ players: { tournaments: 1, finished: 3, champion: 0, finals: 0, won: 0, played: 0 } });
    expect(screen.getByText("Sin títulos en 3 cuadros terminados · sin finales · en 1 torneo")).toBeInTheDocument();
    expect(screen.queryByText("Lo coronaron")).not.toBeInTheDocument();
  });
});
