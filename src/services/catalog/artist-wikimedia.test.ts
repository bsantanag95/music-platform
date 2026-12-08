import { beforeEach, describe, expect, it, vi } from "vitest";
import kuervosEntity from "../wikimedia/__fixtures__/kuervos-del-sur-entity.json";
import kuervosPlace from "../wikimedia/__fixtures__/kuervos-del-sur-place.json";
import kuervosCountry from "../wikimedia/__fixtures__/kuervos-del-sur-country.json";
import kuervosExtractEs from "../wikimedia/__fixtures__/kuervos-del-sur-extract-es.json";
import kuervosImage from "../wikimedia/__fixtures__/kuervos-del-sur-imageinfo.json";
import monLaferteEntity from "../wikimedia/__fixtures__/mon-laferte-entity.json";
import monLafertePlace from "../wikimedia/__fixtures__/mon-laferte-place.json";
import monLaferteCountry from "../wikimedia/__fixtures__/mon-laferte-country.json";
import monLaferteExtractEs from "../wikimedia/__fixtures__/mon-laferte-extract-es.json";
import monLaferteExtractEn from "../wikimedia/__fixtures__/mon-laferte-extract-en.json";
import monLaferteImage from "../wikimedia/__fixtures__/mon-laferte-imageinfo.json";

// El cliente de Wikimedia responde desde fixtures reales recortados; la base es un mock que
// registra lo que se escribe (el SQL real lo cubre scripts/smoke-test-artist-profile.ts).
const state = vi.hoisted(() => ({
  current: null as Record<string, unknown> | null,
  /** Lo que ve la relectura bajo el candado, si difiere de la lectura previa. */
  reread: null as Record<string, unknown> | null,
  /** Hay una transacción abierta. */
  open: false,
  updates: [] as Record<string, unknown>[],
  upserts: [] as { values: Record<string, unknown>; set: Record<string, unknown> }[],
  deletes: 0,
}));
const mocks = vi.hoisted(() => ({ getEntities: vi.fn(), getIntroExtract: vi.fn(), getImageInfo: vi.fn() }));
const seeds = vi.hoisted(() => ({ replaceArtistGenreSeeds: vi.fn() }));

vi.mock("@/db", () => {
  const tx = {
    execute: async () => undefined,
    // Savepoint de los géneros: el mismo mock, el error se propaga como en Postgres.
    transaction: async (fn: (t: unknown) => unknown) => fn(tx),
    delete: () => ({
      where: async () => {
        state.deletes++;
      },
    }),
    select: () => ({
      from: () => ({ where: () => ({ limit: async () => { const row = state.reread ?? state.current; return row ? [row] : []; } }) }),
    }),
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => {
          state.updates.push(values);
        },
      }),
    }),
    insert: () => ({
      values: (values: Record<string, unknown>) => ({
        onConflictDoUpdate: async ({ set }: { set: Record<string, unknown> }) => {
          state.upserts.push({ values, set });
        },
      }),
    }),
  };
  return {
    db: {
      transaction: async (fn: (t: typeof tx) => unknown) => {
        state.open = true;
        try {
          return await fn(tx);
        } finally {
          state.open = false;
        }
      },
      // Lectura previa, sin transacción.
      select: () => ({ from: () => ({ where: () => ({ limit: async () => (state.current ? [state.current] : []) }) }) }),
    },
  };
});
vi.mock("../wikimedia/client", () => ({ wikimedia: mocks }));
vi.mock("../genres/seeds", () => seeds);
vi.spyOn(console, "warn").mockImplementation(() => {});

const { enrichArtistFromWikimedia } = await import("./artist-wikimedia");

type Fixture = { entities: Record<string, unknown> };
function entitiesFrom(...fixtures: Fixture[]) {
  const all = Object.assign({}, ...fixtures.map((f) => f.entities)) as Record<string, unknown>;
  return async (ids: string[]) => ({ entities: Object.fromEntries(ids.map((id) => [id, all[id]])) });
}

function artistRow(overrides: Record<string, unknown> = {}) {
  return { id: "a1", mbid: "m1", type: "group", wikidataId: "Q63565567", wikimediaSyncedAt: null, photoBlockedAt: null, ...overrides };
}

function upsertFor(locale: string) {
  return state.upserts.find((u) => u.values.locale === locale)?.values;
}

