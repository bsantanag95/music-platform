// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import sharp from "sharp";

const afterCallbacks = vi.hoisted(() => [] as Array<() => Promise<void>>);

vi.mock("next/server", () => ({
  after: (callback: () => Promise<void>) => void afterCallbacks.push(callback),
}));

vi.mock("@/db", () => ({
  db: { update: vi.fn(), select: vi.fn() },
}));

vi.mock("@/services/storage", () => ({
  getStorageProvider: vi.fn(),
  StorageConfigError: class StorageConfigError extends Error {},
}));

const { db } = await import("@/db");
const { getStorageProvider, StorageConfigError } = await import("@/services/storage");
const {
  IMMUTABLE_CACHE_CONTROL,
  isCoverMirrorEnabled,
  mirrorCover,
  repairMissingCover,
  revalidateCover,
  scheduleCoverMirrors,
  scheduleCoverMirrorsForUrls,
  takedownCover,
} =
  await import("./cover-mirror");

const MBID = "mbid-rg-1";
const COVER_URL = `https://coverartarchive.org/release-group/${MBID}/front-250`;

type PutCall = { key: string; body: Buffer; contentType: string; options?: { cacheControl?: string } };

function makeProvider(overrides: { put?: () => Promise<void>; delete?: () => Promise<void>; exists?: () => Promise<boolean> } = {}) {
  const putCalls: PutCall[] = [];
  const deleteCalls: string[] = [];
  const provider = {
    putCalls,
    deleteCalls,
    put: vi.fn(async (key: string, body: Buffer, contentType: string, options?: PutCall["options"]) => {
      putCalls.push({ key, body, contentType, options });
      if (overrides.put) await overrides.put();
    }),
    delete: vi.fn(async (key: string) => {
      deleteCalls.push(key);
      if (overrides.delete) await overrides.delete();
    }),
    exists: vi.fn(overrides.exists ?? (async () => true)),
    publicUrl: vi.fn((key: string) => `https://cdn.example.com/${key}`),
  };
  vi.mocked(getStorageProvider).mockReturnValue(provider);
  return provider;
}

function makeUpdateChain() {
  const setValues: unknown[] = [];
  const chain = {
    setValues,
    set: vi.fn((values: unknown) => {
      setValues.push(values);
      return chain;
    }),
    where: vi.fn(async () => {}),
  };
  vi.mocked(db.update).mockReturnValue(chain as never);
  return chain;
}

async function solidPng(width: number, height: number, color: number): Promise<Buffer> {
  return sharp({
    create: { width, height, channels: 3, background: { r: color, g: color, b: color } },
  })
    .png()
    .toBuffer();
}

const rg = { id: "rg-1", mbid: MBID, coverStorageKey: null as string | null };

describe("isCoverMirrorEnabled", () => {
  const original = process.env.COVER_ART_TAKEDOWN_EMAIL;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.COVER_ART_TAKEDOWN_EMAIL;
  });

  afterEach(() => {
    if (original === undefined) delete process.env.COVER_ART_TAKEDOWN_EMAIL;
    else process.env.COVER_ART_TAKEDOWN_EMAIL = original;
  });

  it("es falso sin contacto de retiro", () => {
    expect(isCoverMirrorEnabled()).toBe(false);
  });

  it("es falso con contacto pero sin storage", () => {
    process.env.COVER_ART_TAKEDOWN_EMAIL = "retiro@ejemplo.com";
    vi.mocked(getStorageProvider).mockImplementation(() => {
      throw new StorageConfigError();
    });
    expect(isCoverMirrorEnabled()).toBe(false);
  });

  it("es verdadero con contacto y storage", () => {
    process.env.COVER_ART_TAKEDOWN_EMAIL = "retiro@ejemplo.com";
    makeProvider();
    expect(isCoverMirrorEnabled()).toBe(true);
  });
});

