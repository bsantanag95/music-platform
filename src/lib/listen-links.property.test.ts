// @vitest-environment node
import { describe, expect, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { listenSearches, listenUrl, parseListenUrl } from "./listen-links";

// Lo que se abre nunca sale de los dos servicios, venga lo que venga pegado.
const HOSTS = ["www.youtube.com", "open.spotify.com"];

const pasted = fc.oneof(
  fc.string(),
  fc.webUrl({ withQueryParameters: true, withFragments: true }),
  fc
    .tuple(
      fc.constantFrom("https://", "http://", "", "//", "javascript:"),
      fc.constantFrom("youtube.com", "youtu.be", "open.spotify.com", "youtube.com.ejemplo.net", "a@youtu.be"),
      fc.constantFrom("/watch?v=", "/", "/shorts/", "/playlist?list=", "/track/", "/intl-es/album/", "/artist/"),
      fc.oneof(fc.stringMatching(/^[A-Za-z0-9_-]{11}$/), fc.stringMatching(/^[A-Za-z0-9]{22}$/), fc.string()),
    )
    .map((parts) => parts.join("")),
);

describe("parseListenUrl (propiedades)", () => {
  it("la dirección armada es de YouTube o Spotify y vuelve a dar el mismo contenido", () => {
    assertProperty(
      fc.property(pasted, (text) => {
        const media = parseListenUrl(text);
        if (!media) return;
        const url = listenUrl(media);
        expect(HOSTS).toContain(new URL(url).hostname);
        expect(parseListenUrl(url)).toEqual(media);
      }),
    );
  });

  it("la búsqueda nunca cambia de sitio", () => {
    assertProperty(
      fc.property(fc.string(), fc.option(fc.string()), (name, artistName) => {
        const { youtube, spotify } = listenSearches(name, artistName);
        expect(new URL(youtube).origin + new URL(youtube).pathname).toBe("https://www.youtube.com/results");
        expect(new URL(spotify).hostname).toBe("open.spotify.com");
      }),
    );
  });
});