beforeEach(() => {
  vi.clearAllMocks();
  state.current = artistRow();
  state.reread = null;
  state.open = false;
  state.updates = [];
  state.upserts = [];
  state.deletes = 0;
  seeds.replaceArtistGenreSeeds.mockResolvedValue(2);
  mocks.getEntities.mockImplementation(entitiesFrom(kuervosEntity, kuervosPlace, kuervosCountry));
  mocks.getIntroExtract.mockImplementation(async (lang: string) => (lang === "es" ? kuervosExtractEs : { query: { pages: [] } }));
  mocks.getImageInfo.mockResolvedValue(kuervosImage);
});

describe("enrichArtistFromWikimedia", () => {
  it("banda con artículo solo en español: foto CC BY-SA, descripción por idioma, lugar con país", async () => {
    const result = await enrichArtistFromWikimedia("a1");

    expect(result.status).toBe("enriched");
    expect(mocks.getIntroExtract).toHaveBeenCalledTimes(1); // no hay artículo en inglés
    expect(state.updates[0]).toMatchObject({
      photoLicense: "CC BY-SA 4.0",
      photoAuthor: "Carolina Marlene Gatica Molina",
      photoFile: "Kuervos del Sur.jpg",
      wikimediaSyncedAt: expect.any(Date),
    });
    expect(upsertFor("es")).toMatchObject({
      description: "Grupo de música de Chile",
      summaryTitle: "Kuervos del Sur",
      summaryUrl: expect.stringContaining("es.wikipedia.org"),
      placeLabel: "Curicó, Chile",
    });
    expect(upsertFor("en")).toMatchObject({ description: "Chilean musical group", summary: null, placeLabel: "Curicó, Chile" });
  });

  it("persona: lugar de nacimiento traducido con su país", async () => {
    state.current = artistRow({ type: "person", wikidataId: "Q2836528" });
    mocks.getEntities.mockImplementation(entitiesFrom(monLaferteEntity, monLafertePlace, monLaferteCountry));
    mocks.getIntroExtract.mockImplementation(async (lang: string) => (lang === "es" ? monLaferteExtractEs : monLaferteExtractEn));
    mocks.getImageInfo.mockResolvedValue(monLaferteImage);

    await enrichArtistFromWikimedia("a1");

    expect(upsertFor("es")?.placeLabel).toBe("Viña del Mar, Chile");
    expect(upsertFor("en")?.summaryUrl).toContain("en.wikipedia.org");
  });

  it("si Wikidata no responde, propaga el error y no escribe nada", async () => {
    mocks.getEntities.mockRejectedValue(new Error("Wikimedia caído"));
    await expect(enrichArtistFromWikimedia("a1")).rejects.toThrow("Wikimedia caído");
    expect(state.updates).toHaveLength(0);
    expect(state.upserts).toHaveLength(0);
  });

  it("si falla solo la foto, conserva la anterior y escribe los textos", async () => {
    mocks.getImageInfo.mockRejectedValue(new Error("Commons caído"));
    const result = await enrichArtistFromWikimedia("a1");

    expect(result.status === "enriched" && result.failures).toEqual(["foto"]);
    expect(state.updates[0]).toEqual({ wikimediaSyncedAt: expect.any(Date) }); // sin columnas de foto
    expect(upsertFor("es")?.summaryTitle).toBe("Kuervos del Sur");
  });

  it("si falla un resumen, no pisa el guardado de ese idioma", async () => {
    mocks.getIntroExtract.mockRejectedValue(new Error("Wikipedia caída"));
    await enrichArtistFromWikimedia("a1");
    expect(upsertFor("es")).not.toHaveProperty("summary");
    expect(upsertFor("es")).toHaveProperty("description");
  });

  it("una foto borrada de Commons se quita", async () => {
    mocks.getImageInfo.mockResolvedValue({ query: { pages: [{ title: "File:Kuervos del Sur.jpg", missing: true }] } });
    await enrichArtistFromWikimedia("a1");
    expect(state.updates[0]).toMatchObject({ photoUrl: null, photoFile: null, photoLicense: null });
  });

  it("con la foto retirada a pedido no consulta Commons ni asigna foto", async () => {
    state.current = artistRow({ photoBlockedAt: new Date() });
    await enrichArtistFromWikimedia("a1");
    expect(mocks.getImageInfo).not.toHaveBeenCalled();
    expect(state.updates[0]).toMatchObject({ photoUrl: null });
  });

  it("sin relación wikidata no consulta Wikimedia, marca el artista como sincronizado y borra sus semillas", async () => {
    state.current = artistRow({ wikidataId: null });
    expect(await enrichArtistFromWikimedia("a1")).toEqual({ status: "no-wikidata" });
    expect(mocks.getEntities).not.toHaveBeenCalled();
    expect(state.updates).toEqual([{ wikimediaSyncedAt: expect.any(Date) }]);
    expect(state.deletes).toBe(1);
  });

  describe("géneros (P136)", () => {
    const withGenres = (qids: string[]) => {
      const entity = structuredClone((kuervosEntity.entities as Record<string, { claims: Record<string, unknown> }>).Q63565567!);
      entity.claims.P136 = qids.map((id) => ({ mainsnak: { datavalue: { value: { id } } }, rank: "normal" }));
      mocks.getEntities.mockImplementation(entitiesFrom({ entities: { Q63565567: entity } }, kuervosPlace, kuervosCountry));
    };

    it("guarda las semillas con los QIDs de la misma entidad, sin requests extra", async () => {
      withGenres(["Q484641", "Q1129034"]);
      const result = await enrichArtistFromWikimedia("a1");

      expect(seeds.replaceArtistGenreSeeds).toHaveBeenCalledWith(expect.anything(), "a1", ["Q484641", "Q1129034"]);
      expect(result.status === "enriched" && result.genres).toEqual(["Q484641", "Q1129034"]);
      // Entidad del artista + lugar + país: los géneros no suman ninguna consulta.
      expect(mocks.getEntities).toHaveBeenCalledTimes(3);
    });

    it("si falla el guardado de los géneros, la foto y los textos se escriben igual", async () => {
      withGenres(["Q484641"]);
      seeds.replaceArtistGenreSeeds.mockRejectedValue(new Error("FK"));
      const result = await enrichArtistFromWikimedia("a1");

      expect(result.status === "enriched" && result.failures).toEqual(["géneros"]);
      expect(state.updates[0]).toMatchObject({ photoFile: "Kuervos del Sur.jpg" });
      expect(upsertFor("es")?.summaryTitle).toBe("Kuervos del Sur");
    });

    it("una entidad sin P136 deja al artista sin semillas", async () => {
      await enrichArtistFromWikimedia("a1");
      expect(seeds.replaceArtistGenreSeeds).toHaveBeenCalledWith(expect.anything(), "a1", []);
    });

    it("en simulación no guarda semillas", async () => {
      withGenres(["Q484641"]);
      await enrichArtistFromWikimedia("a1", { dryRun: true });
      expect(seeds.replaceArtistGenreSeeds).not.toHaveBeenCalled();
    });
  });

  it("al día (menos de 30 días) se omite, salvo que se fuerce", async () => {
    state.current = artistRow({ wikimediaSyncedAt: new Date() });
    expect(await enrichArtistFromWikimedia("a1")).toEqual({ status: "skipped" });
    expect((await enrichArtistFromWikimedia("a1", { force: true })).status).toBe("enriched");
  });

  it("en simulación no escribe", async () => {
    await enrichArtistFromWikimedia("a1", { dryRun: true });
    expect(state.updates).toHaveLength(0);
    expect(state.upserts).toHaveLength(0);
  });
});

