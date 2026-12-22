import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SideImage } from "./SideImage";

// El artista sin foto con carátula de respaldo (add-artist-portrait-fallback) se pinta como carátula: a su tamaño de miniatura, nunca
// ampliada a todo el lado como una foto.

describe("SideImage", () => {
  it("la foto de un artista llena el lado", () => {
    const { container } = render(<SideImage view={{ imageUrl: "https://upload.wikimedia.org/a.jpg", imageKind: "photo", initials: "AB" }} entityType="artist" dimmed={false} />);
    expect(container.innerHTML).toContain("object-[center_25%]");
  });

  it("la carátula de respaldo de un artista no se amplía: usa el tamaño de miniatura de un disco", () => {
    const { container } = render(<SideImage view={{ imageUrl: "/c/x.jpg", imageKind: "cover", initials: "AB" }} entityType="artist" dimmed={false} />);
    expect(container.innerHTML).not.toContain("object-[center_25%]");
    expect(container.innerHTML).toContain("size-36");
  });

  it("un artista sin imagen sigue mostrando sus iniciales a todo el lado", () => {
    const { container } = render(<SideImage view={{ imageUrl: null, imageKind: "photo", initials: "AB" }} entityType="artist" dimmed={false} />);
    expect(container.textContent).toBe("AB");
    expect(container.querySelector("img")).toBeNull();
  });
});
