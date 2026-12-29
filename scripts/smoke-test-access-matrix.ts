// Smoke test de permisos entre cuentas contra Postgres REAL (docs/06-operations/access-matrix.md): recorre las rutas de la API según su clase en
// `smoke-lib/access-matrix.ts`, con los route handlers y las sesiones de verdad.
//   - `owned`: otra persona, con el mismo pedido que hace el dueño, recibe 403 o 404 y no cambia ni una fila del dueño; al dueño le funciona
//     (sin ese control, un 400 por un pedido mal armado pasaría por un permiso negado).
//   - `scoped`: la llamada de otra persona no toca las filas del dueño, y la del dueño sí.
//   - `audience` y las lecturas de `session`: lo privado del dueño no aparece en ninguna respuesta a otra persona.
//   - Todas las que exigen sesión rechazan a quien no la tiene, y las de `role`, a una cuenta sin el permiso.
// Escribe un artista, seis álbumes, un género y un concierto sintéticos (MBID `5e0ce000-0000-4000-8000-00000000ac*`) y usuarios `smoke_matrix_*`, y
// los borra al terminar (también si falla). No sale a internet: `fetch` falla. Si se interrumpió, limpiar con
//   DELETE FROM league WHERE title LIKE 'Smoke matriz %';
//   DELETE FROM app_user WHERE username LIKE 'smoke_matrix_%';
//   DELETE FROM tournament WHERE id IN (SELECT tournament_id FROM tournament_entry e JOIN release_group r ON r.id = e.release_group_id
//     WHERE r.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000ac%');
//   DELETE FROM concert WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000ac%';
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000ac%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000ac%';
//   DELETE FROM genre WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000ac%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-access-matrix.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { inArray, like, sql } from "drizzle-orm";
import sharp from "sharp";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { ACCESS_MATRIX, ACCESS_OF } from "./smoke-lib/access-matrix";
import { captureAfter } from "./smoke-lib/chaos";
import { runSmoke } from "./smoke-lib/run";

assertSmokeAllowed();

process.env.STORAGE_DRIVER = "local";
const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000ac";
const byMbid = (column: unknown) => sql`${column}::text LIKE ${`${MBID_PREFIX}%`}`;
const mbid = (n: number) => `${MBID_PREFIX}${n.toString(16).padStart(2, "0")}`;
const suffix = randomUUID().slice(0, 8);
/** Va en todo texto privado del dueño: si aparece en una respuesta a otra persona, se filtró algo. */
const SECRET = `secreto${suffix}`;
const YEAR = new Date().getUTCFullYear();

// --- Peticiones: la sesión la decide `token`, que lee el `next/headers` simulado ---

let token: string | null = null;
const after = captureAfter();
const nodeModule = createRequire(import.meta.url)("node:module") as { _load: (request: string, parent: object | null, isMain: boolean) => unknown };
const originalLoad = nodeModule._load;
nodeModule._load = function (request, parent, isMain) {
  if (request !== "next/headers") return originalLoad.call(this, request, parent, isMain);
  return {
    cookies: async () => ({ get: (name: string) => (token && name === "__Host-music_session" ? { value: token } : undefined), set: () => {}, delete: () => {} }),
    headers: async () => new Headers(),
    draftMode: async () => ({ isEnabled: false }),
  };
};
globalThis.fetch = (async () => {
  throw new Error("este smoke test no sale a internet");
}) as typeof fetch;

interface Call {
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: unknown;
  form?: () => FormData;
}
interface Answer {
  status: number;
  code: string | null;
  bytes: Buffer;
  text: string;
  json: Record<string, unknown>;
}

async function call(as: string | null, key: string, { params = {}, query = {}, body, form }: Call = {}): Promise<Answer> {
  const [method, route] = key.split(" ") as [string, string];
  const handlers = (await import(`../src/app${route}/route`)) as Record<string, (request: Request, context: unknown) => Promise<Response>>;
  const { NextRequest } = await import("next/server");
  const path = route.replace(/\[(\w+)\]/g, (_, name: string) => encodeURIComponent(params[name] ?? randomUUID()));
  const init = form
    ? { method, body: form() }
    : { method, ...(method === "GET" ? {} : { headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) }) };
  const context = { params: Promise.resolve(Object.fromEntries([...route.matchAll(/\[(\w+)\]/g)].map(([, name]) => [name!, params[name!] ?? randomUUID()]))) };
  token = as;
  const response = await handlers[method]!(new NextRequest(`http://localhost${path}?${new URLSearchParams(query)}`, init), context);
  const bytes = Buffer.from(await response.arrayBuffer());
  const text = bytes.toString("utf8");
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    // Sin cuerpo o imagen.
  }
  return { status: response.status, code: typeof json.code === "string" ? json.code : null, bytes, text, json };
}

const ok = (answer: Answer) => answer.status >= 200 && answer.status < 300;
const shown = (answer: Answer) => `${answer.status}${answer.code ? ` ${answer.code}` : ""}`;