describe("transacción corta (ADR 0063)", () => {
  it("todas las requests a Wikimedia salen sin transacción abierta", async () => {
    const openDuring: boolean[] = [];
    const record = <T extends (...args: never[]) => unknown>(impl: T) =>
      (async (...args: Parameters<T>) => {
        openDuring.push(state.open);
        return impl(...args);
      }) as unknown as T;
    mocks.getEntities.mockImplementation(record(entitiesFrom(kuervosEntity, kuervosPlace, kuervosCountry)));
    mocks.getIntroExtract.mockImplementation(record(async () => kuervosExtractEs));
    mocks.getImageInfo.mockImplementation(record(async () => kuervosImage));

    await enrichArtistFromWikimedia("a1");

    expect(openDuring.length).toBeGreaterThan(0);
    expect(openDuring.every((open) => !open)).toBe(true);
  });

  it("si la foto se retiró a pedido mientras se esperaba a Wikimedia, no escribe nada", async () => {
    state.reread = artistRow({ photoBlockedAt: new Date() });

    await expect(enrichArtistFromWikimedia("a1")).resolves.toEqual({ status: "skipped" });
    expect(state.updates).toEqual([]);
    expect(state.upserts).toEqual([]);
  });

  it("si otro proceso lo enriqueció mientras tanto, no escribe nada", async () => {
    state.reread = artistRow({ wikimediaSyncedAt: new Date() });

    await expect(enrichArtistFromWikimedia("a1")).resolves.toEqual({ status: "skipped" });
    expect(state.updates).toEqual([]);
  });
});

