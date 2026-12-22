// Smoke test del cambio add-musician-tournaments contra Postgres REAL: la migración 0120 (instrumento del torneo y sus CHECK), las
// sugerencias por instrumento (formaciones y músicos de apoyo, sin coros ni nombres parecidos), las bandas de cada uno, quién puede
// participar, la siembra por orden elegido sin notas, «Arma la tuya», el resultado de la comunidad sin nota media, la lista con «Músicos»,
// el palmarés y las imágenes.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b8a*`) y usuarios `smoke_music_*`, y los borra al terminar (también si
// falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_music_%';
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id
//     WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b8a%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b8a%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-musician-tournaments.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, artistFollow, artistSupport, membership, membershipPeriod, rating, tournament, tournamentEntry } from "../src/db/schema";
import { DEFAULT_TOURNAMENT_FILTERS } from "../src/lib/tournaments/listing";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000b8a";
const suffix = randomUUID().slice(0, 8);

// authorization → sessions importa next/headers: se stubea como en los demás smoke tests.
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
  const [brackets, tournaments, recompute, listing, musicians, games, shareTournament, shareBracket, profileGames] = await Promise.all([
    import("../src/services/laminas/brackets"),
    import("../src/services/tournaments/tournaments"),
    import("../src/services/tournaments/recompute"),
    import("../src/services/tournaments/listing"),
    import("../src/services/catalog/musicians"),
    import("../src/services/play/my-games"),
    import("../src/services/share/targets/tournament"),
    import("../src/services/share/targets/bracket"),
    import("../src/services/play/profile-games"),
  ]);
  return { brackets, tournaments, recompute, listing, musicians, games, shareTournament, shareBracket, profileGames };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_music_${label}_${suffix}`, email: `smoke_music_${label}_${suffix}@example.test` });

async function fails(fn: () => Promise<unknown>): Promise<boolean> {
  try {
    await fn();
    return false;
  } catch {
    return true;
  }
}

async function cleanup() {
  await db.delete(appUser).where(like(appUser.username, "smoke_music_%"));
  const own = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db
    .delete(tournament)
    .where(inArray(tournament.id, db.select({ id: tournamentEntry.tournamentId }).from(tournamentEntry).where(inArray(tournamentEntry.artistId, own))));
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "musician-tournaments",
  cleanup,
  async run({ check }) {
    const { brackets, tournaments, recompute, listing, musicians, games, shareTournament, shareBracket, profileGames } = await loadServices();
    const [ana, leo, mia] = ["ana", "leo", "mia"].map(newUser) as [ReturnType<typeof newUser>, ReturnType<typeof newUser>, ReturnType<typeof newUser>];
    await db.insert(appUser).values([ana, leo, mia]);
    const names = ["Guitarra", "Doble", "Coros", "Fagot", "Apoyo", "Stub", "Banda A", "Banda B", "Banda C", "Varios"];
    const types = ["person", "person", "person", "person", "person", "unknown", "group", "group", "group", "various"];
    const rows = await db
      .insert(artist)
      .values(names.map((name, index) => ({ mbid: `${MBID_PREFIX}${index.toString(16)}`, type: types[index]!, name: `Smoke ${name} ${suffix}` })))
      .returning({ id: artist.id, name: artist.name });
    const idOf = new Map(names.map((name) => [name, rows.find((row) => row.name === `Smoke ${name} ${suffix}`)!.id]));
    const id = (name: string) => idOf.get(name)!;
    const play = async (person: string, band: string, instruments: string[]) => {
      const [link] = await db.insert(membership).values({ personId: id(person), groupId: id(band) }).returning({ id: membership.id });
      await db.insert(membershipPeriod).values({ membershipId: link!.id, instruments });
    };
    await play("Guitarra", "Banda A", ["electric guitar", "background vocals"]);
    await play("Guitarra", "Banda B", ["guitar"]);
    await play("Guitarra", "Banda C", ["guitar"]);
    await play("Doble", "Banda A", ["drums (drum set)", "guitar"]);
    await play("Coros", "Banda A", ["background vocals"]);
    await play("Fagot", "Banda A", ["bassoon"]);
    await db.insert(artistSupport).values({ musicianId: id("Apoyo"), artistId: id("Banda A"), kind: "instrumental", instruments: ["acoustic guitar"] });
    // Con alguien que las siga quedan antes que las bandas sin cuentas: los propios están dentro del tope de páginas.
    await db.insert(artistFollow).values([ana, leo, mia].map((user) => ({ userId: user.id, artistId: id("Banda B") })));
    await db.insert(artistFollow).values({ userId: ana.id, artistId: id("Banda A") });

    const suggested = async (instrument: "guitar" | "bass" | "drums" | "vocals") => {
      const own: Array<{ id: string; bands: string[] }> = [];
      for (let page = 1; page <= musicians.MUSICIANS_MAX_PAGE; page++) {
        const found = await musicians.suggestMusicians(instrument, page);
        own.push(...found.musicians.filter((musician) => rows.some((row) => row.id === musician.id)));
        if (!found.hasMore) break;
      }
      return own;
    };
    const guitar = await suggested("guitar");
    check(guitar.map((entry) => entry.id).join() === [id("Guitarra"), id("Doble"), id("Apoyo")].join(), "guitarra: integrantes antes que músicos de apoyo, sin repetir a nadie");
    check(guitar[0]?.bands.length === 2 && guitar[0].bands[0] === `Smoke Banda B ${suffix}`, "con hasta dos bandas, primero la que más cuentas siguen");
    check((await suggested("drums")).map((entry) => entry.id).join() === id("Doble"), "batería: solo quien la toca");
    check((await suggested("bass")).length === 0, "`bassoon` no es bajo");
    check((await suggested("vocals")).length === 0, "los coros no son voz");

    // Quién puede participar.
    const four = [id("Stub"), id("Guitarra"), id("Doble"), id("Apoyo")];
    const create = (over: Partial<Parameters<typeof brackets.createBracket>[1]> = {}) =>
      brackets.createBracket(ana.id, { title: `Guitarristas smoke ${suffix}`, entityType: "artist", instrument: "guitar", size: 4, source: { type: "picked", targetIds: four }, ...over });
    check(await fails(() => create({ source: { type: "picked", targetIds: [...four.slice(0, 3), id("Banda A")] } })), "un grupo no entra");
    check(await fails(() => create({ source: { type: "picked", targetIds: [...four.slice(0, 3), id("Varios")] } })), "«varios artistas» no entra");
    check(await fails(() => create({ entityType: "release-group" })), "un cuadro de discos no lleva instrumento");
    check(await fails(() => db.insert(tournament).values({ entityType: "recording", size: 4, instrument: "guitar" })), "la base rechaza el instrumento fuera de artistas");
    check(
      await fails(() => db.execute(sql`INSERT INTO tournament (entity_type, size, instrument) VALUES ('artist', 4, 'harp')`)),
      "la base rechaza un instrumento fuera de la lista",
    );

    // La nota de artista no siembra ni se devuelve: el primero elegido es el favorito.
    await db.insert(rating).values({ userId: ana.id, artistId: id("Apoyo"), stars: "5.0" });
    const original = await create();
    check(original.instrument === "guitar" && original.items.map((item) => item.target.id).join() === four.join(), "la siembra es el orden en que se eligieron");
    check(original.items.every((item) => item.score === null), "la nota de artista no se devuelve");
    check(original.items[0]!.bands.length === 0 && original.items[1]!.bands.length === 2, "cada uno con sus bandas; sin dato, ninguna");

    // «Arma la tuya» y otro instrumento con los mismos músicos.
    await brackets.updateBracket(original.id, ana.id, { audience: "public" });
    const joined = [];
    for (const user of [leo, mia]) joined.push((await tournaments.playTournament(user.id, original.tournamentId, { title: "x" })).bracket);
    check(joined.every((bracket) => bracket.instrument === "guitar" && bracket.items.map((item) => item.target.id).join() === four.join()), "«Arma la tuya» conserva el instrumento y los participantes");
    const drums = await create({ instrument: "drums", title: "Bateristas smoke" });
    check(drums.tournamentId !== original.tournamentId, "los mismos músicos en otro instrumento son otro torneo");

    // Comunidad: todos votan solo la primera semifinal (1 contra 4). La otra (2 contra 3) no tiene votos: decide la siembra, aunque el 3 tenga mejor nota.
    await db.insert(rating).values({ userId: leo.id, artistId: id("Doble"), stars: "5.0" });
    for (const [bracket, user] of [[original, ana], [joined[0]!, leo], [joined[1]!, mia]] as const) {
      await brackets.setBracketPicks(bracket.id, user.id, [{ round: 1, slot: 0, winner: bracket.items[0]!.id }]);
    }
    await recompute.recomputeTournament(original.tournamentId);
    const page = await tournaments.getTournamentPage(original.tournamentId, null);
    const other = page?.community?.rounds[0]?.find((match) => match.slot === 1);
    check(page?.instrument === "guitar" && page.plays === 3 && page.bands[id("Guitarra")]?.length === 2, "la página trae el instrumento y las bandas");
    check(other?.winner.id === id("Guitarra") && other.basis === "seed", "sin votos decide la siembra, no la nota media del artista");

    // Lista, palmarés, perfil, Juegos e imágenes.
    const list = (type: "artist" | "musician") =>
      listing.listTournaments({ filters: { ...DEFAULT_TOURNAMENT_FILTERS, q: suffix, type }, view: "brackets", page: 1, viewerId: null });
    const found = (await list("musician")).items.find((item) => item.id === original.tournamentId);
    check(found?.instrument === "guitar" && !(await list("artist")).items.some((item) => item.id === original.tournamentId), "la lista lo da en «Músicos» y no en «Artistas»");
    const palmares = (await tournaments.getEntityTournaments("artist", id("Stub"), null)).palmares[0];
    check(palmares?.place === "champion" && palmares.instrument === "guitar", "el palmarés dice el instrumento");
    const shown = (await profileGames.listProfileGames(ana.username, null)).find((game) => game.kind === "bracket");
    check(shown?.kind === "bracket" && shown.instrument === "guitar", "el perfil también");
    const mine = (await games.listMyGames(ana.id, { tab: "brackets" })).map((game) => (game.kind === "bracket" ? game.instrument : null));
    check(mine.includes("guitar") && mine.includes("drums"), "y Juegos");
    check((await shareTournament.loadTournamentTarget(original.tournamentId, "es"))?.card.meta?.[0] === "4 guitarristas", "la imagen del torneo dice el instrumento");
    check((await shareBracket.loadBracketTarget(original.id, "en"))?.card.meta?.[0] === "4 guitarists", "la del cuadro también, en inglés");
  },
});
