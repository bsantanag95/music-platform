import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { ArtistPlate as WantToListenPlate } from "./ArtistPlate";
import { ArtistPlate as FavoritesPlate } from "../favorites/ArtistPlate";

// La placa sin imagen de un artista muestra su primera letra o dígito, no un signo del principio ("*NSYNC" → "N").
describe.each([
  ["want-to-listen", WantToListenPlate],
  ["favoritos", FavoritesPlate],
])("ArtistPlate · %s", (_name, Plate) => {
  it.each([
    ["Pink Floyd", "P"],
    ["*NSYNC", "N"],
    ["(sic)", "S"],
    ["!!!", "?"],
  ])("%s → %s", (title, initial) => {
    const { container } = render(<Plate title={title} />);
    expect(container.textContent).toBe(initial);
  });
});
