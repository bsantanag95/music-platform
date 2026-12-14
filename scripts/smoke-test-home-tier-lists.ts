// Smoke test del cambio split-play-hub-phase3 contra Postgres REAL: las tier lists de Inicio (de quienes sigue, respaldo de la comunidad sin
// las propias, visibilidad), el aviso de discografía casi valorada (umbral, caducidad, orden, sin tier list propia, consultas que no crecen
// con los artistas), el torneo en vivo en «Para jugar» y la tier list armada desde un cuadro completo.
// Escribe siete artistas, sus discos y usuarios `smoke_hometier_*` (MBID `5e0ce000-0000-4000-8000-0000000c9b**`), y los borra al terminar
// (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM live_tournament WHERE title LIKE 'Smoke hometier %';
//   DELETE FROM app_user WHERE username LIKE 'smoke_hometier_%';
//   DELETE FROM duel WHERE a_ref IN (SELECT id FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c9b%');
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e JOIN release_group g ON g.id = e.release_group_id
//     WHERE g.mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c9b%');
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c9b%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c9b%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-home-tier-lists.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, credit, duel, liveTournament, rating, releaseGroup, tournament, tournamentEntry, userFollow, userList, userListItem } from "../src/db/schema";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-0000000c9b";
const DAY_MS = 24 * 3600 * 1000;
const TIERS = ["S", "A", "B", "C", "D", "E", "F"];
const suffix = randomUUID().slice(0, 8);
let mbidCount = 0;
const nextMbid = () => `${MBID_PREFIX}${(mbidCount++).toString(16).padStart(2, "0")}`;

async function loadServices() {
  const req = createRequire(import.meta.url);
  const nodeModule = req("node:module") as { _load: (request: string, parent: object | null, isMain: boolean) => unknown };
  const originalLoad = nodeModule._load;
  nodeModule._load = function (request, parent, isMain) {
    if (request === "next/headers") {
      return { cookies: async () => ({ get: () => undefined }), headers: async () => new Headers(), draftMode: async () => ({ isEnabled: false }) };
    }
    return originalLoad.call(this, request, parent, isMain);
  };
  const [home, play, brackets, tiers, live, counter] = await Promise.all([
    import("../src/services/home/tier-lists"),
    import("../src/services/play/play"),
    import("../src/services/laminas/brackets"),
    import("../src/services/laminas/tiers"),
    import("../src/services/live/live"),
    import("../src/db/query-counter"),
  ]);
  return { home, play, brackets, tiers, live, counter };
}

const newUser = (label: string) => ({
  id: randomUUID(),
  username: `smoke_hometier_${label}_${suffix}`,
  email: `smoke_hometier_${label}_${suffix}@example.test`,
  createdAt: new Date(Date.now() - 60 * DAY_MS),
});

