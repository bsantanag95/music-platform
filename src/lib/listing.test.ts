import { describe, expect, it } from "vitest";
import { listingHref, parseListingChoice, parseListingPage, parseListingType, resolveListingPage } from "./listing";

describe("listados con ?page= y ?type= (split-play-hub-phase1)", () => {
  it("una página inválida es la primera", () => {
    for (const value of [undefined, "", "abc", "0", "-1", "1.5", "9999999", ["2", "3"]]) expect(parseListingPage(value)).toBe(1);
    expect(parseListingPage("3")).toBe(3);
  });

  it("solo acepta valores conocidos", () => {
    expect(parseListingType("recording")).toBe("recording");
    expect(parseListingType("otro")).toBeUndefined();
    expect(parseListingChoice(["tier"], ["tier", "top"])).toBeUndefined();
  });

  it("una página más allá de la última muestra la última, y sin nada hay una", () => {
    expect(resolveListingPage(2, 30)).toEqual({ page: 2, pages: 2, offset: 24 });
    expect(resolveListingPage(9, 30)).toEqual({ page: 2, pages: 2, offset: 24 });
    expect(resolveListingPage(5, 0)).toEqual({ page: 1, pages: 1, offset: 0 });
  });

  it("la dirección omite lo predeterminado", () => {
    expect(listingHref("/duels", { type: undefined })).toBe("/duels");
    expect(listingHref("/duels", { type: "artist" }, 2)).toBe("/duels?type=artist&page=2");
  });
});
