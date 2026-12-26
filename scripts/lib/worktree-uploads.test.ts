import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { linkUploadsDir, unlinkedUploadsReason } from "./worktree-uploads";

let base: string;
let target: string;
let link: string;

function put(path: string, content: string) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

beforeEach(() => {
  base = mkdtempSync(join(tmpdir(), "uploads-link-"));
  target = join(base, "main", "public", "uploads");
  link = join(base, "wt", "public", "uploads");
});

afterEach(() => rmSync(base, { recursive: true, force: true }));

describe("unlinkedUploadsReason", () => {
  it("rechaza un worktree sin enlazar y acepta el enlazado y el checkout principal", () => {
    put(join(link, "covers", "a", "1.webp"), "A");
    expect(unlinkedUploadsReason(join(base, "wt"), join(base, "main"))).toContain("uploads:link");

    linkUploadsDir(link, target);
    expect(unlinkedUploadsReason(join(base, "wt"), join(base, "main"))).toBeNull();
    expect(unlinkedUploadsReason(join(base, "main"), join(base, "main"))).toBeNull();
  });
});

describe("linkUploadsDir", () => {
  it("mueve lo que falta, descarta duplicados idénticos y deja un enlace", () => {
    put(join(target, "covers", "a", "1.webp"), "A");
    put(join(link, "covers", "a", "1.webp"), "A");
    put(join(link, "covers", "b", "2.webp"), "B");

    expect(linkUploadsDir(link, target)).toEqual({ status: "linked", moved: 1, duplicates: 1 });
    expect(lstatSync(link).isSymbolicLink()).toBe(true);
    expect(readFileSync(join(target, "covers", "b", "2.webp"), "utf8")).toBe("B");
    expect(readFileSync(join(link, "covers", "b", "2.webp"), "utf8")).toBe("B");
  });

  it("con un archivo distinto en el destino no mueve ni enlaza nada", () => {
    put(join(target, "avatar", "x.webp"), "viejo");
    put(join(link, "avatar", "x.webp"), "nuevo");
    put(join(link, "covers", "c", "3.webp"), "C");

    const outcome = linkUploadsDir(link, target);
    expect(outcome.status).toBe("conflicts");
    expect(lstatSync(link).isDirectory()).toBe(true);
    expect(existsSync(join(target, "covers", "c", "3.webp"))).toBe(false);
  });

  it("es idempotente y crea el enlace aunque el worktree no tenga carpeta", () => {
    expect(linkUploadsDir(link, target).status).toBe("linked");
    expect(linkUploadsDir(link, target)).toEqual({ status: "already-linked" });
    put(join(link, "covers", "d", "4.webp"), "D");
    expect(readFileSync(join(target, "covers", "d", "4.webp"), "utf8")).toBe("D");
  });
});
