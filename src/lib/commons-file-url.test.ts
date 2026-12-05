// @vitest-environment node
import { describe, expect, it } from "vitest";
import { parseCommonsFileUrl } from "./commons-file-url";

describe("parseCommonsFileUrl", () => {
  it.each([
    ["https://commons.wikimedia.org/wiki/File:Kuervos_del_Sur.jpg", "Kuervos del Sur.jpg"],
    ["https://commons.wikimedia.org/wiki/File:Pink_Floyd,_1971_(HQ).jpg", "Pink Floyd, 1971 (HQ).jpg"],
    ["https://commons.m.wikimedia.org/wiki/File:Mon%20Laferte.jpg", "Mon Laferte.jpg"],
    ["https://commons.wikimedia.org/wiki/file:d%C3%A9bi_nova.png?uselang=es#filehistory", "Débi nova.png"],
    ["  https://commons.wikimedia.org/wiki/File%3AFoto.jpg  ", "Foto.jpg"],
    ["https://upload.wikimedia.org/wikipedia/commons/a/a4/Kuervos_del_Sur.jpg", "Kuervos del Sur.jpg"],
    ["https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/Kuervos_del_Sur.jpg/500px-Kuervos_del_Sur.jpg", "Kuervos del Sur.jpg"],
    ["https://upload.wikimedia.org/wikipedia/commons/thumb/0/0f/%C3%91u.tif/lossy-page1-500px-%C3%91u.tif.jpg", "Ñu.tif"],
    [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/76/En_vivo_%282015%29.jpg/500px-En_vivo_%282015%29.jpg?utm_source=commons.wikimedia.org",
      "En vivo (2015).jpg",
    ],
  ])("lee %s", (url, name) => {
    expect(parseCommonsFileUrl(url)).toBe(name);
  });

  it.each([
    "https://www.diario.cl/foto.jpg",
    "https://es.wikipedia.org/wiki/Archivo:Banda.jpg",
    "https://en.wikipedia.org/wiki/File:Cover.jpg",
    "https://upload.wikimedia.org/wikipedia/en/a/a4/Cover.jpg",
    "https://thumb.wikimedia.org/wikipedia/en/thumb/a/a4/Cover.jpg/500px-Cover.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/archive/a/a4/Vieja.jpg",
    "https://upload.wikimedia.org/wikipedia/commons/transcoded/a/a4/Video.webm/480p.webm",
    "https://upload.wikimedia.org/wikipedia/commons/a/b4/NoCoincide.jpg",
    "https://commons.wikimedia.org/wiki/Category:Bands",
    "https://commons.wikimedia.org/wiki/Category:Bands#/media/File:Banda.jpg",
    "https://commons.wikimedia.org/w/index.php?title=File:Banda.jpg",
    "https://commons.wikimedia.org/wiki/File:",
    "https://commons.wikimedia.org/wiki/File:Una.jpg%7CDos.jpg",
    "https://commons.wikimedia.org/wiki/File:Una%2F..%2Fotra.jpg",
    "https://commons.wikimedia.org/wiki/File:%E0%A4%A.jpg",
    "http://commons.wikimedia.org/wiki/File:Banda.jpg",
    "https://commons.wikimedia.org.evil.example/wiki/File:Banda.jpg",
    "https://evil.example/https://commons.wikimedia.org/wiki/File:Banda.jpg",
    "https://usuario@commons.wikimedia.org/wiki/File:Banda.jpg",
    "https://commons.wikimedia.org:8443/wiki/File:Banda.jpg",
    `https://commons.wikimedia.org/wiki/File:${"a".repeat(250)}.jpg`,
    "File:Banda.jpg",
    "javascript:alert(1)",
    "",
  ])("rechaza %s", (url) => {
    expect(parseCommonsFileUrl(url)).toBeNull();
  });
});
