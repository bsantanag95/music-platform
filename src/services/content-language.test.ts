import { beforeEach, describe, expect, it, vi } from "vitest";
import { CONTENT_LANGUAGES, DETECTABLE_LANGUAGES } from "@/lib/content-languages";
import { PARAGRAPH_CASES, SENTENCE_CASES, TITLE_CASES, UNDECIDABLE_CASES } from "@/test/content-language-cases";
import { detectContentLanguage } from "./content-language";

const warn = vi.hoisted(() => vi.fn());
vi.mock("@/lib/log", () => ({ log: { warn } }));

beforeEach(() => warn.mockClear());

describe("detectContentLanguage", () => {
  it.each(UNDECIDABLE_CASES)("sin idioma decidible: $text", async ({ text }) => {
    expect(await detectContentLanguage(text)).toBeNull();
  });

  // Una frase corta puede quedar sin idioma; lo que no puede es recibir otro.
  it.each([...SENTENCE_CASES, ...TITLE_CASES])("frase en $expected, nunca otro idioma: $text", async ({ text, expected }) => {
    expect([expected, null]).toContain(await detectContentLanguage(text));
  });

  it("reconoce la mayoría de las frases: el mínimo de texto no las anula", async () => {
    const cases = [...SENTENCE_CASES, ...TITLE_CASES];
    const found = await Promise.all(cases.map(({ text }) => detectContentLanguage(text)));
    expect(found.filter(Boolean).length / cases.length).toBeGreaterThan(0.7);
  });

  it.each(PARAGRAPH_CASES)("párrafo en $expected", async ({ text, expected, limite }) => {
    expect(await detectContentLanguage(text)).toBe(limite ?? expected);
  });

  it("no deja que un título en inglés decida el idioma de la frase", async () => {
    expect(await detectContentLanguage("Me gusta más In Rainbows que The King of Limbs")).not.toBe("en");
  });

  it("la lista detectable es la del detector", async () => {
    const { eld } = await import("eld/extrasmall");
    expect([...DETECTABLE_LANGUAGES].sort()).toEqual(Object.values(eld.info().Languages).sort());
    expect(new Set(CONTENT_LANGUAGES).size).toBe(CONTENT_LANGUAGES.length);
  });

  it("si el detector falla devuelve null y no registra el texto", async () => {
    const { eld } = await import("eld/extrasmall");
    const text = "Un comentario cualquiera con suficientes palabras";
    const spy = vi.spyOn(eld, "detect").mockImplementation(() => {
      throw new Error(`falló con ${text}`);
    });
    expect(await detectContentLanguage(text)).toBeNull();
    spy.mockRestore();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(warn.mock.calls)).not.toContain("comentario cualquiera");
  });
});
