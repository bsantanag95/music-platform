import { describe, expect, it } from "vitest";
import { acceptsListenMedia, listenSearches, listenUrl, parseListenUrl } from "./listen-links";

const VIDEO = "dQw4w9WgXcQ";
const LIST = "PLabcdefghijklmnop";
const SPOTIFY = "4uLU6hMCjMI75M1A2tKUQC";

describe("parseListenUrl", () => {
  it.each([
    [`https://www.youtube.com/watch?v=${VIDEO}`, "video", VIDEO],
    [`https://youtu.be/${VIDEO}?si=abc&t=30`, "video", VIDEO],
    [`https://music.youtube.com/watch?v=${VIDEO}&list=RDAMVM${VIDEO}`, "video", VIDEO],
    [`https://m.youtube.com/shorts/${VIDEO}?feature=share`, "video", VIDEO],
    [`  youtube.com/watch?v=${VIDEO} `, "video", VIDEO],
    [`https://www.youtube.com/playlist?list=${LIST}`, "playlist", LIST],
    [`https://open.spotify.com/track/${SPOTIFY}?si=1`, "track", SPOTIFY],
    [`https://open.spotify.com/intl-es/album/${SPOTIFY}`, "album", SPOTIFY],
    [`https://open.spotify.com/artist/${SPOTIFY}`, "artist", SPOTIFY],
  ])("reconoce %s", (url, mediaType, mediaId) => {
    expect(parseListenUrl(url)).toMatchObject({ mediaType, mediaId });
  });

  it.each([
    "",
    "hola",
    "https://youtube.com.ejemplo.net/watch?v=dQw4w9WgXcQ",
    "https://youtube.com@ejemplo.net/watch?v=dQw4w9WgXcQ",
    "https://ejemplo.net/?u=https://youtu.be/dQw4w9WgXcQ",
    "https://www.youtube.com/@canal",
    "https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv",
    "https://www.youtube.com/results?search_query=x",
    "https://www.youtube.com/redirect?q=https://ejemplo.net",
    `https://www.youtube.com/playlist?list=RD${VIDEO}`,
    "https://www.youtube.com/watch?v=corto",
    "https://spotify.link/abc123",
    `https://open.spotify.com/playlist/${SPOTIFY}`,
    `https://open.spotify.com/user/${SPOTIFY}`,
    `https://open.spotify.com/episode/${SPOTIFY}`,
    `https://open.spotify.com/track/${SPOTIFY}/x`,
    `javascript:alert(1)//youtube.com/watch?v=${VIDEO}`,
    `https://youtu.be:8443/${VIDEO}`,
    `https://youtu.be/${VIDEO}${"a".repeat(600)}`,
  ])("rechaza %s", (url) => {
    expect(parseListenUrl(url)).toBeNull();
  });

  it("la misma canción con otra dirección es el mismo contenido y sale sin parámetros", () => {
    const media = parseListenUrl(`https://youtu.be/${VIDEO}?si=seguimiento`)!;
    expect(media).toEqual(parseListenUrl(`https://www.youtube.com/watch?v=${VIDEO}&ab_channel=x`));
    expect(listenUrl(media)).toBe(`https://www.youtube.com/watch?v=${VIDEO}`);
  });
});

describe("acceptsListenMedia", () => {
  const media = (mediaType: "video" | "playlist" | "track" | "album" | "artist") => ({ provider: "spotify" as const, mediaType, mediaId: SPOTIFY });
  it("una canción solo acepta una canción o un video", () => {
    expect(acceptsListenMedia("recording", media("track"))).toBe(true);
    expect(acceptsListenMedia("recording", media("video"))).toBe(true);
    expect(acceptsListenMedia("recording", media("album"))).toBe(false);
    expect(acceptsListenMedia("recording", media("playlist"))).toBe(false);
  });
  it("la página de un artista solo vale para un artista", () => {
    expect(acceptsListenMedia("release-group", media("artist"))).toBe(false);
    expect(acceptsListenMedia("release-group", media("album"))).toBe(true);
    expect(acceptsListenMedia("artist", media("artist"))).toBe(true);
  });
});

describe("listenSearches", () => {
  it("busca el título con su artista y escapa los símbolos", () => {
    expect(listenSearches("Back in Black", "AC/DC")).toEqual({
      youtube: "https://www.youtube.com/results?search_query=Back%20in%20Black%20AC%2FDC",
      spotify: "https://open.spotify.com/search/Back%20in%20Black%20AC%2FDC",
    });
  });
  it("un artista y una recopilación se buscan solo por su nombre", () => {
    expect(listenSearches("Björk", null).spotify).toBe("https://open.spotify.com/search/Bj%C3%B6rk");
    expect(listenSearches("Now 50", "Various Artists").spotify).toBe("https://open.spotify.com/search/Now%2050");
  });
});
