import { describe, expect, it } from "vitest";
import {
  dedupeWatchMatches,
  defaultOfferKind,
  isBotUserAgent,
  normalizeWatchUrl,
  officialHostOf,
  watchProviderFor,
} from "./watch-links";

describe("watchProviderFor", () => {
  it("reconoce los proveedores por dominio", () => {
    const cases: [string, string][] = [
      ["https://www.youtube.com/watch?v=abc", "youtube"],
      ["https://youtu.be/abc", "youtube"],
      ["https://music.youtube.com/watch?v=abc", "youtube"],
      ["https://www.qello.com/concerts/x", "stingray_qello"],
      ["https://play.nugs.net/release/1", "nugs"],
      ["https://www.veeps.com/show/x", "veeps"],
      ["https://www.primevideo.com/detail/x", "prime_video"],
      ["https://www.amazon.com/dp/B000000000", "amazon"],
      ["https://www.amazon.co.uk/dp/B000000000", "amazon"],
      ["https://www.amazon.com.mx/dp/B000000000", "amazon"],
      ["https://banda.bandcamp.com/album/x", "bandcamp"],
    ];
    for (const [url, provider] of cases) expect(watchProviderFor(url)?.provider, url).toBe(provider);
  });

  it("rechaza dominios fuera de la lista y hosts parecidos", () => {
    for (const url of [
      "https://descargas.example/video",
      "https://youtube.com.malo.example/x",
      "https://notyoutube.com/x",
      "https://amazon.evil.com/dp/B000000000",
      "https://fakebandcamp.com/x",
      "https://nugs.net.example/x",
    ]) {
      expect(watchProviderFor(url), url).toBeNull();
    }
  });

  it("exige https y rechaza credenciales", () => {
    expect(watchProviderFor("http://www.youtube.com/watch?v=abc")).toBeNull();
    expect(watchProviderFor("https://user:pass@www.youtube.com/watch?v=abc")).toBeNull();
    expect(watchProviderFor("javascript:alert(1)")).toBeNull();
    expect(watchProviderFor("no es una url")).toBeNull();
  });

  it("acepta el sitio oficial y sus subdominios, nunca un host compartido", () => {
    expect(watchProviderFor("https://shop.pinkfloyd.com/p/1", ["pinkfloyd.com"])?.provider).toBe("official");
    expect(watchProviderFor("https://pinkfloyd.com.malo.example/p/1", ["pinkfloyd.com"])).toBeNull();
    expect(watchProviderFor("https://otro.blogspot.com/p/1", ["blogspot.com"])).toBeNull();
    expect(watchProviderFor("https://shop.pinkfloyd.com/p/1")).toBeNull();
  });

  it("normaliza el enlace y le quita el fragmento", () => {
    expect(watchProviderFor("https://YouTube.com/watch?v=Abc#t=10")?.url).toBe("https://youtube.com/watch?v=Abc");
  });

  it("respeta el largo máximo", () => {
    expect(normalizeWatchUrl(`https://youtube.com/watch?v=${"a".repeat(500)}`)).toBeNull();
  });
});

describe("officialHostOf", () => {
  it("quita www y rechaza lo que no es un host", () => {
    expect(officialHostOf("https://www.ironmaiden.com/")).toBe("ironmaiden.com");
    expect(officialHostOf("ftp://x.example")).toBeNull();
    expect(officialHostOf("nada")).toBeNull();
  });
});

describe("dedupeWatchMatches", () => {
  it("deja un solo enlace por producto de Amazon, con preferencia por amazon.com", () => {
    const matches = [
      "https://www.amazon.co.uk/gp/product/B08JRDH4R2",
      "https://www.amazon.com/gp/product/B08JRDH4R2",
      "https://www.amazon.it/gp/product/B08JRDH4R2",
      "https://www.amazon.com/dp/B000000001",
    ].map((url) => watchProviderFor(url)!);
    const result = dedupeWatchMatches(matches);
    expect(result.map((m) => m.url)).toEqual([
      "https://www.amazon.com/gp/product/B08JRDH4R2",
      "https://www.amazon.com/dp/B000000001",
    ]);
  });

  it("no junta enlaces de otros proveedores", () => {
    const matches = ["https://youtu.be/a", "https://youtu.be/b"].map((url) => watchProviderFor(url)!);
    expect(dedupeWatchMatches(matches)).toHaveLength(2);
  });
});

describe("defaultOfferKind", () => {
  it("da un tipo por proveedor", () => {
    expect(defaultOfferKind("youtube")).toBe("free");
    expect(defaultOfferKind("nugs")).toBe("subscription");
    expect(defaultOfferKind("prime_video")).toBe("transactional");
    expect(defaultOfferKind("amazon")).toBe("physical");
  });
});

describe("isBotUserAgent", () => {
  it("detecta rastreadores y la ausencia de agente", () => {
    expect(isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)")).toBe(true);
    expect(isBotUserAgent("")).toBe(true);
    expect(isBotUserAgent(null)).toBe(true);
    expect(isBotUserAgent("Mozilla/5.0 (Windows NT 10.0) Chrome/120 Safari/537.36")).toBe(false);
  });
});
