// @vitest-environment node
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, expect, it, vi } from "vitest";

const root = mkdtempSync(join(tmpdir(), "local-driver-"));
const base = join(root, "checkout");
const shared = join(root, "main-uploads");
const cwd = vi.spyOn(process, "cwd").mockReturnValue(base);
const { localDriver } = await import("./local-driver");
cwd.mockRestore();

beforeEach(() => {
  rmSync(root, { recursive: true, force: true });
  mkdirSync(join(base, "public"), { recursive: true });
  mkdirSync(shared);
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

it("exists refleja si el archivo está en disco", async () => {
  const key = "covers/mbid/abc.webp";
  expect(await localDriver.exists(key)).toBe(false);
  await localDriver.put(key, Buffer.from("x"), "image/webp");
  expect(await localDriver.exists(key)).toBe(true);
  await localDriver.delete(key);
  expect(await localDriver.exists(key)).toBe(false);
});

it("en un worktree sin enlazar no guarda nada; enlazado, guarda en el checkout principal", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  writeFileSync(join(base, ".git"), "gitdir: ../main/.git/worktrees/x");
  const key = "covers/mbid/abc.webp";

  await expect(localDriver.put(key, Buffer.from("x"), "image/webp")).rejects.toThrow("uploads:link");
  expect(existsSync(join(base, "public", "uploads"))).toBe(false);

  symlinkSync(shared, join(base, "public", "uploads"), "junction");
  await localDriver.put(key, Buffer.from("x"), "image/webp");
  expect(existsSync(join(shared, key))).toBe(true);
});

it("en el checkout principal (`.git` es una carpeta) guarda sin enlace", async () => {
  mkdirSync(join(base, ".git"));
  await localDriver.put("covers/mbid/abc.webp", Buffer.from("x"), "image/webp");
  expect(existsSync(join(base, "public", "uploads", "covers", "mbid", "abc.webp"))).toBe(true);
});
