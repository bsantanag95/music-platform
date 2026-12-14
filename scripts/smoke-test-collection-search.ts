// Smoke test del cambio redesign-collection-vitrina-phase2 contra Postgres REAL: el buscador de la colección y de la búsqueda ignora
// tildes, apóstrofos y signos, admite artista y título juntos, no toma `%` como comodín y los conteos coinciden con la lista.
// Escribe un usuario `smoke_colsearch_*`, dos artistas y tres discos (MBID `5e0ce000-0000-4000-8000-0000000c9c**`), y los borra al
// terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_colsearch_%';
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c9c%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c9c%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-collection-search.ts

import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, collectionEntry, credit, releaseGroup, wantedEntry } from "../src/db/schema";
import { listOwnCollection } from "../src/services/collection/collection";
import { listOwnWanted } from "../src/services/collection/wanted";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-0000000c9c";
const suffix = randomUUID().slice(0, 8);

async function cleanup() {
  await db.delete(appUser).where(like(appUser.username, "smoke_colsearch_%"));
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "collection-search",
  cleanup,
  async run({ check }) {
    const userId = randomUUID();
    await db.insert(appUser).values({
      id: userId,
      username: `smoke_colsearch_${suffix}`,
      email: `smoke_colsearch_${suffix}@example.test`,
    });
    const [pistols, beyonce] = [randomUUID(), randomUUID()];
    await db.insert(artist).values([
      { id: pistols, mbid: `${MBID_PREFIX}01`, type: "group", name: "Smoke N’ Pistols" },
      { id: beyonce, mbid: `${MBID_PREFIX}02`, type: "person", name: "Smokeyoncé" },
    ]);
    const albums = [
      { id: randomUUID(), mbid: `${MBID_PREFIX}11`, title: "Tooth and Nail", artistId: pistols },
      { id: randomUUID(), mbid: `${MBID_PREFIX}12`, title: "Café 50% Azul", artistId: beyonce },
      { id: randomUUID(), mbid: `${MBID_PREFIX}13`, title: "Can’t Stop", artistId: beyonce },
    ] as const;
    await db.insert(releaseGroup).values(albums.map(({ id, mbid, title }) => ({ id, mbid, title, category: "studio", primaryType: "Album" })));
    await db.insert(credit).values(
      albums.map(({ id, artistId }) => ({ releaseGroupId: id, artistId, role: "primary" as const, position: 0 })),
    );
    await db.insert(collectionEntry).values([
      { userId, releaseGroupId: albums[0].id, format: "vinyl" },
      { userId, releaseGroupId: albums[0].id, format: "cd" },
      { userId, releaseGroupId: albums[1].id, format: "cd" },
    ]);
    await db.insert(wantedEntry).values([{ userId, releaseGroupId: albums[2].id, format: null }]);

    const own = async (q: string) => {
      const page = await listOwnCollection(userId, 1, 20, { q });
      const counted = Object.values(page.counts).reduce((sum, n) => sum + n, 0);
      check(counted === page.entries.length, `«${q}»: los conteos por formato suman lo mismo que la lista (${counted})`);
      return page.entries.map((entry) => entry.album.title);
    };
    const wanted = async (q: string) => (await listOwnWanted(userId, 1, 20, { q })).entries.length;

    check((await own("smokeyonce")).join() === "Café 50% Azul", "sin tilde encuentra al artista que la lleva");
    check((await own("CAFE")).length === 1, "sin tilde ni mayúsculas encuentra el título");
    check((await own("smoke n' pistols")).length === 2, "el apóstrofo recto encuentra el tipográfico");
    check((await own("pistols tooth")).length === 2, "artista y título juntos, en cualquier orden");
    check((await own("pistols cafe")).length === 0, "cada palabra debe estar en el mismo álbum o su artista");
    check((await own("%")).join() === "Café 50% Azul", "% se busca como signo, no como comodín");
    check((await own("50%")).length === 1, "un número con signo");
    check((await own("_")).length === 0, "_ no es un comodín");
    check((await own("!!!")).length === 0, "solo signos que nadie usa: ninguna copia");
    check((await wanted("cant stop")) === 1, "lo buscado usa el mismo criterio (apóstrofo)");
    check((await wanted("smokeyoncé stop")) === 1, "lo buscado admite artista y título juntos");
    check((await wanted("tooth")) === 0, "lo buscado no mezcla lo que se tiene");
  },
});