async function load() {
  // Las imágenes para compartir son JSX y `tsx` lo compila contra un `React` global, que en Next no hace falta.
  (globalThis as { React?: unknown }).React ??= await import("react");
  const [{ db }, schema, sessions, storage] = await Promise.all([
    import("../src/db"),
    import("../src/db/schema"),
    import("../src/services/auth/sessions"),
    import("../src/services/storage/image-service"),
  ]);
  return { db, ...schema, sessions, storage };
}

// --- Foto de todo lo que cuelga de una persona ---

let links: { child: string; col: string; parent: string }[] | null = null;

/** Las filas del dueño y las que cuelgan de ellas (hasta cuatro saltos por claves foráneas): sale del esquema, así una tabla nueva entra sola. */
async function snapshot(userId: string): Promise<string> {
  const { db } = await load();
  links ??= Array.from(
    await db.execute<{ child: string; col: string; parent: string }>(sql`
      SELECT c.conrelid::regclass::text AS child, a.attname::text AS col, c.confrelid::regclass::text AS parent
      FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
      JOIN pg_attribute p ON p.attrelid = c.confrelid AND p.attnum = c.confkey[1]
      WHERE c.contype = 'f' AND cardinality(c.conkey) = 1 AND p.attname = 'id' ORDER BY 1, 2`),
  );
  const [account] = await db.execute<{ row: string }>(sql`SELECT to_jsonb(u)::text AS row FROM app_user u WHERE id = ${userId}::uuid`);
  const rows = new Set<string>([`app_user ${account?.row}`]);
  let frontier = new Map<string, Set<string>>([["app_user", new Set([userId])]]);
  const visited = new Map<string, Set<string>>();
  for (let depth = 0; depth < 4 && frontier.size > 0; depth++) {
    const next = new Map<string, Set<string>>();
    const reads = links
      // A otra cuenta no se salta: lo suyo no es del dueño.
      .filter((link) => frontier.has(link.parent) && link.child !== "app_user")
      .map(async (link) => {
        const found = await db.execute<{ id: string | null; row: string }>(sql`
          SELECT to_jsonb(t) ->> 'id' AS id, (to_jsonb(t) - 'last_seen_at')::text AS row
          FROM ${sql.identifier(link.child)} t WHERE ${sql.identifier(link.col)} IN (${sql.join([...frontier.get(link.parent)!].map((id) => sql`${id}::uuid`), sql`, `)})`);
        for (const { id, row } of found) {
          rows.add(`${link.child} ${row}`);
          if (!id || visited.get(link.child)?.has(id)) continue;
          visited.set(link.child, (visited.get(link.child) ?? new Set()).add(id));
          next.set(link.child, (next.get(link.child) ?? new Set()).add(id));
        }
      });
    await Promise.all(reads);
    frontier = next;
  }
  return [...rows].sort().join("\n");
}

async function cleanup() {
  const { db, appUser, artist, concert, genre, image, league, releaseGroup, tierCustomItem, tournament, tournamentEntry } = await load();
  await after.drain();
  const users = db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_matrix_%"));
  const albums = db.select({ id: releaseGroup.id }).from(releaseGroup).where(byMbid(releaseGroup.mbid));
  const images = await db.select({ id: tierCustomItem.imageId }).from(tierCustomItem).where(inArray(tierCustomItem.ownerId, users));
  const { storage } = await load();
  await db.update(tierCustomItem).set({ imageId: null }).where(inArray(tierCustomItem.ownerId, users));
  for (const { id } of images) if (id) await storage.imageService.deleteImage(id);
  await db.delete(image).where(inArray(image.id, images.flatMap(({ id }) => (id ? [id] : []))));
  await db.delete(league).where(like(league.title, "Smoke matriz %"));
  await db.delete(appUser).where(like(appUser.username, "smoke_matrix_%"));
  await db
    .delete(tournament)
    .where(inArray(tournament.id, db.select({ id: tournamentEntry.tournamentId }).from(tournamentEntry).where(inArray(tournamentEntry.releaseGroupId, albums))));
  await db.execute(sql`DELETE FROM duel WHERE a_release_group_id IN (SELECT id FROM release_group WHERE mbid::text LIKE ${`${MBID_PREFIX}%`})`);
  await db.delete(concert).where(byMbid(concert.mbid));
  await db.delete(releaseGroup).where(byMbid(releaseGroup.mbid));
  await db.delete(artist).where(byMbid(artist.mbid));
  await db.delete(genre).where(byMbid(genre.mbid));
}

interface Case extends Call {
  key: string;
  /** Código con el que se frena al dueño ya pasado el permiso (una regla del recurso); por defecto, 2xx. */
  ownerCode?: string;
  /** La llamada del dueño puede no cambiar nada (lee, o ya estaba así). */
  still?: boolean;
}

