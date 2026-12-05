import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { AnchorHTMLAttributes, ReactNode } from "react";
import { JoinInvite } from "./JoinInvite";

vi.mock("next-intl/server", () => ({
  getTranslations: vi.fn().mockResolvedValue((key: string) => key),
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

describe("JoinInvite", () => {
  it("en el riel lista los tres beneficios de la cuenta", async () => {
    render(<>{await JoinInvite({ variant: "rail" })}</>);

    expect(screen.getByRole("heading", { name: "community.rail.joinTitle" })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "community.rail.joinBenefits.rate",
      "community.rail.joinBenefits.review",
      "community.rail.joinBenefits.follow",
    ]);
    expect(screen.getByRole("link", { name: "community.rail.joinAction" })).toHaveAttribute("href", "/auth/register");
  });

  it("la versión compacta lleva una línea en lugar de la lista", async () => {
    render(<>{await JoinInvite({ variant: "compact" })}</>);

    expect(screen.getByText("community.rail.joinDescription")).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "community.rail.joinAction" })).toHaveAttribute("href", "/auth/register");
  });
});
