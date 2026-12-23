import { describe, expect, it, vi } from "vitest";
import { renderWithIntl } from "@/test/i18n-test-utils";
import type { NominationView } from "@/services/awards/read";
import { NomineeVisual } from "./NominationItem";

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

// Visual de un nominado artista sin foto (openspec: add-artist-portrait-fallback).
function artistNomination(subject: { photoUrl: string | null; coverUrl?: string | null }): NominationView {
  return { id: "n1", won: true, text: "Bad Bunny", credit: null, subject: { kind: "artist", id: "a1", name: "Bad Bunny", ...subject } };
}

describe("NomineeVisual: artista", () => {
  it("con foto muestra la foto", () => {
    renderWithIntl(<NomineeVisual nomination={artistNomination({ photoUrl: "https://upload.wikimedia.org/bb.jpg", coverUrl: null })} size="size-16" />);
    expect(document.querySelectorAll('img[src*="bb.jpg"]')).toHaveLength(1);
  });

  it("sin foto muestra la carátula de respaldo", () => {
    renderWithIntl(<NomineeVisual nomination={artistNomination({ photoUrl: null, coverUrl: "https://covers.example/bb-250.webp" })} size="size-16" />);
    expect(document.querySelectorAll('img[src*="bb-250"]')).toHaveLength(1);
  });

  it("sin foto ni carátulas muestra la inicial", () => {
    const { container } = renderWithIntl(<NomineeVisual nomination={artistNomination({ photoUrl: null, coverUrl: null })} size="size-16" />);
    expect(document.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("B");
  });

  it("la inicial salta los signos del principio del nombre", () => {
    const nomination: NominationView = {
      id: "n2",
      won: false,
      text: "*NSYNC",
      credit: null,
      subject: { kind: "artist", id: "a2", name: "*NSYNC", photoUrl: null, coverUrl: null },
    };
    const { container } = renderWithIntl(<NomineeVisual nomination={nomination} size="size-16" />);
    expect(container).toHaveTextContent("N");
    expect(container).not.toHaveTextContent("*");
  });
});