/** Lo que el dueño crea por la API, y los pedidos que se prueban sobre eso. */
async function seed(owner: { id: string; username: string; token: string }, others: { requester: string; follower: string; collector: { id: string; token: string } }) {
  const { db, artist, concert, concertPerformer, credit, genre, listenEntry, rating: ratingTable, releaseGroup, sessions, userFollow } = await load();
  const [band] = await db
    .insert(artist)
    .values({ mbid: mbid(0), type: "group", name: `Smoke Matriz ${suffix}`, discographySyncedAt: new Date(), discographyCompleteAt: new Date(), discographyCheckedAt: new Date() })
    .returning({ id: artist.id });
  const albums = (
    await db
      .insert(releaseGroup)
      .values([1, 2, 3, 4, 5, 6].map((n) => ({ mbid: mbid(n), title: `Smoke Matriz ${n}`, category: "studio" })))
      .returning({ id: releaseGroup.id })
  ).map(({ id }) => id) as [string, string, string, string, string, string];
  await db.insert(credit).values(albums.map((releaseGroupId) => ({ artistId: band!.id, releaseGroupId, role: "primary", position: 0 })));
  await db.insert(genre).values({ mbid: mbid(16), slug: `smoke-matriz-${suffix}`, name: `Smoke Matriz ${suffix}` });
  const concerts = await db
    .insert(concert)
    .values([32, 33].map((n) => ({ mbid: mbid(n), name: "Smoke Matriz", kind: "concert", eventDate: `2015-05-${n - 20}`, source: "musicbrainz", city: "Santiago", country: "CL" })))
    .returning({ id: concert.id });
  await db
    .insert(concertPerformer)
    .values(concerts.map(({ id }) => ({ concertId: id, artistMbid: mbid(0), artistName: "Smoke Matriz", artistId: band!.id, role: "main", position: 0 })));
  await db.insert(userFollow).values([
    { followerId: others.requester, followedId: owner.id, status: "pending" },
    { followerId: others.follower, followedId: owner.id, status: "accepted" },
  ]);

  // La discografía solo se comparte con todos sus discos valorados, y una tier list se copia por sus ítems en un nivel (con nota).
  await db.insert(ratingTable).values(albums.slice(1).map((releaseGroupId) => ({ userId: owner.id, releaseGroupId, stars: "3.0" })));

  const make = async (key: string, input: Call, as = owner.token): Promise<Record<string, unknown>> => {
    const answer = await call(as, key, input);
    if (!ok(answer)) throw new Error(`no se pudo preparar ${key}: ${shown(answer)} ${answer.text.slice(0, 200)}`);
    return answer.json;
  };
  type Entity = { id: string; tournamentId?: string; items?: { id: string }[]; tray?: { id: string }[] };
  const entity = async (field: string, key: string, input: Call, as?: string) => (await make(key, input, as))[field] as Entity;
  const album = (id: string) => ({ type: "release-group", id });
  const secret = { audience: "private" };

  const list = await entity("list", "POST /api/me/lists", { body: { entityType: "release-group", title: `${SECRET} lista`, theme: "recommendations", ...secret } });
  let items: string[] = [];
  for (const id of albums.slice(0, 2)) {
    items = (await entity("list", "POST /api/me/lists/[listId]/items", { params: { listId: list.id }, body: { target: album(id) } })).items!.map((item) => item.id);
  }
  const camino = await entity("camino", "POST /api/me/caminos", { body: { title: `${SECRET} camino`, ...secret } });
  await make("POST /api/me/caminos/[caminoId]/albums", { params: { caminoId: camino.id }, body: { releaseGroupId: albums[0] } });
  await make("POST /api/me/artist-journeys/[artistId]", { params: { artistId: band!.id } });
  const top = await entity("lamina", "POST /api/me/cards", { body: { title: `${SECRET} top`, format: "top5", entityType: "release-group", targetIds: albums.slice(0, 3) } });
  const picked = { type: "picked", targetIds: albums.slice(0, 4) };
  const tier = await entity("tierList", "POST /api/me/cards", { body: { kind: "tier", title: `${SECRET} tier`, entityType: "release-group", source: picked } });
  const custom = await entity("tierList", "POST /api/me/cards", { body: { kind: "tier", title: `${SECRET} propia`, entityType: "custom", source: { type: "empty" } } });
  await make("POST /api/me/cards/[id]/custom-items", { params: { id: custom.id }, body: { name: `${SECRET} elemento` } });
  const [customItem] = await db.execute<{ id: string }>(sql`SELECT custom_item_id AS id FROM user_list_item WHERE list_id = ${custom.id}::uuid`);
  const bracket = await entity("bracket", "POST /api/me/cards", { body: { kind: "bracket", title: `${SECRET} cuadro`, entityType: "release-group", source: picked } });
  const bracketItems = bracket.items!.map((item) => item.id);
  const [topItem] = await db.execute<{ id: string }>(sql`SELECT id FROM user_list_item WHERE list_id = ${top.id}::uuid ORDER BY position LIMIT 1`);
  const topItems = Array.from(await db.execute<{ id: string }>(sql`SELECT id FROM user_list_item WHERE list_id = ${top.id}::uuid ORDER BY position`)).map(({ id }) => id);
  const tierItems = Array.from(await db.execute<{ id: string }>(sql`SELECT id FROM user_list_item WHERE list_id = ${tier.id}::uuid ORDER BY position`)).map(({ id }) => id);
  const tiers = (first: string[]) => [first, [], [], [], [], [], []];

  const entry = await entity("entry", "POST /api/me/collection", { body: { releaseGroupId: albums[0], format: "vinyl", note: `${SECRET} colección`, ...secret } });
  const wanted = (await make("POST /api/me/collection/wanted", { body: { releaseGroupId: albums[1], entries: [{ format: "cd", note: `${SECRET} deseo` }], ...secret } }))
    .entries as Entity[];
  const memory = await entity("entry", "POST /api/me/concerts", { body: { artistId: band!.id, eventDate: "2015-05-12", city: "Santiago", country: "CL", note: `${SECRET} concierto`, ...secret } });
  await make("POST /api/concerts/[id]/attendance", { params: { id: concerts[1]!.id } });
  const listen = await entity("entry", "POST /api/me/diary", { body: { target: album(albums[0]) } });
  await make("PATCH /api/me/diary/[id]", { params: { id: listen.id }, body: { body: `${SECRET} escucha`, listenContext: "relisten", ...secret } });
  const favorite = await entity("favorite", "POST /api/me/favorites", { body: { target: album(albums[0]), ...secret } });
  await make("POST /api/me/want-to-listen", { body: { target: album(albums[2]) } });
  const target = { target: "release-group", id: albums[0] };
  await make("PUT /api/catalog/[target]/[id]/ratings", { params: target, body: { stars: 4 } });
  const [rating] = await db.execute<{ id: string }>(sql`SELECT id FROM rating WHERE user_id = ${owner.id}::uuid AND release_group_id = ${albums[0]}::uuid`);
  const review = await entity("review", "POST /api/catalog/[target]/[id]/reviews", { params: target, body: { body: "Reseña pública", stars: 4 } });
  const comment = await entity("comment", "POST /api/catalog/[target]/[id]/comments", { params: target, body: { body: "Comentario público" } });
  await make("PUT /api/me/release-groups/[id]/genre-votes/[slug]", { params: { id: albums[0], slug: `smoke-matriz-${suffix}` }, body: { value: 1 } });
  await make("PUT /api/me/discography/[artistId]", { params: { artistId: band!.id }, body: { sections: [], view: "disc" } });
  await make("PUT /api/me/year/[year]/top", { params: { year: String(YEAR) }, body: { releaseGroupIds: [albums[0]] } });
  const [second] = await db.insert(listenEntry).values({ userId: owner.id, releaseGroupId: albums[1], audience: "private", listenContext: "first_listen" }).returning({ id: listenEntry.id });
  await make("POST /api/me/year/[year]/hidden/[id]", { params: { year: String(YEAR), id: albums[1] } });
  const league = await make("POST /api/leagues", {
    body: { title: `Smoke matriz ${suffix}`, entityType: "release-group", cadence: "daily", promotionSpots: 1, divisions: [albums.slice(0, 4)] },
  });
  await sessions.createSession(owner.id);
  const [otherSession] = await db.execute<{ id: string }>(sql`SELECT id FROM session WHERE user_id = ${owner.id}::uuid ORDER BY created_at DESC LIMIT 1`);
  // Una lista pública de otra cuenta, que el dueño guardó: la clave que comparten quienes la guardan.
  const shared = await entity(
    "list",
    "POST /api/me/lists",
    { body: { entityType: "release-group", title: "Smoke matriz pública", theme: "recommendations", audience: "public" } },
    others.collector.token,
  );
  await make("POST /api/me/lists/[listId]/items", { params: { listId: shared.id }, body: { target: album(albums[5]) } }, others.collector.token);
  await make("POST /api/me/saved-lists", { body: { listId: shared.id } });

  const at = (id: string, more: Record<string, string> = {}) => ({ id, ...more });
  const [listId, caminoId, artistId] = [list.id, camino.id, band!.id];
  const image = await sharp({ create: { width: 128, height: 128, channels: 3, background: "#336699" } }).png().toBuffer();
  const imageForm = () => {
    const form = new FormData();
    form.set("file", new File([new Uint8Array(image)], "smoke.png", { type: "image/png" }));
    return form;
  };
  const container = { container: "league", id: league.id as string };
  const share = (kind: string, ref: string) => ({ kind, ref });
  const privateRefs = [
    share("top", top.id),
    share("tier", tier.id),
    share("bracket", bracket.id),
    share("listen", listen.id),
    share("rating", rating!.id),
    share("discography", `${owner.id}.${artistId}`),
    share("year", `${owner.id}.${YEAR}`),
  ];

  // En el orden en que los hace el dueño: lo que borra va al final de cada grupo.
  const cases: Case[] = [
    { key: "GET /api/me/lists/[listId]", params: { listId } },
    { key: "PATCH /api/me/lists/[listId]", params: { listId }, body: { title: `${SECRET} otra` } },
    { key: "PUT /api/me/lists/[listId]/items", params: { listId }, body: { itemIds: [...items].reverse() } },
    { key: "POST /api/me/lists/[listId]/items", params: { listId }, body: { target: album(albums[2]) } },
    { key: "DELETE /api/me/lists/[listId]/items/[itemId]", params: { listId, itemId: items[0]! } },
    { key: "POST /api/me/lists/[listId]/pin", params: { listId } },
    { key: "DELETE /api/me/lists/[listId]/pin", params: { listId } },
    { key: "GET /api/me/cards/candidates", query: { source: "list", entityType: "release-group", list: listId } },
    { key: "POST /api/me/saved-lists", body: { listId }, ownerCode: "VALIDATION_ERROR" },
    { key: "PATCH /api/me/saved-lists/[listId]", params: { listId }, body: { tracking: true }, ownerCode: "VALIDATION_ERROR" },
    { key: "DELETE /api/me/lists/[listId]", params: { listId } },

    { key: "GET /api/me/caminos/[caminoId]", params: { caminoId } },
    { key: "POST /api/me/caminos/[caminoId]/albums", params: { caminoId }, body: { releaseGroupId: albums[1] } },
    { key: "DELETE /api/me/caminos/[caminoId]/albums/[releaseGroupId]", params: { caminoId, releaseGroupId: albums[0] } },
    { key: "POST /api/me/caminos/[caminoId]/archive", params: { caminoId } },
    { key: "DELETE /api/me/caminos/[caminoId]/archive", params: { caminoId } },
    { key: "DELETE /api/me/caminos/[caminoId]", params: { caminoId } },

    // Las lecturas de «compartir» van antes de tocar las Láminas.
    ...privateRefs.map((params): Case => ({ key: "GET /api/me/share/[kind]/[ref]", params })),
    { key: "DELETE /api/me/share/[kind]/[ref]", params: share("rating", rating!.id), still: true },

    { key: "GET /api/me/cards/[id]", params: at(top.id) },
    { key: "GET /api/me/cards/[id]", params: at(tier.id) },
    { key: "GET /api/me/cards/[id]", params: at(bracket.id) },
    { key: "PATCH /api/me/cards/[id]", params: at(top.id), body: { title: `${SECRET} top 2` } },
    { key: "PATCH /api/me/cards/[id]", params: at(tier.id), body: { title: `${SECRET} tier 2` } },
    { key: "PATCH /api/me/cards/[id]", params: at(bracket.id), body: { title: `${SECRET} cuadro 2` } },
    { key: "PUT /api/me/cards/[id]/items", params: at(top.id), body: { itemIds: [...topItems].reverse() } },
    { key: "POST /api/me/cards/[id]/items", params: at(top.id), body: { targetId: albums[4] } },
    { key: "PUT /api/me/cards/[id]/tiers", params: at(tier.id), body: { tiers: tiers(tierItems), tray: [] } },
    { key: "POST /api/me/cards/[id]/items", params: at(tier.id), body: { targetId: albums[4] } },
    { key: "DELETE /api/me/cards/[id]/items/[itemId]", params: at(top.id, { itemId: topItem!.id }) },
    { key: "POST /api/me/cards", body: { kind: "tier", title: "Copia", entityType: "release-group", source: { type: "lamina", id: tier.id } }, ownerCode: "LAMINA_NOT_FOUND" },
    { key: "PUT /api/me/cards/[id]/seeds", params: at(bracket.id), body: { itemIds: [...bracketItems].reverse() } },
    { key: "PUT /api/me/cards/[id]/picks", params: at(bracket.id), body: { picks: [{ round: 1, slot: 0, winner: bracketItems[3] }] } },
    { key: "DELETE /api/me/cards/[id]/picks", params: at(bracket.id) },
    {
      key: "POST /api/tournaments/[id]/play",
      params: at(bracket.tournamentId!),
      body: { title: "Mi cuadro", fromBracketId: bracket.id },
      still: true,
    },
    { key: "PUT /api/me/cards/[id]/participants", params: at(bracket.id), body: { targetIds: [...albums.slice(1, 5)] } },
    { key: "POST /api/me/cards/[id]/custom-items", params: at(custom.id), body: { name: "Otro" } },
    { key: "PATCH /api/me/cards/[id]/custom-items/[customId]", params: at(custom.id, { customId: customItem!.id }), body: { name: "Cambiado" } },
    { key: "PUT /api/me/cards/[id]/custom-items/[customId]/image", params: at(custom.id, { customId: customItem!.id }), form: imageForm },
    { key: "DELETE /api/me/cards/[id]/custom-items/[customId]/image", params: at(custom.id, { customId: customItem!.id }) },
    { key: "POST /api/me/share/[kind]/[ref]", params: share("top", top.id) },
    { key: "POST /api/me/share/[kind]/[ref]", params: share("listen", listen.id) },
    { key: "DELETE /api/me/cards/[id]", params: at(top.id) },

    { key: "PATCH /api/me/collection", body: { ids: [entry.id], audience: "public" } },
    { key: "PATCH /api/me/collection/[entryId]", params: { entryId: entry.id }, body: { note: "Cambiada" } },
    { key: "DELETE /api/me/collection/[entryId]", params: { entryId: entry.id } },
    { key: "PATCH /api/me/collection/wanted/[entryId]", params: { entryId: wanted[0]!.id }, body: { note: "Cambiada" } },
    { key: "DELETE /api/me/collection/wanted/[entryId]", params: { entryId: wanted[0]!.id } },
    { key: "PATCH /api/me/favorites", body: { id: favorite.id, audience: "followers" } },
    { key: "PATCH /api/me/favorites", body: { ids: [favorite.id], audience: "public" } },
    { key: "DELETE /api/me/favorites", body: { target: album(albums[0]) } },
    { key: "DELETE /api/me/want-to-listen", body: { target: album(albums[2]) } },

    { key: "PATCH /api/me/concerts/[id]", params: at(memory.id), body: { note: "Cambiado" } },
    { key: "POST /api/me/concerts/[id]/link", params: at(memory.id), body: { concertId: concerts[0]!.id } },
    { key: "DELETE /api/me/concerts/[id]/link", params: at(memory.id) },
    { key: "POST /api/me/concerts/[id]/dismissals", params: at(memory.id), body: { concertId: concerts[1]!.id } },
    { key: "DELETE /api/me/concerts/[id]", params: at(memory.id) },
    { key: "DELETE /api/concerts/[id]/attendance", params: at(concerts[1]!.id) },

    { key: "PATCH /api/me/diary/[id]", params: at(listen.id), body: { body: "Cambiada" } },
    { key: "PUT /api/me/diary/[id]/highlight", params: at(listen.id) },
    { key: "DELETE /api/me/diary/[id]/highlight", params: at(listen.id) },
    { key: "DELETE /api/me/diary/[id]", params: at(second!.id) },
    { key: "GET /api/me/release-groups/[id]/marks", params: at(albums[0]) },
    { key: "PUT /api/me/rating-highlights/[ratingId]", params: { ratingId: rating!.id } },
    { key: "DELETE /api/me/rating-highlights/[ratingId]", params: { ratingId: rating!.id } },
    { key: "PATCH /api/catalog/comments/[commentId]", params: { commentId: comment.id }, body: { body: "Comentario cambiado" } },
    { key: "DELETE /api/catalog/comments/[commentId]", params: { commentId: comment.id } },
    { key: "PATCH /api/catalog/reviews/[reviewId]", params: { reviewId: review.id }, body: { body: "Reseña cambiada" } },
    { key: "DELETE /api/catalog/reviews/[reviewId]", params: { reviewId: review.id } },
    { key: "PUT /api/catalog/[target]/[id]/ratings", params: target, body: { stars: 2 } },
    { key: "DELETE /api/catalog/[target]/[id]/ratings", params: target },
    { key: "PUT /api/me/release-groups/[id]/genre-votes/[slug]", params: at(albums[0], { slug: `smoke-matriz-${suffix}` }), body: { value: -1 } },
    { key: "DELETE /api/me/release-groups/[id]/genre-votes/[slug]", params: at(albums[0], { slug: `smoke-matriz-${suffix}` }) },

    { key: "GET /api/me/artist-journeys/[artistId]", params: { artistId } },
    { key: "PUT /api/me/artist-journeys/[artistId]/items", params: { artistId }, body: { releaseGroupIds: albums.slice(0, 2) } },
    { key: "POST /api/me/artist-journeys/[artistId]/archive", params: { artistId } },
    { key: "DELETE /api/me/artist-journeys/[artistId]/archive", params: { artistId } },
    { key: "DELETE /api/me/artist-journeys/[artistId]", params: { artistId } },
    { key: "POST /api/me/artist-journeys/[artistId]", params: { artistId } },
    { key: "PUT /api/me/discography/[artistId]", params: { artistId }, body: { sections: ["live"], view: "song" } },
    { key: "DELETE /api/me/saved-lists/[listId]", params: { listId: shared.id } },

    { key: "DELETE /api/me/year/[year]/hidden/[id]", params: { year: String(YEAR), id: albums[1] } },
    { key: "DELETE /api/me/year/[year]/top", params: { year: String(YEAR) } },
    { key: "PUT /api/me/year/[year]/top", params: { year: String(YEAR) }, body: { releaseGroupIds: [albums[0]] } },
    { key: "POST /api/me/year/[year]/hidden/[id]", params: { year: String(YEAR), id: albums[0] } },

    { key: "GET /api/listen-links", query: container },
    { key: "PUT /api/listen-links", body: { ...container, targetId: albums[0], url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } },
    { key: "POST /api/leagues/[id]/seasons", params: at(league.id as string), ownerCode: "SEASON_IN_PROGRESS" },
    { key: "POST /api/me/follow-requests/[userId]/approve", params: { userId: others.requester } },
    { key: "POST /api/me/follow-requests/[userId]/reject", params: { userId: others.requester }, ownerCode: "REQUEST_NOT_FOUND" },
    { key: "DELETE /api/me/followers/[userId]", params: { userId: others.follower } },
    { key: "DELETE /api/me/sessions/[id]", params: at(otherSession!.id) },
  ];
  return { cases, privateRefs, listId, albums, privateIds: [listId, caminoId, top.id, tier.id, custom.id, bracket.id, memory.id, listen.id, entry.id, wanted[0]!.id, favorite.id] };
}