async function cleanup() {
  await db.delete(liveTournament).where(like(liveTournament.title, "Smoke hometier %"));
  await db.delete(appUser).where(like(appUser.username, "smoke_hometier_%"));
  const smokeArtists = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  const smokeDiscs = db.select({ id: releaseGroup.id }).from(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(duel).where(inArray(duel.aRef, smokeArtists));
  await db.delete(tournament).where(
    inArray(tournament.id, db.select({ id: tournamentEntry.tournamentId }).from(tournamentEntry).where(inArray(tournamentEntry.releaseGroupId, smokeDiscs))),
  );
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

/** Un artista sincronizado con `total` discos de estudio. */
async function newArtist(label: string, total: number, { synced = true } = {}) {
  const now = synced ? new Date() : null;
  const [row] = await db
    .insert(artist)
    .values({ mbid: nextMbid(), type: "group", name: `Smoke Home ${label} ${suffix}`, discographySyncedAt: now, discographyCompleteAt: now, discographyCheckedAt: now })
    .returning({ id: artist.id });
  const discs = await db
    .insert(releaseGroup)
    .values(
      Array.from({ length: total }, (_, n) => ({
        mbid: nextMbid(),
        title: `Smoke Home ${label} ${n}`,
        category: "studio",
        primaryType: "Album",
        firstReleaseDate: `${1990 + n}-01-01`,
        firstReleaseYear: 1990 + n,
        coverCheckedAt: new Date(),
      })),
    )
    .returning({ id: releaseGroup.id });
  await db.insert(credit).values(discs.map((disc) => ({ artistId: row!.id, releaseGroupId: disc.id, position: 0, role: "primary" })));
  return { id: row!.id, discs: discs.map((disc) => disc.id) };
}

async function rate(userId: string, discs: string[], daysAgo: number) {
  const at = new Date(Date.now() - daysAgo * DAY_MS);
  await db.insert(rating).values(discs.map((id) => ({ userId, releaseGroupId: id, stars: "4.0", createdAt: at, updatedAt: at })));
}

async function publishTier(ownerId: string, title: string, discId: string) {
  const [row] = await db
    .insert(userList)
    .values({ ownerId, entityType: "release-group", title, audience: "public", kind: "tier", tierLabels: TIERS, theme: "personal_ranking" })
    .returning({ id: userList.id });
  await db.insert(userListItem).values({ listId: row!.id, releaseGroupId: discId, position: 1, tier: 0 });
  return row!.id;
}

void runSmoke({
  name: "home-tier-lists",
  cleanup,
  async run({ check }) {
    const { home, play, brackets, tiers, live, counter } = await loadServices();
    const ana = newUser("ana");
    const leo = newUser("leo");
    const mia = newUser("mia");
    await db.insert(appUser).values([ana, leo, mia]);
    const almost = (now?: Date) => home.getAlmostRatedArtist(ana.id, now);

    // --- Aviso de discografía casi valorada ---
    check((await almost()) === null, "sin notas no hay aviso");
    const few = await newArtist("cuatro", 4);
    await rate(ana.id, few.discs, 1);
    check((await almost()) === null, "4 de 4 discos no alcanza el mínimo");
    const partial = await newArtist("parcial", 10);
    await rate(ana.id, partial.discs.slice(0, 7), 1);
    check((await almost()) === null, "7 de 10 queda por debajo del 80 %");
    const unsynced = await newArtist("sinsincronizar", 5, { synced: false });
    await rate(ana.id, unsynced.discs, 1);
    check((await almost()) === null, "sin la discografía sincronizada no se conoce el total");
    await rate(ana.id, partial.discs.slice(7, 8), 5);
    const atThreshold = await almost();
    check(atThreshold?.artistId === partial.id && atThreshold.rated === 8 && atThreshold.total === 10, "8 de 10 avisa con sus cifras");
    const before = (await counter.countQueries(() => almost())).summary.total;

    const recent = await newArtist("reciente", 5);
    await rate(ana.id, recent.discs, 0);
    check((await almost())?.artistId === recent.id, "entre varios gana el de la nota más reciente");
    check((await counter.countQueries(() => almost())).summary.total === before, `las consultas no crecen con los artistas (${before})`);
    check((await almost(new Date(Date.now() + 29.5 * DAY_MS)))?.artistId === recent.id, "con la última nota a 29 días sigue");
    check((await almost(new Date(Date.now() + 31 * DAY_MS))) === null, "pasados 30 días de la última nota, caduca");

    const built = await tiers.createTierList(ana.id, { title: "x", entityType: "release-group", source: { type: "discography", artistId: recent.id } });
    check(built.tiers.flat().length === 5 && built.tray.length === 0, "el botón del aviso arma la tier list con la discografía");
    check((await almost())?.artistId === partial.id, "con tier list propia de ese artista, aunque sea privada, pasa al siguiente");
    check((await home.getAlmostRatedArtist(leo.id)) === null, "las notas de otra persona no cuentan");

    // --- Estante ---
    const own = await publishTier(ana.id, `Propia ${suffix}`, few.discs[0]!);
    const community = await publishTier(mia.id, `De la comunidad ${suffix}`, few.discs[0]!);
    let shelf = await home.getHomeTierLists(ana.id);
    const ids = () => shelf.items.map((item) => item.id);
    check(shelf.from === "community" && ids().includes(community) && !ids().includes(own), "sin seguidos: las de la comunidad, sin las propias");
    check(shelf.items.length <= home.HOME_TIER_LISTS, "el estante tiene tope");
    await db.insert(userFollow).values({ followerId: ana.id, followedId: leo.id, status: "accepted" });
    const followed = await publishTier(leo.id, `De quien sigue ${suffix}`, few.discs[0]!);
    shelf = await home.getHomeTierLists(ana.id);
    check(shelf.from === "following" && ids().length === 1 && ids()[0] === followed, "con seguidos solo las suyas, sin mezclar");
    await db.update(userList).set({ moderationStatus: "hidden" }).where(eq(userList.id, followed));
    shelf = await home.getHomeTierLists(ana.id);
    check(shelf.from === "community" && !ids().includes(followed), "una oculta por moderación no aparece y se vuelve a la comunidad");

    // --- Cuadro completo a tier list: los mismos participantes, en el nivel de su nota ---
    const bracket = await brackets.createBracket(ana.id, {
      title: `Cuadro ${suffix}`,
      entityType: "release-group",
      size: 4,
      source: { type: "picked", targetIds: [...few.discs.slice(0, 3), partial.discs[9]!] },
    });
    const fromBracket = await tiers.createTierList(ana.id, {
      title: bracket.title,
      entityType: "release-group",
      source: { type: "picked", targetIds: bracket.items.map((item) => item.target.id) },
    });
    check(fromBracket.tiers.filter((tier) => tier.length > 0).length === 1 && fromBracket.tiers.flat().length === 3 && fromBracket.tray.length === 1, "los valorados van al nivel de su nota y el que no, a la bandeja");
    check(fromBracket.audience === "private", "nace privada");

    // --- «Para jugar» con el torneo en vivo ---
    const singers = await Promise.all(["a", "b"].map((label) => newArtist(label, 1)));
    const { id: liveId } = await live.createLive(leo.id, {
      title: `Smoke hometier en vivo ${suffix}`,
      entityType: "artist",
      roundLength: "hour",
      startsAt: null,
      entries: [few.id, partial.id, ...singers.map((row) => row.id)],
    });
    // Que sea el que termina antes, aunque la base tenga otros en curso.
    const shown = (await play.getHomePlay(ana.id)).live;
    check(shown?.state === "open", "«Para jugar» trae un torneo en vivo en curso");
    const all = (await live.listLiveTournaments(200)).filter((item) => item.state === "open");
    check(all.some((item) => item.id === liveId) && shown?.id === all[0]?.id, "es el que termina antes");
  },
});