describe("foto elegida por quien cura (add-artist-photo-suggestions)", () => {
  const CHOSEN = "Banda en vivo.jpg";
  const curated = (overrides: Record<string, unknown> = {}) => artistRow({ photoOrigin: "curated", photoFile: CHOSEN, ...overrides });
  const gone = { query: { pages: [{ title: `File:${CHOSEN}`, missing: true }] } };
  const images = (chosen: unknown) => async (file: string) => (file === CHOSEN ? chosen : kuervosImage);

  it("se conserva y actualiza su crédito, sin mirar la imagen de Wikidata", async () => {
    state.current = curated();
    await enrichArtistFromWikimedia("a1");

    expect(mocks.getImageInfo.mock.calls).toEqual([[CHOSEN]]);
    expect(state.updates[0]).toMatchObject({ photoFile: CHOSEN, photoLicense: "CC BY-SA 4.0" });
    expect(state.updates[0]).not.toHaveProperty("photoOrigin");
  });

  it("si la borran de Commons, se quita y vuelve a regir la imagen de Wikidata", async () => {
    state.current = curated();
    mocks.getImageInfo.mockImplementation(images(gone));
    await enrichArtistFromWikimedia("a1");

    expect(state.updates[0]).toMatchObject({ photoOrigin: "wikidata", photoFile: "Kuervos del Sur.jpg" });
  });

  it("si deja de servir y no se puede leer la automática, queda sin foto", async () => {
    state.current = curated();
    mocks.getImageInfo.mockImplementation(async (file: string) => {
      if (file === CHOSEN) return gone;
      throw new Error("Commons caído");
    });
    await enrichArtistFromWikimedia("a1");

    expect(state.updates[0]).toMatchObject({ photoOrigin: "wikidata", photoFile: null, photoUrl: null });
  });

  it("si Commons no responde, no cambia nada de la foto", async () => {
    state.current = curated();
    mocks.getImageInfo.mockRejectedValue(new Error("Commons caído"));
    await enrichArtistFromWikimedia("a1");

    expect(state.updates[0]).toEqual({ wikimediaSyncedAt: expect.any(Date) });
  });

  it("en un artista sin Wikidata se reverifica por su archivo", async () => {
    state.current = curated({ wikidataId: null });
    const result = await enrichArtistFromWikimedia("a1");

    expect(result.status).toBe("enriched");
    expect(mocks.getEntities).not.toHaveBeenCalled();
    expect(mocks.getImageInfo).toHaveBeenCalledWith(CHOSEN);
    expect(state.updates[0]).toMatchObject({ photoFile: CHOSEN });
    expect(state.upserts).toHaveLength(0);
  });

  it("sin Wikidata, si la borran queda sin foto", async () => {
    state.current = curated({ wikidataId: null });
    mocks.getImageInfo.mockResolvedValue(gone);
    await enrichArtistFromWikimedia("a1");

    expect(state.updates[0]).toMatchObject({ photoOrigin: "wikidata", photoFile: null });
  });

  it("si quien cura volvió a la automática mientras se consultaba, no escribe nada", async () => {
    state.current = curated();
    state.reread = artistRow({ photoOrigin: "wikidata", photoFile: null });

    await expect(enrichArtistFromWikimedia("a1")).resolves.toEqual({ status: "skipped" });
    expect(state.updates).toEqual([]);
  });

  it("si publicaron otra foto mientras se consultaba, no escribe nada", async () => {
    state.current = curated();
    state.reread = curated({ photoFile: "Otra.jpg" });

    await expect(enrichArtistFromWikimedia("a1")).resolves.toEqual({ status: "skipped" });
    expect(state.updates).toEqual([]);
  });
});
