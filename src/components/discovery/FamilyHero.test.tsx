import type { ReactNode } from "react";
import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import { FamilyHero } from "./FamilyHero";

vi.mock("@/i18n/navigation", () => ({ Link: ({ href, children, ...rest }: { href: string; children: ReactNode }) => <a href={href} {...rest}>{children}</a> }));

const portrait = (name: string) => ({ id: name, name, photoUrl: "/uploads/a.webp", focus: null, imageCredit: { author: `Autora ${name}`, license: "CC BY 4.0", sourceUrl: "https://commons.wikimedia.org/x", licenseUrl: null } });

describe("FamilyHero", () => {
  it("un sonido: nombre, título, fotos enlazadas a sus artistas, créditos y página del género", () => {
    renderWithIntl(<FamilyHero name="Rock" heading="Álbumes · Rock" portraits={[portrait("Queen"), portrait("Yes")]} genrePage={{ href: "/genre/rock", label: "Página completa de Rock" }} />);
    expect(screen.getByRole("heading", { level: 1, name: "Álbumes · Rock" })).toBeInTheDocument();
    const faces = within(screen.getByRole("list", { name: "Artistas de Rock" })).getAllByRole("link");
    expect(faces.map((a) => a.textContent)).toEqual(["Queen", "Yes"]);
    expect(screen.getByText("Autora Queen")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Página completa de Rock" })).toHaveAttribute("href", "/genre/rock");
  });

  it("sin fotos ni página de género queda el texto, sin lista ni créditos", () => {
    const { container } = renderWithIntl(<FamilyHero name="Caribe" heading="Álbumes · Caribe" portraits={[]} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Álbumes · Caribe");
    expect(container.querySelector("ul, details, a")).toBeNull();
  });
});