describe("mirrorCover", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("recodifica a WebP ≤250 px sin ampliar y usa caché inmutable", async () => {
    const provider = makeProvider();
    const chain = makeUpdateChain();

    const source = await solidPng(400, 300, 120);
    const result = await mirrorCover(rg, source);

    expect(provider.putCalls).toHaveLength(1);
    const call = provider.putCalls[0]!;
    expect(call.contentType).toBe("image/webp");
    expect(call.options?.cacheControl).toBe(IMMUTABLE_CACHE_CONTROL);

    const meta = await sharp(call.body).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(250);
    expect(meta.height).toBeLessThanOrEqual(250);

    expect(result).toBe(`https://cdn.example.com/${call.key}`);
    expect(chain.setValues[0]).toMatchObject({ coverStorageKey: call.key, coverThumbUrl: result });
    // El color del lomo sale de los mismos bytes y apunta a la URL guardada.
    expect(chain.setValues[0]).toMatchObject({ coverColor: expect.stringMatching(/^#[0-9a-f]{6}$/), coverColorSource: result });
  });

  it("no amplía una fuente más chica que 250 px", async () => {
    const provider = makeProvider();
    makeUpdateChain();

    await mirrorCover(rg, await solidPng(100, 80, 60));

    const meta = await sharp(provider.putCalls[0]!.body).metadata();
    expect(meta.width).toBe(100);
    expect(meta.height).toBe(80);
  });

  it("produce la misma clave para los mismos bytes y una distinta para otros", async () => {
    const provider = makeProvider();
    makeUpdateChain();

    const source = await solidPng(300, 300, 100);
    await mirrorCover(rg, source);
    await mirrorCover(rg, source);
    await mirrorCover(rg, await solidPng(300, 300, 200));

    const keys = provider.putCalls.map((call) => call.key);
    expect(keys[0]).toBe(keys[1]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("ante falla del put guarda la URL de CAA y deja la clave nula", async () => {
    makeProvider({ put: async () => { throw new Error("storage down"); } });
    const chain = makeUpdateChain();

    const result = await mirrorCover(rg, await solidPng(300, 300, 90));

    expect(result).toBe(COVER_URL);
    expect(chain.setValues[0]).toMatchObject({ coverStorageKey: null, coverThumbUrl: COVER_URL });
  });
});

describe("takedownCover", () => {
  beforeEach(() => vi.clearAllMocks());

  it("borra el objeto y anula la fila con la marca de retiro", async () => {
    const provider = makeProvider();
    const chain = makeUpdateChain();

    const result = await takedownCover({ id: "rg-1", coverStorageKey: "covers/mbid/hash.webp" });

    expect(provider.deleteCalls).toEqual(["covers/mbid/hash.webp"]);
    expect(result).toEqual({ hadObject: true, objectDeleted: true });
    expect(chain.setValues[0]).toMatchObject({
      coverThumbUrl: null,
      coverStorageKey: null,
    });
    expect(chain.setValues[0]).toMatchObject({ coverColor: null, coverColorSource: null });
    expect((chain.setValues[0] as { coverBlockedAt: unknown }).coverBlockedAt).toBeInstanceOf(Date);
  });

  it("sin objeto espejado solo anula la fila", async () => {
    makeProvider();
    const chain = makeUpdateChain();

    const result = await takedownCover({ id: "rg-1", coverStorageKey: null });

    expect(result).toEqual({ hadObject: false, objectDeleted: false });
    expect(chain.setValues[0]).toMatchObject({ coverStorageKey: null });
  });
});

describe("revalidateCover", () => {
  beforeEach(() => vi.clearAllMocks());

  it("no toca nada ante un error transitorio", async () => {
    makeProvider();
    const fetchMock = vi.fn(async () => ({ status: 500, ok: false }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await revalidateCover({ id: "rg-1", mbid: MBID, coverStorageKey: "old.webp" });

    expect(result).toBe("transient");
    expect(db.update).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it("con 404 borra el objeto y anula la fila", async () => {
    const provider = makeProvider();
    const chain = makeUpdateChain();
    vi.stubGlobal("fetch", vi.fn(async () => ({ status: 404, ok: false })));

    const result = await revalidateCover({ id: "rg-1", mbid: MBID, coverStorageKey: "old.webp" });

    expect(result).toBe("missing");
    expect(provider.deleteCalls).toEqual(["old.webp"]);
    expect(chain.setValues[0]).toMatchObject({ coverStorageKey: null, coverThumbUrl: null });
    vi.unstubAllGlobals();
  });

  it("con hash distinto sube la clave nueva y borra la anterior", async () => {
    const provider = makeProvider();
    const chain = makeUpdateChain();
    const bytes = await solidPng(300, 300, 150);
    vi.stubGlobal("fetch", vi.fn(async () => ({
      status: 200,
      ok: true,
      arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    })));

    const result = await revalidateCover({ id: "rg-1", mbid: MBID, coverStorageKey: "old.webp" });

    expect(result).toBe("updated");
    expect(provider.putCalls).toHaveLength(1);
    expect(provider.deleteCalls).toEqual(["old.webp"]);
    expect(chain.setValues[0]).toMatchObject({
      coverStorageKey: provider.putCalls[0]!.key,
      coverColor: expect.stringMatching(/^#[0-9a-f]{6}$/),
    });
    vi.unstubAllGlobals();
  });
});

describe("repairMissingCover", () => {
  const broken = { id: "rg-1", mbid: MBID, coverStorageKey: `covers/${MBID}/viejo.webp`, coverBlockedAt: null as Date | null };
  const absent = { exists: async () => false };

  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  function stubImage(bytes: Buffer) {
    const fetchMock = vi.fn(async () => new Response(new Uint8Array(bytes), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("con el objeto presente no descarga ni escribe", async () => {
    makeProvider();
    const fetchMock = stubImage(await solidPng(300, 300, 150));

    expect(await repairMissingCover(broken)).toBe("present");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });

  it("vuelve a subir el objeto aunque el hash sea el mismo", async () => {
    const bytes = await solidPng(300, 300, 150);
    makeUpdateChain();
    const first = makeProvider();
    await mirrorCover(rg, bytes);
    const key = first.putCalls[0]!.key;

    const provider = makeProvider(absent);
    const chain = makeUpdateChain();
    stubImage(bytes);

    expect(await repairMissingCover({ ...broken, coverStorageKey: key })).toBe("repaired");
    expect(provider.putCalls.map((call) => call.key)).toEqual([key]);
    expect((await sharp(provider.putCalls[0]!.body).metadata()).width).toBe(250);
    expect(chain.setValues[0]).toMatchObject({ coverStorageKey: key, coverThumbUrl: `https://cdn.example.com/${key}` });
  });

  it("si el put falla deja la URL de CAA, que sí se ve", async () => {
    makeProvider({ ...absent, put: async () => { throw new Error("storage down"); } });
    const chain = makeUpdateChain();
    stubImage(await solidPng(300, 300, 150));

    expect(await repairMissingCover(broken)).toBe("hotlink");
    expect(chain.setValues[0]).toMatchObject({ coverStorageKey: null, coverThumbUrl: COVER_URL });
  });

  it("con 404 en la fuente anula la URL y la clave", async () => {
    makeProvider(absent);
    const chain = makeUpdateChain();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 404 })));

    expect(await repairMissingCover(broken)).toBe("missing");
    expect(chain.setValues[0]).toMatchObject({ coverStorageKey: null, coverThumbUrl: null });
  });

  it("no escribe ante un error transitorio, un storage caído ni una carátula retirada", async () => {
    makeProvider(absent);
    const fetchMock = vi.fn(async () => new Response(null, { status: 503 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(await repairMissingCover(broken)).toBe("transient");

    fetchMock.mockClear();
    expect(await repairMissingCover({ ...broken, coverBlockedAt: new Date() })).toBe("transient");
    makeProvider({ exists: async () => { throw new Error("storage down"); } });
    await expect(repairMissingCover(broken)).rejects.toThrow("storage down");

    expect(fetchMock).not.toHaveBeenCalled();
    expect(db.update).not.toHaveBeenCalled();
  });
});

describe("scheduleCoverMirrors", () => {
  const original = process.env.COVER_ART_TAKEDOWN_EMAIL;

  beforeEach(() => {
    vi.clearAllMocks();
    afterCallbacks.length = 0;
    process.env.COVER_ART_TAKEDOWN_EMAIL = "retiro@ejemplo.com";
  });

  afterEach(() => {
    if (original === undefined) delete process.env.COVER_ART_TAKEDOWN_EMAIL;
    else process.env.COVER_ART_TAKEDOWN_EMAIL = original;
    vi.unstubAllGlobals();
  });

  function mockRows(rows: unknown[]) {
    vi.mocked(db.select).mockReturnValue({ from: () => ({ where: async () => rows }) } as never);
  }

  it("sin ids no agenda nada", () => {
    makeProvider();
    scheduleCoverMirrors([]);
    expect(afterCallbacks).toHaveLength(0);
  });

  it("por URLs ignora nulas, locales y duplicadas, y no agenda si no queda ninguna", () => {
    makeProvider();
    scheduleCoverMirrorsForUrls([null, undefined, "/uploads/covers/x/a.webp", "https://example.com/c.jpg"]);
    expect(afterCallbacks).toHaveLength(0);
  });

  it("por URLs agenda una sola tarea cuando hay hotlinks a CAA", () => {
    makeProvider();
    scheduleCoverMirrorsForUrls([COVER_URL, COVER_URL, null, "/uploads/covers/x/a.webp"]);
    expect(afterCallbacks).toHaveLength(1);
  });

  it("con el espejo deshabilitado no agenda nada", () => {
    delete process.env.COVER_ART_TAKEDOWN_EMAIL;
    makeProvider();
    scheduleCoverMirrors(["rg-1"]);
    expect(afterCallbacks).toHaveLength(0);
  });

  it("agenda una sola tarea y espeja cada carátula en serie, tolerando fallas", async () => {
    const provider = makeProvider();
    const chain = makeUpdateChain();
    mockRows([
      { id: "rg-1", mbid: "mbid-1" },
      { id: "rg-2", mbid: "mbid-2" },
      { id: "rg-3", mbid: null },
    ]);
    const bytes = await solidPng(300, 300, 120);
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("red"))
      .mockResolvedValueOnce({
        status: 200,
        ok: true,
        arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      });
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => {});

    scheduleCoverMirrors(["rg-1", "rg-2", "rg-3"]);
    expect(afterCallbacks).toHaveLength(1);
    await afterCallbacks[0]!();

    // rg-1 falla la descarga y no detiene a rg-2; rg-3 no tiene mbid y se omite.
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(provider.putCalls).toHaveLength(1);
    expect(chain.setValues).toHaveLength(1);
  });
});
