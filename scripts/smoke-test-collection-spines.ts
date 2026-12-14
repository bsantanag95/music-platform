// Smoke test del cambio redesign-collection-vitrina-phase3 contra Postgres REAL: el color del lomo sale solo de la carátula
// vigente, se borra con el retiro y no pisa una carátula que cambió, y el orden de Lomos (formato, artista, año, título) es
// estable entre páginas. Escribe un usuario `smoke_spines_*`, dos artistas y cinco discos (MBID
// `5e0ce000-0000-4000-8000-0000000c9d**`), y los borra al terminar (también si falla). No sale a internet: simula la descarga de
// la carátula. Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_spines_%';
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c9d%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c9d%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-collection-spines.ts

import { randomUUID } from "node:crypto";
import { eq, like, sql } from "drizzle-orm";
import sharp from "sharp";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, collectionEntry, credit, releaseGroup } from "../src/db/schema";
import { refreshCoverColor } from "../src/services/catalog/cover-color";
import { takedownCover } from "../src/services/catalog/cover-mirror";
import { listOwnCollection } from "../src/services/collection/collection";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-0000000c9d";
const suffix = randomUUID().slice(0, 8);
const coverUrl = (mbid: string) => `https://coverartarchive.org/release-group/${mbid}/front-250`;

async function cleanup() {
  await db.delete(appUser).where(like(appUser.username, "smoke_spines_%"));
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "collection-spines",
  cleanup,
  async run({ check }) {
    const red = await sharp({ create: { width: 16, height: 16, channels: 3, background: "#b02020" } }).png().toBuffer();
    globalThis.fetch = async () => new Response(new Uint8Array(red), { status: 200 });

    const userId = randomUUID();
    await db.insert(appUser).values({ id: userId, username: `smoke_spines_${suffix}`, email: `smoke_spines_${suffix}@example.test` });
    const [alfa, beta] = [randomUUID(), randomUUID()];
    await db.insert(artist).values([
      { id: alfa, mbid: `${MBID_PREFIX}01`, type: "group", name: "smoke alfa" },
      { id: beta, mbid: `${MBID_PREFIX}02`, type: "group", name: "Smoke Beta" },
    ]);
    const albums = [
      { n: "11", title: "Segundo", artistId: alfa, year: 1985 },
      { n: "12", title: "Primero", artistId: alfa, year: 1984 },
      { n: "13", title: "Sin fecha", artistId: alfa, year: null },
      { n: "14", title: "Zeta", artistId: beta, year: 1970 },
      { n: "15", title: "Antes", artistId: beta, year: 1970 },
    ].map((album) => ({ ...album, id: randomUUID(), mbid: `${MBID_PREFIX}${album.n}` }));
    await db.insert(releaseGroup).values(
      albums.map(({ id, mbid, title, year }) => ({
        id,
        mbid,
        title,
        category: "studio",
        primaryType: "Album",
        firstReleaseYear: year,
        coverThumbUrl: coverUrl(mbid),
      })),
    );
    await db.insert(credit).values(
      albums.map(({ id, artistId }) => ({ releaseGroupId: id, artistId, role: "primary" as const, position: 0 })),
    );
    await db.insert(collectionEntry).values([
      ...albums.map(({ id }) => ({ userId, releaseGroupId: id, format: "cd" })),
      { userId, releaseGroupId: albums[3]!.id, format: "vinyl" },
    ]);

    const spines = { group: "format", sort: "artist" } as const;
    const full = await listOwnCollection(userId, 1, 50, spines);
    check(
      full.entries.map((entry) => `${entry.format}:${entry.album.title}`).join() ===
        "vinyl:Zeta,cd:Primero,cd:Segundo,cd:Sin fecha,cd:Antes,cd:Zeta",
      "formato, artista, año y título; sin año al final de su artista",
    );
    const paged: string[] = [];
    for (let page = 1; page <= 3; page += 1) paged.push(...(await listOwnCollection(userId, page, 2, spines)).entries.map((e) => e.id));
    check(paged.join() === full.entries.map((entry) => entry.id).join(), "de a páginas, el mismo orden sin repetidos");

    const first = albums[0]!;
    const colorOf = async () => (await listOwnCollection(userId, 1, 50)).entries.find((e) => e.album.id === first.id)!.album.coverColor;
    check((await colorOf()) === null, "sin calcular, sin color");
    check((await refreshCoverColor(first.id, coverUrl(first.mbid))) === "saved", "calcula y guarda");
    check(/^#[ab]/.test((await colorOf()) ?? ""), "el color de una carátula roja es rojo");

    await refreshCoverColor(first.id, "https://coverartarchive.org/release-group/otra/front-250");
    const [kept] = await db.select({ source: releaseGroup.coverColorSource }).from(releaseGroup).where(eq(releaseGroup.id, first.id));
    check(kept?.source === coverUrl(first.mbid), "un cálculo de una carátula que ya no es la vigente no se guarda");

    await db.update(releaseGroup).set({ coverThumbUrl: "https://coverartarchive.org/release-group/nueva/front-250" }).where(eq(releaseGroup.id, first.id));
    check((await colorOf()) === null, "al cambiar la carátula, el color anterior deja de valer");

    await takedownCover({ id: first.id, coverStorageKey: null });
    const [gone] = await db
      .select({ color: releaseGroup.coverColor, source: releaseGroup.coverColorSource })
      .from(releaseGroup)
      .where(eq(releaseGroup.id, first.id));
    check(gone?.color === null && gone.source === null, "el retiro borra el color");
  },
});
