import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  createList,
  deleteList,
  getOwnedList,
  getUserListDetail,
  listMyLists,
  listUserLists,
  pinList,
  unpinList,
  updateList,
  resolveListSubject,
  addItemToList,
  removeItemFromList,
  reorderListItems,
  resolveListTarget,
  type ListTarget,
} from "./lists";

const mocks = vi.hoisted(() => ({
  db: { select: vi.fn(), insert: vi.fn(), update: vi.fn(), delete: vi.fn(), transaction: vi.fn(), execute: vi.fn() },
  getProfileByUsername: vi.fn(),
}));

vi.mock("@/db", () => ({ db: mocks.db }));
const coverMirror = vi.hoisted(() => ({ scheduleCoverMirrorsForUrls: vi.fn() }));
vi.mock("@/services/catalog/cover-mirror", () => coverMirror);
// Carátula de respaldo de un artista sin foto (openspec: add-artist-portrait-fallback): por defecto, ninguna.
const portraitCovers = vi.hoisted(() => ({ resolve: vi.fn() }));
vi.mock("@/services/catalog/artist-portrait-covers", () => ({ resolveArtistPortraitCovers: portraitCovers.resolve }));
// El helper de precedencia tiene sus propios tests (default-audience.test.ts);
// aquí se mockea para no añadir una consulta al encadenado de `db.select` y se
// comprueba solo el cableado: qué tipo y qué valor explícito recibe.
const audience = vi.hoisted(() => ({
  resolve: vi.fn(
    async (_userId: string, type: string, explicit?: string | null) =>
      explicit ?? ({ favorite: "public", diary: "private", list: "followers", collection: "followers" } as Record<string, string>)[type],
  ),
}));
vi.mock("@/services/social/default-audience", () => ({ resolveNewContentAudience: audience.resolve }));

vi.mock("@/services/social/profiles", () => ({
  getProfileByUsername: mocks.getProfileByUsername,
}));

// Proxy encadenable: cualquier método (`.from`, `.leftJoin`, `.where`,
// `.orderBy`, `.limit`, `.offset`, `.groupBy`, `.returning`, ...) devuelve el
// mismo proxy, y hacer `await` en cualquier punto resuelve `result`. Evita
// rehacer una cadena de mocks a mano por cada forma de query.
function chain<T>(result: T): T {
  const promise = Promise.resolve(result);
  const proxy: unknown = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === "then") return promise.then.bind(promise);
      if (prop === "catch") return promise.catch.bind(promise);
      if (prop === "finally") return promise.finally.bind(promise);
      return () => proxy;
    },
    apply() {
      return proxy;
    },
  });
  return proxy as T;
}

const owner = "00000000-0000-4000-8000-000000000001";
const target: ListTarget = { type: "artist", id: "00000000-0000-4000-8000-000000000002" };

const listRow = {
  id: "00000000-0000-4000-8000-000000000003",
  ownerId: owner,
  entityType: "artist",
  title: "Favoritos de los 80",
  description: null,
  audience: "followers",
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
};

const albumListRow = { ...listRow, entityType: "release-group", title: "Discos que me cambiaron" };

/** Prepara los mocks de `select` para un `getOwnedList`: fila + ítems + pin. */
function mockOwnedList(row: unknown, items: unknown[] = [], pinned = false) {
  mocks.db.select
    .mockReturnValueOnce(chain([row]))
    .mockReturnValueOnce(chain(items))
    .mockReturnValueOnce(chain(pinned ? [{ listId: (row as { id: string }).id }] : []));
}

