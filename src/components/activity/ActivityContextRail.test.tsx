import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { ActivityContextRail } from "./ActivityContextRail";

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn().mockResolvedValue((key: string, values?: Record<string, unknown>) =>
    values ? `${key}(${JSON.stringify(values)})` : key,
  ),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...rest
  }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/catalog/CoverThumb", () => ({ CoverThumb: () => <span data-testid="cover" /> }));
vi.mock("@/components/feed/FeedActivityList", () => ({ AuthorAvatar: () => <span data-testid="avatar" /> }));
vi.mock("./JoinInvite", () => ({
  JoinInvite: ({ variant }: { variant: string }) => <div data-testid="join-invite">{variant}</div>,
}));

const album = {
  releaseGroupId: "rg1",
  title: "In Rainbows",
  coverThumbUrl: null,
  artistName: "Radiohead",
  artistId: "art1",
  people: 5,
};

async function renderRail(props: Parameters<typeof ActivityContextRail>[0]) {
  const element = await ActivityContextRail(props);
  return render(<>{element}</>);
}

describe("ActivityContextRail", () => {
  it("lista los álbumes con más conversación con la cantidad de personas", async () => {
    await renderRail({ conversations: [album], followingCount: 10 });

    expect(screen.getByRole("heading", { name: "community.rail.conversationTitle" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "In Rainbows" }).getAttribute("href")).toContain("rg1");
    expect(screen.getByText(/community\.rail\.people\(\{"count":5\}\)/)).toBeInTheDocument();
  });

  it("con menos de 5 personas el álbum aparece pero sin la cifra", async () => {
    await renderRail({ conversations: [{ ...album, people: 3 }], followingCount: 10 });

    expect(screen.getByRole("link", { name: "In Rainbows" })).toBeInTheDocument();
    expect(screen.queryByText(/community\.rail\.people/)).not.toBeInTheDocument();
  });

  it("sin álbumes y siguiendo a 3 o más personas no renderiza nada", async () => {
    const { container } = await renderRail({ conversations: [], followingCount: 3 });

    expect(container).toBeEmptyDOMElement();
  });

  it("con menos de 3 seguidos invita a descubrir personas", async () => {
    await renderRail({ conversations: [], followingCount: 2 });

    expect(screen.getByRole("heading", { name: "community.rail.followTitle" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "community.empty.discoverAction" })).toHaveAttribute("href", "/users");
  });

  it("sin sesión invita a crear una cuenta con la tarjeta de beneficios", async () => {
    await renderRail({ conversations: [], followingCount: null });

    expect(screen.getByTestId("join-invite")).toHaveTextContent("rail");
  });

  describe("por debajo de lg (redesign-activity-phase3)", () => {
    it("con inlineBelowLg, la conversación y la invitación sin sesión se ocultan hasta lg", async () => {
      await renderRail({ conversations: [album], followingCount: null, inlineBelowLg: true });

      expect(screen.getByRole("heading", { name: "community.rail.conversationTitle" }).closest("section")).toHaveClass(
        "hidden",
        "lg:block",
      );
      expect(screen.getByTestId("join-invite").parentElement).toHaveClass("hidden", "lg:block");
    });

    it("«Sigue a más gente» sigue visible en el teléfono", async () => {
      await renderRail({ conversations: [], followingCount: 1, inlineBelowLg: true });

      expect(screen.getByRole("heading", { name: "community.rail.followTitle" }).closest("section")).not.toHaveClass(
        "hidden",
      );
    });
  });

  describe("«Gente que sigues» (balance-activity-layout)", () => {
    const people = Array.from({ length: 10 }, (_, i) => ({
      id: `u${i}`,
      username: `persona${i}`,
      displayName: i === 0 ? "Ana" : null,
      avatarUrl: null,
    }));

    it("con 3 o más seguidos y sin conversación, el riel no queda vacío", async () => {
      await renderRail({ conversations: [], followingCount: 10, following: people });

      expect(screen.getByRole("heading", { name: "community.rail.followingTitle" })).toBeInTheDocument();
      expect(screen.getAllByTestId("avatar")).toHaveLength(6);
      expect(screen.getByRole("link", { name: "Ana" })).toHaveAttribute("href", "/users/persona0");
      expect(screen.getByRole("link", { name: "@persona1" })).toBeInTheDocument();
      expect(screen.getByText('community.rail.followingCount({"count":10})')).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "community.rail.followingAction" })).toHaveAttribute(
        "href",
        "/activity?tab=following",
      );
    });

    it("con menos de 3 seguidos queda «Sigue a más gente» y no la lista", async () => {
      await renderRail({ conversations: [], followingCount: 2, following: people.slice(0, 2) });

      expect(screen.getByRole("heading", { name: "community.rail.followTitle" })).toBeInTheDocument();
      expect(screen.queryByRole("heading", { name: "community.rail.followingTitle" })).not.toBeInTheDocument();
    });
  });
});
