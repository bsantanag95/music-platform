// @vitest-environment node
// De un enlace pegado al nombre de un archivo de Commons (openspec: add-artist-photo-suggestions): ninguna entrada
// rompe, nunca sale un nombre que pueda colar un segundo título en la consulta a la API, las dos formas de enlace de un
// mismo archivo dan el mismo nombre y ningún otro host pasa.

import { describe, expect, it } from "vitest";
import { assertProperty, fc } from "@/test/property";
import { parseCommonsFileUrl } from "./commons-file-url";

const word = fc.constantFrom("Banda", "en", "vivo", "Ñuñoa", "2019", "(HQ)", "feat.", "d'Arc", "100%", "a+b", "R&B", "¿qué?");
const name = fc.array(word, { minLength: 1, maxLength: 4 }).map((words) => `${words.join(" ")}.jpg`);

const underscored = (value: string) => encodeURIComponent(value.replace(/ /g, "_"));
const pageUrl = (value: string) => `https://commons.wikimedia.org/wiki/File:${underscored(value)}`;
const originalUrl = (value: string) => `https://upload.wikimedia.org/wikipedia/commons/a/a4/${underscored(value)}`;
const thumbUrl = (value: string) =>
  `https://upload.wikimedia.org/wikipedia/commons/thumb/a/a4/${underscored(value)}/500px-${underscored(value)}`;
const thumbHostUrl = (value: string) => thumbUrl(value).replace("upload.", "thumb.");

const capitalized = (value: string) => value[0]!.toUpperCase() + value.slice(1);

describe("parseCommonsFileUrl", () => {
  it("la página, el archivo y la miniatura de un mismo archivo dan el mismo nombre", () => {
    assertProperty(
      fc.property(name, (value) => {
        const expected = capitalized(value);
        expect(parseCommonsFileUrl(pageUrl(value))).toBe(expected);
        expect(parseCommonsFileUrl(originalUrl(value))).toBe(expected);
        expect(parseCommonsFileUrl(thumbUrl(value))).toBe(expected);
        expect(parseCommonsFileUrl(thumbHostUrl(value))).toBe(expected);
      }),
    );
  });

  it("de cualquier texto sale null o un nombre que no puede separar títulos ni cambiar de ruta", () => {
    const input = fc.oneof(
      fc.string({ maxLength: 200 }),
      fc.webUrl(),
      fc.string({ unit: "grapheme", maxLength: 60 }).map((tail) => `https://commons.wikimedia.org/wiki/File:${tail}`),
      fc.string({ maxLength: 60 }).map((tail) => `https://upload.wikimedia.org/wikipedia/commons/${tail}`),
    );
    assertProperty(
      fc.property(input, (text) => {
        const found = parseCommonsFileUrl(text);
        if (found === null) return;
        expect(found).not.toMatch(/[|#<>[\]{}:/\\\n]/);
        expect(found.trim()).toBe(found);
        expect(new TextEncoder().encode(found).length).toBeLessThanOrEqual(240);
        // Volver a leer el enlace canónico del resultado no lo cambia.
        expect(parseCommonsFileUrl(pageUrl(found))).toBe(found);
      }),
    );
  });

  it("ningún otro host pasa, aunque la ruta imite la de Commons", () => {
    const host = fc.webAuthority().filter((value) => !/^(commons(\.m)?|upload)\.wikimedia\.org$/i.test(value));
    assertProperty(
      fc.property(host, name, (authority, value) => {
        expect(parseCommonsFileUrl(`https://${authority}/wiki/File:${underscored(value)}`)).toBeNull();
        expect(parseCommonsFileUrl(`https://${authority}/wikipedia/commons/a/a4/${underscored(value)}`)).toBeNull();
      }),
    );
  });
});