describe("servicio de listas", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    portraitCovers.resolve.mockResolvedValue(new Map());
  });

  it("resuelve el objetivo y rechaza uno inexistente con LIST_TARGET_INVALID", async () => {
    mocks.db.select.mockReturnValue(chain([{ id: target.id }]));
    const resolved = await resolveListTarget("artist", target.id);
    expect(resolved.type).toBe("artist");

    mocks.db.select.mockReturnValue(chain([]));
    await expect(resolveListTarget("artist", target.id)).rejects.toMatchObject({
      code: "LIST_TARGET_INVALID",
      status: 404,
    });
  });

  it("crea una lista válida y normaliza título y descripción", async () => {
    mocks.db.insert.mockReturnValue(chain([listRow]));
    mockOwnedList(listRow);

    const result = await createList({ theme: "recommendations", ownerId: owner, entityType: "artist", title: "  Favoritos de los 80  " });
    expect(result.title).toBe("Favoritos de los 80");
    expect(result.entityType).toBe("artist");
    expect(result.audience).toBe("followers");
    expect(result.items).toEqual([]);
    expect(result.itemCount).toBe(0);
    expect(result.coverThumbs).toEqual([]);
    expect(result.pinned).toBe(false);
  });

  it("rechaza título vacío", async () => {
    await expect(createList({ theme: "recommendations", ownerId: owner, entityType: "artist", title: "   " })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("rechaza descripción demasiado larga", async () => {
    await expect(
      createList({ theme: "recommendations", ownerId: owner, entityType: "artist", title: "ok", description: "x".repeat(501) }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("getOwnedList devuelve 404 para lista ajena", async () => {
    mocks.db.select.mockReturnValue(chain([]));
    await expect(getOwnedList(listRow.id, "otro")).rejects.toMatchObject({
      code: "LIST_NOT_FOUND",
      status: 404,
    });
  });

  it("getOwnedList devuelve el detalle con conteo, carátulas y estado de fijado", async () => {
    mockOwnedList(
      albumListRow,
      [
        {
          id: "i1",
          position: 1,
          artistId: null,
          releaseGroupId: "rg1",
          recordingId: null,
          artistName: null,
          releaseTitle: "A",
          releaseCover: "http://c/1",
          recordingTitle: null,
        },
        {
          id: "i2",
          position: 2,
          artistId: null,
          releaseGroupId: "rg2",
          recordingId: null,
          artistName: null,
          releaseTitle: "B",
          releaseCover: null,
          recordingTitle: null,
        },
      ],
      true,
    );
    const result = await getOwnedList(albumListRow.id, owner);
    expect(result.itemCount).toBe(2);
    expect(result.coverThumbs).toEqual(["http://c/1"]);
    expect(result.pinned).toBe(true);
  });

  it("enriquece los ítems con artista acreditado y carátula representativa de canción", async () => {
    const songListRow = { ...listRow, entityType: "recording", title: "Temas del año" };
    mockOwnedList(songListRow, [
      {
        id: "i1",
        position: 1,
        artistId: null,
        releaseGroupId: "rg1",
        recordingId: null,
        artistName: null,
        releaseTitle: "Rumours",
        releaseCover: "http://c/rumours",
        recordingTitle: null,
        creditedArtist: "Fleetwood Mac",
        songCover: null,
      },
      {
        id: "i2",
        position: 2,
        artistId: null,
        releaseGroupId: null,
        recordingId: "rec1",
        artistName: null,
        releaseTitle: null,
        releaseCover: null,
        recordingTitle: "Dreams",
        creditedArtist: "Fleetwood Mac",
        songCover: "http://c/song",
      },
      {
        id: "i3",
        position: 3,
        artistId: null,
        releaseGroupId: null,
        recordingId: "rec2",
        artistName: null,
        releaseTitle: null,
        releaseCover: null,
        recordingTitle: "Rara",
        creditedArtist: null,
        songCover: null,
      },
    ]);
    const result = await getOwnedList(songListRow.id, owner);
    expect(result.items[0]?.target.artistName).toBe("Fleetwood Mac");
    expect(result.items[1]?.target).toMatchObject({
      title: "Dreams",
      artistName: "Fleetwood Mac",
      coverThumbUrl: "http://c/song",
    });
    expect(result.items[2]?.target.coverThumbUrl).toBeNull();
    // coverThumbs del detalle combina la del álbum y la representativa de canción
    expect(result.coverThumbs).toEqual(["http://c/rumours", "http://c/song"]);
  });

  it("updateList valida que haya al menos un campo", async () => {
    await expect(updateList(listRow.id, owner, {})).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("updateList actualiza audiencia y rechaza lista ajena", async () => {
    mocks.db.update.mockReturnValue(chain([{ ...listRow, audience: "public" }]));
    mockOwnedList({ ...listRow, audience: "public" });

    const result = await updateList(listRow.id, owner, { audience: "public" });
    expect(result.audience).toBe("public");

    mocks.db.update.mockReturnValue(chain([]));
    await expect(updateList(listRow.id, "ajeno", { audience: "public" })).rejects.toMatchObject({
      code: "LIST_NOT_FOUND",
    });
  });

  // Tema y "sobre" (openspec: add-list-themes-phase1).
  it("updateList cambia el tema y, al fijar un género, limpia el artista", async () => {
    let set: Record<string, unknown> | undefined;
    mocks.db.update.mockReturnValue({
      set: (values: Record<string, unknown>) => {
        set = values;
        return chain([listRow]);
      },
    });
    mocks.db.select.mockReturnValueOnce(chain([{ id: "g1" }])); // el género existe
    mockOwnedList(listRow);

    await updateList(listRow.id, owner, { theme: "hidden_gems", subjectGenreId: "g1" });
    expect(set).toEqual({ theme: "hidden_gems", subjectArtistId: null, subjectGenreId: "g1" });
  });

  it("updateList con subjectGenreId null quita el sobre", async () => {
    let set: Record<string, unknown> | undefined;
    mocks.db.update.mockReturnValue({
      set: (values: Record<string, unknown>) => {
        set = values;
        return chain([listRow]);
      },
    });
    mockOwnedList(listRow);

    await updateList(listRow.id, owner, { subjectGenreId: null });
    expect(set).toEqual({ subjectArtistId: null, subjectGenreId: null });
  });

  it("resolveListSubject rechaza los dos a la vez y un id inexistente", async () => {
    await expect(resolveListSubject({ subjectArtistId: "a1", subjectGenreId: "g1" })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
    mocks.db.select.mockReturnValueOnce(chain([]));
    await expect(resolveListSubject({ subjectArtistId: "a1" })).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("createList guarda el tema", async () => {
    let values: Record<string, unknown> | undefined;
    mocks.db.insert.mockReturnValue({
      values: (v: Record<string, unknown>) => {
        values = v;
        return chain([listRow]);
      },
    });
    mockOwnedList(listRow);
    await createList({ theme: "moment", ownerId: owner, entityType: "artist", title: "Para manejar" });
    expect(values).toMatchObject({ theme: "moment", subjectArtistId: null, subjectGenreId: null });
  });

  it("deleteList borra solo listas propias", async () => {
    mocks.db.delete.mockReturnValue(chain([{ id: listRow.id }]));
    await expect(deleteList(listRow.id, owner)).resolves.toBeUndefined();

    mocks.db.delete.mockReturnValue(chain([]));
    await expect(deleteList(listRow.id, "ajeno")).rejects.toMatchObject({ code: "LIST_NOT_FOUND" });
  });

  it("el mosaico de una lista de artistas sin foto usa su carátula de respaldo en su lugar (add-artist-portrait-fallback)", async () => {
    portraitCovers.resolve.mockResolvedValue(
      new Map([
        ["a-sin-foto", { id: "rg1", title: "Single", thumbUrl: "/covers/sin-foto.webp" }],
        ["a-otro", { id: "rg2", title: "EP", thumbUrl: "/covers/otro.webp" }],
      ]),
    );
    mocks.db.select
      .mockReturnValueOnce(chain([{ list: albumListRow, pinnedAt: null }]))
      .mockReturnValueOnce(chain([{ entityType: "artist", n: 3 }]))
      .mockReturnValueOnce(chain([{ n: 0 }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([{ listId: albumListRow.id, n: 3 }]))
      // Un artista con foto en la posición 2; los otros dos no tienen foto (posiciones 1 y 3).
      .mockReturnValueOnce(chain([{ listId: albumListRow.id, position: 2, cover: "https://upload.wikimedia.org/foto.jpg", rn: 1 }]))
      .mockReturnValueOnce(
        chain([
          { listId: albumListRow.id, position: 3, artistId: "a-otro" },
          { listId: albumListRow.id, position: 1, artistId: "a-sin-foto" },
          { listId: albumListRow.id, position: 4, artistId: "a-sin-nada" },
        ]),
      );

    const result = await listMyLists(owner);

    expect(portraitCovers.resolve).toHaveBeenCalledWith(["a-otro", "a-sin-foto", "a-sin-nada"]);
    // Orden de la lista: posiciones 1, 2 y 3; el artista sin ninguna carátula no aporta tesela.
    expect(result.lists[0]?.coverThumbs).toEqual(["/covers/sin-foto.webp", "https://upload.wikimedia.org/foto.jpg", "/covers/otro.webp"]);
    // Solo las carátulas de la fuente original se espejan; las de respaldo ya son miniaturas guardadas.
    expect(coverMirror.scheduleCoverMirrorsForUrls).toHaveBeenCalledWith(["https://upload.wikimedia.org/foto.jpg"]);
  });

  it("listMyLists pagina, enriquece y valida paginación", async () => {
    mocks.db.select
      // página de listas (join con pin)
      .mockReturnValueOnce(chain([{ list: albumListRow, pinnedAt: new Date("2026-02-01T00:00:00Z") }]))
      // cifras por tipo (openspec: redesign-me-lists-toolbar)
      .mockReturnValueOnce(chain([{ entityType: "release-group", n: 5 }, { entityType: "artist", n: 2 }]))
      // listas sin tema (openspec: add-list-themes-phase1)
      .mockReturnValueOnce(chain([{ n: 4 }]))
      // enrichLists: tema y "sobre"
      .mockReturnValueOnce(
        chain([{ id: albumListRow.id, theme: "recommendations", artistId: null, artistName: null, genreId: "g1", genreSlug: "doom-metal", genreName: "Doom metal", genreNameEs: null }]),
      )
      // enrichLists: conteos
      .mockReturnValueOnce(chain([{ listId: albumListRow.id, n: 3 }]))
      // enrichLists: carátulas
      .mockReturnValueOnce(
        chain([
          { listId: albumListRow.id, position: 1, cover: "http://c/1", rn: 1 },
          { listId: albumListRow.id, position: 2, cover: "http://c/2", rn: 2 },
        ]),
      )
      // enrichLists: artistas sin foto (carátula de respaldo)
      .mockReturnValueOnce(chain([]));
    const result = await listMyLists(owner);
    expect(result.lists.length).toBe(1);
    expect(result.lists[0]?.itemCount).toBe(3);
    expect(result.lists[0]?.coverThumbs).toEqual(["http://c/1", "http://c/2"]);
    expect(result.lists[0]?.pinned).toBe(true);
    expect(result.counts).toEqual({ artist: 2, "release-group": 5, recording: 0 });
    expect(result.unthemedCount).toBe(4);
    expect(result.lists[0]?.theme).toBe("recommendations");
    expect(result.lists[0]?.subject).toEqual({ type: "genre", id: "g1", slug: "doom-metal", name: "Doom metal", nameEs: null });

    await expect(listMyLists(owner, 0)).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("listMyLists agenda el espejo de las carátulas de las tarjetas", async () => {
    mocks.db.select
      .mockReturnValueOnce(chain([{ list: albumListRow, pinnedAt: null }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([{ n: 0 }])) // listas sin tema
      .mockReturnValueOnce(chain([])) // tema y "sobre"
      .mockReturnValueOnce(chain([{ listId: albumListRow.id, n: 2 }]))
      .mockReturnValueOnce(
        chain([
          { listId: albumListRow.id, cover: "https://coverartarchive.org/release-group/x/front-250", rn: 1 },
          { listId: albumListRow.id, cover: "/uploads/covers/x/a.webp", rn: 2 },
        ]),
      );

    await listMyLists(owner);

    expect(coverMirror.scheduleCoverMirrorsForUrls).toHaveBeenCalledWith(["https://coverartarchive.org/release-group/x/front-250", "/uploads/covers/x/a.webp"]);
  });

  it("el detalle de una lista agenda el espejo de las carátulas de sus ítems", async () => {
    mockOwnedList(albumListRow, [
      {
        id: "i1",
        position: 1,
        artistId: null,
        releaseGroupId: "rg1",
        recordingId: null,
        artistName: null,
        releaseTitle: "A",
        releaseCover: "https://coverartarchive.org/release-group/x/front-250",
        recordingTitle: null,
      },
    ]);

    await getOwnedList(albumListRow.id, owner);

    expect(coverMirror.scheduleCoverMirrorsForUrls).toHaveBeenCalledWith(["https://coverartarchive.org/release-group/x/front-250"]);
  });

  it("listMyLists rechaza sort y entityType inválidos", async () => {
    await expect(
      listMyLists(owner, 1, 20, { sort: "loco" as never }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      listMyLists(owner, 1, 20, { entityType: "cancion" as never }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("listMyLists acepta búsqueda, filtro por tipo y orden alfabético", async () => {
    mocks.db.select
      .mockReturnValueOnce(chain([{ list: albumListRow, pinnedAt: null }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]));
    const result = await listMyLists(owner, 1, 20, {
      q: "  disco ",
      entityType: "release-group",
      sort: "alpha",
    });
    expect(result.lists[0]?.pinned).toBe(false);
    expect(result.lists[0]?.itemCount).toBe(0);
  });

  it("listUserLists devuelve vacío sin permiso", async () => {
    mocks.getProfileByUsername.mockResolvedValue({
      id: "u1",
      profileVisibility: "private",
      relation: "none",
      blockedByMe: false,
    });
    const result = await listUserLists("usuario", owner);
    expect(result.lists).toEqual([]);
    expect(result.totalCount).toBe(0);
    expect(mocks.db.select).not.toHaveBeenCalled();
  });

  const publicProfile = {
    id: "u1",
    profileVisibility: "public",
    relation: "none",
    blockedByMe: false,
  };

  it("listUserLists enriquece las listas visibles y trae el total real", async () => {
    mocks.getProfileByUsername.mockResolvedValue(publicProfile);
    // Orden de las consultas: filas y total en paralelo, luego conteos y carátulas.
    mocks.db.select
      .mockReturnValueOnce(chain([{ list: albumListRow, pinnedAt: null }]))
      .mockReturnValueOnce(chain([{ n: 23 }]))
      .mockReturnValueOnce(chain([])) // tema y "sobre"
      .mockReturnValueOnce(chain([{ listId: albumListRow.id, n: 5 }]))
      .mockReturnValueOnce(chain([{ listId: albumListRow.id, cover: "http://c/1", rn: 1 }]));
    const result = await listUserLists("usuario", owner);
    expect(result.lists[0]?.itemCount).toBe(5);
    expect(result.lists[0]?.coverThumbs).toEqual(["http://c/1"]);
    expect(result.lists[0]?.pinned).toBe(false);
    // El total no es el tamaño de la página: el estante del perfil lo necesita
    // para saber cuántas listas quedan fuera del riel.
    expect(result.totalCount).toBe(23);
    expect(result.hasNext).toBe(false);
  });

  it("listUserLists marca como fijadas las que el dueño fijó", async () => {
    mocks.getProfileByUsername.mockResolvedValue(publicProfile);
    mocks.db.select
      .mockReturnValueOnce(
        chain([
          { list: albumListRow, pinnedAt: new Date("2026-02-01T00:00:00Z") },
          { list: { ...listRow, id: "00000000-0000-4000-8000-000000000009" }, pinnedAt: null },
        ]),
      )
      .mockReturnValueOnce(chain([{ n: 2 }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]));
    const result = await listUserLists("usuario", owner);
    expect(result.lists.map((list) => list.pinned)).toEqual([true, false]);
  });

  it("listUserLists pagina con pageSize+1 filas y acepta búsqueda, tipo y orden", async () => {
    mocks.getProfileByUsername.mockResolvedValue(publicProfile);
    const extra = { ...listRow, id: "00000000-0000-4000-8000-00000000000a" };
    mocks.db.select
      .mockReturnValueOnce(
        chain([
          { list: albumListRow, pinnedAt: null },
          { list: extra, pinnedAt: null },
        ]),
      )
      .mockReturnValueOnce(chain([{ n: 2 }]))
      .mockReturnValueOnce(chain([]))
      .mockReturnValueOnce(chain([]));
    const result = await listUserLists("usuario", owner, 1, 1, {
      q: "  disco ",
      entityType: "release-group",
      sort: "alpha",
    });
    expect(result.lists).toHaveLength(1);
    expect(result.hasNext).toBe(true);
  });

  it("listUserLists rechaza un orden o tipo inválido", async () => {
    mocks.getProfileByUsername.mockResolvedValue(publicProfile);
    await expect(
      listUserLists("usuario", owner, 1, 20, { sort: "popular" as unknown as "recent" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    await expect(
      listUserLists("usuario", owner, 1, 20, { entityType: "playlist" as unknown as "artist" }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("getUserListDetail oculta listas no visibles", async () => {
    mocks.getProfileByUsername.mockResolvedValue({
      id: "u1",
      profileVisibility: "private",
      relation: "none",
      blockedByMe: false,
    });
    await expect(getUserListDetail("usuario", listRow.id, owner)).rejects.toMatchObject({
      code: "LIST_NOT_FOUND",
    });
  });

  it("pinList fija una lista propia y rechaza una ajena", async () => {
    mocks.db.select.mockReturnValueOnce(chain([{ id: listRow.id }]));
    mocks.db.insert.mockReturnValue(chain([]));
    await expect(pinList(listRow.id, owner)).resolves.toBeUndefined();

    mocks.db.select.mockReturnValueOnce(chain([]));
    await expect(pinList(listRow.id, "ajeno")).rejects.toMatchObject({ code: "LIST_NOT_FOUND" });
  });

  it("unpinList desfija una lista propia y rechaza una ajena", async () => {
    mocks.db.select.mockReturnValueOnce(chain([{ id: listRow.id }]));
    mocks.db.delete.mockReturnValue(chain([]));
    await expect(unpinList(listRow.id, owner)).resolves.toBeUndefined();

    mocks.db.select.mockReturnValueOnce(chain([]));
    await expect(unpinList(listRow.id, "ajeno")).rejects.toMatchObject({ code: "LIST_NOT_FOUND" });
  });

  it("addItemToList agrega al final y rechaza tipo distinto", async () => {
    mocks.db.select
      .mockReturnValueOnce(chain([listRow])) // validar lista
      .mockReturnValueOnce(chain([{ id: target.id }])) // resolveListTarget
      .mockReturnValueOnce(chain([{ id: listRow.id }])) // bloqueo de la lista (FOR NO KEY UPDATE)
      .mockReturnValueOnce(chain([{ max: 2 }])); // max position
    mocks.db.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(mocks.db));
    mockOwnedList(listRow); // getOwnedList al final
    mocks.db.insert.mockReturnValue(chain([{ id: "i1" }]));
    mocks.db.update.mockReturnValue(chain([]));

    const result = await addItemToList(listRow.id, owner, target);
    expect(result.id).toBe(listRow.id);
    expect(mocks.db.update).toHaveBeenCalledTimes(1);

    vi.clearAllMocks();
    mocks.db.select.mockReturnValue(chain([listRow]));
    await expect(addItemToList(listRow.id, owner, { type: "recording", id: target.id })).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("addItemToList no toca updated_at cuando el ítem ya estaba (onConflictDoNothing sin efecto)", async () => {
    mocks.db.select
      .mockReturnValueOnce(chain([listRow])) // validar lista
      .mockReturnValueOnce(chain([{ id: target.id }])) // resolveListTarget
      .mockReturnValueOnce(chain([{ id: listRow.id }])) // bloqueo de la lista (FOR NO KEY UPDATE)
      .mockReturnValueOnce(chain([{ max: 2 }])); // max position
    mocks.db.transaction.mockImplementation(async (fn: (tx: unknown) => Promise<unknown>) => fn(mocks.db));
    mockOwnedList(listRow); // getOwnedList al final
    mocks.db.insert.mockReturnValue(chain([])); // onConflictDoNothing: nada insertado

    const result = await addItemToList(listRow.id, owner, target);
    expect(result.id).toBe(listRow.id);
    expect(mocks.db.update).not.toHaveBeenCalled();
  });

  it("removeItemFromList elimina el ítem de una lista propia", async () => {
    mocks.db.select.mockReturnValueOnce(chain([{ id: listRow.id }])); // validar lista
    mockOwnedList(listRow);
    mocks.db.delete.mockReturnValue(chain([]));

    const result = await removeItemFromList(listRow.id, "i1", owner);
    expect(result.id).toBe(listRow.id);
  });

  it("reorderListItems reordena en una sola sentencia, sin un UPDATE por ítem", async () => {
    mocks.db.select.mockReturnValueOnce(chain([{ id: listRow.id }])); // validar lista
    mockOwnedList(listRow);
    mocks.db.execute.mockResolvedValue([]);

    const result = await reorderListItems(listRow.id, owner, ["i2", "i1", "i3"]);
    expect(result.id).toBe(listRow.id);
    expect(mocks.db.execute).toHaveBeenCalledTimes(1);
    expect(mocks.db.update).not.toHaveBeenCalled();
  });
});

describe("createList — audiencia del contenido nuevo (spec default-audience)", () => {
  beforeEach(() => vi.clearAllMocks());

  function arrangeCreate() {
    const values = vi.fn(() => ({ returning: vi.fn().mockResolvedValue([listRow]) }));
    mocks.db.insert.mockReturnValue({ values });
    mockOwnedList(listRow);
    return values;
  }

  it("guarda la audiencia que resuelve la preferencia del usuario", async () => {
    const values = arrangeCreate();
    audience.resolve.mockResolvedValueOnce("public");

    await createList({ theme: "recommendations", ownerId: owner, entityType: "artist", title: "Mi lista" });

    expect(audience.resolve).toHaveBeenCalledWith(owner, "list", undefined);
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ audience: "public" }));
  });

  it("le pasa al resolvedor la audiencia explícita de la petición", async () => {
    arrangeCreate();

    await createList({ theme: "recommendations", ownerId: owner, entityType: "artist", title: "Mi lista", audience: "private" });

    expect(audience.resolve).toHaveBeenCalledWith(owner, "list", "private");
  });

  it("sin preferencia ni valor explícito nace con el default de listas (`followers`)", async () => {
    const values = arrangeCreate();

    await createList({ theme: "recommendations", ownerId: owner, entityType: "artist", title: "Mi lista" });

    expect(values).toHaveBeenCalledWith(expect.objectContaining({ audience: "followers" }));
  });

  // openspec: redesign-me-lists-phase2
  it("listMyLists solo agrega el orden de las vacías si se lo piden", async () => {
    // Las claves de `orderBy` de la consulta de la página (la primera).
    const orderKeys = async (emptyLast?: boolean) => {
      vi.clearAllMocks();
      let keys = -1;
      const page: unknown = new Proxy(
        {},
        {
          get(_t, prop) {
            if (prop === "then") return (resolve: (rows: unknown[]) => void) => resolve([]);
            return (...args: unknown[]) => {
              if (prop === "orderBy") keys = args.length;
              return page;
            };
          },
        },
      );
      mocks.db.select.mockReturnValueOnce(page).mockReturnValue(chain([]));
      await listMyLists(owner, 1, 20, { emptyLast });
      return keys;
    };
    const plain = await orderKeys();
    expect(await orderKeys(true)).toBe(plain + 1);
  });
});