void runSmoke({
  name: "access-matrix",
  cleanup,
  async run({ check }) {
    const { db, appUser, image, sessions } = await load();
    const people = Object.fromEntries(
      ["owner", "intruder", "follower", "requester", "collector"].map((label) => {
        const username = `smoke_matrix_${label}_${suffix}`;
        return [label, { id: randomUUID(), username, email: `${username}@example.test`, token: "" }];
      }),
    ) as Record<"owner" | "intruder" | "follower" | "requester" | "collector", { id: string; username: string; email: string; token: string }>;
    await db.insert(appUser).values(Object.values(people).map(({ token: _token, ...row }) => row));
    for (const person of Object.values(people)) person.token = (await sessions.createSession(person.id)).token;
    const { owner, intruder, follower } = people;
    const { cases, privateRefs, listId, albums, privateIds } = await seed(owner, { requester: people.requester.id, follower: follower.id, collector: people.collector });
    await after.drain();

    // --- 1. Otra persona, y nadie, con el pedido del dueño ---
    let before = await snapshot(owner.id);
    check(before.split("\n").length > 40 && before.includes(SECRET), `la foto del dueño tiene ${before.split("\n").length} filas`);
    const images = await db.$count(image);
    const denied: string[] = [];
    const changed: string[] = [];
    const anonymous: string[] = [];
    for (const item of cases) {
      const label = `${item.key}${item.params?.kind ? ` (${item.params.kind})` : ""}`;
      const nobody = await call(null, item.key, item);
      if (nobody.status !== 401) anonymous.push(`${label}: ${shown(nobody)}`);
      const answer = await call(intruder.token, item.key, item);
      await after.drain();
      const refused = answer.status === 403 || answer.status === 404;
      if (ACCESS_OF.get(item.key) === "owned" ? !refused : answer.status >= 500) denied.push(`${label}: ${shown(answer)}`);
      if (answer.text.includes(SECRET)) denied.push(`${label}: la respuesta trae contenido privado`);
      const now = await snapshot(owner.id);
      if (now !== before) changed.push(label);
      before = now;
    }
    check(denied.length === 0, `${cases.length} pedidos sobre lo de otra persona: ninguno pasa${denied.map((line) => `\n   · ${line}`).join("")}`);
    check(changed.length === 0, `y no cambian ni una fila del dueño${changed.map((line) => `\n   · ${line}`).join("")}`);
    check(anonymous.length === 0, `los mismos pedidos sin sesión reciben 401${anonymous.map((line) => `\n   · ${line}`).join("")}`);
    check((await db.$count(image)) === images, "una imagen subida a la tier list de otra persona no queda guardada");

    // --- 2. Lo privado no aparece en ninguna lectura ajena ---
    const username = owner.username;
    const audienceReads: [string, Call][] = [
      ["GET /api/users/[username]", { params: { username } }],
      ["GET /api/users/[username]/affinity", { params: { username } }],
      ["GET /api/users/[username]/collection", { params: { username } }],
      ["GET /api/users/[username]/concerts", { params: { username } }],
      ["GET /api/users/[username]/connections/[kind]", { params: { username, kind: "followers" } }],
      ["GET /api/users/[username]/diary", { params: { username } }],
      ["GET /api/users/[username]/favorites", { params: { username } }],
      ["GET /api/users/[username]/fingerprint", { params: { username } }],
      ["GET /api/users/[username]/identity-card-preview", { params: { username } }],
      ["GET /api/users/[username]/in-rotation", { params: { username } }],
      ["GET /api/users/[username]/lists", { params: { username } }],
      ["GET /api/users/[username]/mutual-followers", { params: { username } }],
      ["GET /api/users/[username]/rating-highlights", { params: { username } }],
      ["GET /api/activity/recent", {}],
      ["GET /api/caminos/discover", {}],
      ["GET /api/catalog/[target]/[id]/lists", { params: { target: "release-group", id: albums[0] } }],
      ["GET /api/lists/discover", {}],
      ["GET /api/lists/popular", {}],
    ];
    const ownReads = ACCESS_MATRIX.session.filter((key) => key.startsWith("GET ") && !key.includes("["));
    const leaks: string[] = [];
    const broken: string[] = [];
    const reveals = (text: string) => text.includes(SECRET) || privateIds.some((id) => text.includes(id));
    for (const [who, session] of [["sin sesión", null], ["otra persona", intruder.token], ["un seguidor", follower.token]] as const) {
      for (const [key, input] of audienceReads) {
        const answer = await call(session, key, input);
        if (!ok(answer)) broken.push(`${key} (${who}): ${shown(answer)}`);
        if (reveals(answer.text)) leaks.push(`${key} (${who})`);
      }
      const detail = await call(session, "GET /api/users/[username]/lists/[listId]", { params: { username, listId } });
      if (detail.status !== 404) leaks.push(`GET /api/users/[username]/lists/[listId] (${who}): ${shown(detail)}`);
      for (const params of privateRefs) {
        const payload = await call(session, "GET /api/share/payload/[kind]/[ref]", { params });
        if (payload.status !== 404) leaks.push(`GET /api/share/payload/[kind]/[ref] ${params.kind} (${who}): ${shown(payload)}`);
      }
      if (!session) continue;
      for (const key of ownReads) {
        const answer = await call(session, key, {});
        if (answer.status >= 500) broken.push(`${key} (${who}): ${shown(answer)}`);
        if (reveals(answer.text)) leaks.push(`${key} (${who})`);
      }
    }
    check(broken.length === 0, `las lecturas responden${broken.map((line) => `\n   · ${line}`).join("")}`);
    check(leaks.length === 0, `lo privado no aparece en ${audienceReads.length + 2} lecturas por audiencia ni en ${ownReads.length} lecturas propias de otra persona${leaks.map((line) => `\n   · ${line}`).join("")}`);

    // La imagen para compartir de algo privado es la genérica, también pidiendo la versión personal.
    const picture = (session: string | null, params: Record<string, string>, query: Record<string, string> = {}) =>
      call(session, "GET /api/share/image/[kind]/[ref]", { params, query });
    const tier = privateRefs.find(({ kind }) => kind === "tier")!;
    const generic = await picture(null, { kind: "tier", ref: randomUUID() });
    const [asNobody, asIntruder, asOwner] = [await picture(null, tier), await picture(intruder.token, tier, { personal: "1" }), await picture(owner.token, tier, { personal: "1" })];
    check(ok(generic) && asNobody.bytes.equals(generic.bytes) && asIntruder.bytes.equals(generic.bytes), "la imagen de una tier list privada es la genérica para los demás");
    check(ok(asOwner) && !asOwner.bytes.equals(generic.bytes), "y la suya para su dueño");

    // Control: el dueño sí ve lo suyo por esas mismas rutas.
    for (const route of ["lists", "diary", "collection", "concerts"]) {
      const answer = await call(owner.token, `GET /api/users/[username]/${route}`, { params: { username } });
      check(reveals(answer.text), `el dueño ve lo suyo en users/[username]/${route}`);
    }

    // --- 3. Sin sesión y sin permiso, en el resto de las rutas ---
    // Varias validan el pedido antes que la sesión: ahí un 400 también es un rechazo (la guarda de cada handler la exige access-matrix.test.ts).
    const open: string[] = [];
    let unauthorized = 0;
    const guarded = [...ACCESS_MATRIX.session, ...ACCESS_MATRIX.role];
    for (const key of guarded) {
      const answer = await call(null, key, {});
      if (answer.status === 401) unauthorized++;
      if (![400, 401, 404, 415].includes(answer.status)) open.push(`${key}: ${shown(answer)}`);
    }
    check(open.length === 0, `${guarded.length} rutas rechazan a quien no tiene sesión (${unauthorized} con 401)${open.map((line) => `\n   · ${line}`).join("")}`);
    const allowed: string[] = [];
    let forbidden = 0;
    for (const key of ACCESS_MATRIX.role) {
      const answer = await call(intruder.token, key, {});
      if (answer.status === 403) forbidden++;
      if (![400, 403, 404].includes(answer.status)) allowed.push(`${key}: ${shown(answer)}`);
    }
    check(allowed.length === 0, `${ACCESS_MATRIX.role.length} rutas con permiso rechazan a una cuenta normal (${forbidden} con 403)${allowed.map((line) => `\n   · ${line}`).join("")}`);
    await after.drain();
    check((await snapshot(owner.id)) === before, "nada de lo anterior tocó al dueño");

    // --- 4. Control: al hacerlo público, lo que antes daba 404 funciona ---
    const publish = async (key: string, id: string, audience: string) =>
      ok(await call(owner.token, key, { params: key.includes("listId") ? { listId: id } : { id }, body: { audience } }));
    const [listKey, cardKey] = ["PATCH /api/me/lists/[listId]", "PATCH /api/me/cards/[id]"];
    check((await publish(listKey, listId, "public")) && (await publish(cardKey, tier.ref, "public")), "el dueño publica su lista y su tier list");
    const nowOpen = [
      await call(null, "GET /api/users/[username]/lists/[listId]", { params: { username, listId } }),
      await call(null, "GET /api/share/payload/[kind]/[ref]", { params: tier }),
      ...cases.filter(({ key }) => ["POST /api/me/saved-lists", "PATCH /api/me/saved-lists/[listId]", "POST /api/me/cards"].includes(key)),
    ];
    const results: string[] = [];
    for (const item of nowOpen) {
      const answer = "key" in item ? await call(intruder.token, item.key, item) : item;
      if (!ok(answer)) results.push("key" in item ? `${item.key}: ${shown(answer)}` : shown(answer));
    }
    check(results.length === 0, `y entonces los demás la leen, la guardan y la usan${results.map((line) => `\n   · ${line}`).join("")}`);
    check((await publish(listKey, listId, "private")) && (await publish(cardKey, tier.ref, "private")), "vuelven a ser privadas");
    await after.drain();
    before = await snapshot(owner.id);

    // --- 5. Control: al dueño los mismos pedidos le funcionan, y la foto lo nota ---
    const failed: string[] = [];
    for (const item of cases) {
      const answer = await call(owner.token, item.key, item);
      await after.drain();
      const label = `${item.key}${item.params?.kind ? ` (${item.params.kind})` : ""}`;
      if (item.ownerCode ? answer.code !== item.ownerCode : !ok(answer)) failed.push(`${label}: ${shown(answer)}`);
      const now = await snapshot(owner.id);
      const reads = item.key.startsWith("GET ") || item.still || item.ownerCode;
      if (!reads && now === before) failed.push(`${label}: no cambió nada, la foto no la vigila`);
      before = now;
    }
    check(failed.length === 0, `al dueño le funcionan los ${cases.length} pedidos${failed.map((line) => `\n   · ${line}`).join("")}`);
  },
});
