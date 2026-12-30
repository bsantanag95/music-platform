import { describe, expect, it } from "vitest";
import { ReviewRequestSchema, ReviewUpdateSchema } from "@/lib/api/schemas/social";
import { CONTENT_LANGUAGES, isContentLanguage, languageName, languageOptions, languageOwnName } from "./content-languages";

describe("content-languages", () => {
  it("nombra un idioma en la interfaz y en sí mismo", () => {
    expect(languageName("pt", "es")).toBe("portugués");
    expect(languageOwnName("pt")).toBe("português");
  });

  it("todos los códigos tienen nombre en los dos idiomas de la interfaz y en el propio", () => {
    for (const code of CONTENT_LANGUAGES) {
      for (const locale of ["es", "en"]) expect(languageName(code, locale), `${code}/${locale}`).not.toBe(code);
      expect(languageOwnName(code), code).not.toBe(code);
    }
  });

  it("el selector empieza por los más probables y ofrece cada idioma una vez", () => {
    const codes = languageOptions("es").map((option) => option.code);
    expect(codes.slice(0, 6)).toEqual(["es", "en", "pt", "it", "fr", "de"]);
    expect([...codes].sort()).toEqual([...CONTENT_LANGUAGES].sort());
  });

  it("la API acepta un código de la lista o `auto`, y nada más", () => {
    for (const language of ["gl", "auto"]) expect(ReviewRequestSchema.safeParse({ body: "x", language }).success).toBe(true);
    for (const language of ["xx", "ES", "", null]) expect(ReviewRequestSchema.safeParse({ body: "x", language }).success).toBe(false);
    expect(ReviewUpdateSchema.safeParse({ language: "gl" }).success).toBe(true);
    expect(isContentLanguage("toString")).toBe(false);
  });
});
