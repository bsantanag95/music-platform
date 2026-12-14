// Smoke test del cambio split-play-hub-phase2 contra Postgres REAL: Mis juegos reúne lo creado de cada tipo (cuadro, tier list, Top, liga,
// torneo en vivo, duelo) con su estado a medias y terminado, sin lo votado ni lo ajeno, con pestañas, páginas, lo pendiente más reciente, lo
// oculto por moderación y un número de consultas que no crece con las tarjetas.
// Escribe ocho artistas y dos álbumes sintéticos (MBID `5e0ce000-0000-4000-8000-00000000c9a*`) y usuarios `smoke_mygames_*`, y los borra al
// terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM league WHERE title LIKE 'Smoke mygames %';
//   DELETE FROM live_tournament WHERE title LIKE 'Smoke mygames %';
//   DELETE FROM app_user WHERE username LIKE 'smoke_mygames_%';
//   DELETE FROM duel WHERE a_ref IN (SELECT id FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000c9a%');
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id
//     WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000c9a%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000c9a%';
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000c9a%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-my-games.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import {
  appUser,
  artist,
  duel,
  league,
  leagueSeason,
  liveTournament,
  releaseGroup,
  tournament,
  tournamentEntry,
  userList,
  userListItem,
} from "../src/db/schema";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000c9a";
const DAY_MS = 24 * 3600 * 1000;
const suffix = randomUUID().slice(0, 8);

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
  const [games, brackets, laminas, duels, leagues, live, counter] = await Promise.all([
    import("../src/services/play/my-games"),
    import("../src/services/laminas/brackets"),
    import("../src/services/laminas/laminas"),
    import("../src/services/duels/duels"),
    import("../src/services/leagues/leagues"),
    import("../src/services/live/live"),
    import("../src/db/query-counter"),
  ]);
  return { games, brackets, laminas, duels, leagues, live, counter };
}

const newUser = (label: string) => ({
  id: randomUUID(),
  username: `smoke_mygames_${label}_${suffix}`,
  email: `smoke_mygames_${label}_${suffix}@example.test`,
  createdAt: new Date(Date.now() - 60 * DAY_MS),
});

async function cleanup() {
  // Ligas y torneos en vivo sobreviven a su dueño: se van antes que las cuentas, por su título.
  await db.delete(league).where(like(league.title, "Smoke mygames %"));
  await db.delete(liveTournament).where(like(liveTournament.title, "Smoke mygames %"));
  await db.delete(appUser).where(like(appUser.username, "smoke_mygames_%"));
  const smokeArtists = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(duel).where(inArray(duel.aRef, smokeArtists));
  await db.delete(tournament).where(
    inArray(tournament.id, db.select({ id: tournamentEntry.tournamentId }).from(tournamentEntry).where(inArray(tournamentEntry.artistId, smokeArtists))),
  );
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "my-games",
  cleanup,
  async run({ check }) {
    const { games, brackets, laminas, duels, leagues, live, counter } = await loadServices();
    const ana = newUser("ana");
    const leo = newUser("leo");
    await db.insert(appUser).values([ana, leo]);
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Games ${n} ${suffix}` })))
      .returning({ id: artist.id, mbid: artist.mbid, name: artist.name });
    artists.sort((x, y) => x.mbid!.localeCompare(y.mbid!));
    const ids = artists.map((row) => row.id);
    const albums = await db
      .insert(releaseGroup)
      .values(["a", "b"].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, title: `Smoke Games álbum ${n} ${suffix}`, category: "studio" })))
      .returning({ id: releaseGroup.id });

    check((await games.listMyGames(ana.id)).length === 0 && (await games.getPendingGame(ana.id)) === null, "una cuenta sin nada no tiene juegos ni pendientes");

    const find = async (id: string) => (await games.listMyGames(ana.id)).find((game) => game.id === id);

    // Cuadro de 4: a medias y completo.
    const bracket = await brackets.createBracket(ana.id, { title: `Cuadro ${suffix}`, entityType: "artist", size: 4, source: { type: "picked", targetIds: ids.slice(0, 4) } });
    let own = await find(bracket.id);
    check(own?.kind === "bracket" && own.size === 4 && own.remaining === 3 && own.champion === null && own.audience === "private", "un cuadro recién armado tiene 3 cruces por elegir");
    let pending = await games.getPendingGame(ana.id);
    check(
      pending?.kind === "bracket" && pending.remaining === 3 && pending.next?.participants === 4 && [pending.next.a, pending.next.b].every((name) => name.startsWith("Smoke Games")),
      "lo pendiente dice cuántos cruces faltan, la ronda y quiénes siguen",
    );
    const items = await db.select({ id: userListItem.id }).from(userListItem).where(eq(userListItem.listId, bracket.id)).orderBy(userListItem.position);
    // Siembra 1-4 y 2-3: gana la 1 y la 2, y después la 1.
    await brackets.setBracketPicks(bracket.id, ana.id, [
      { round: 1, slot: 0, winner: items[0]!.id },
      { round: 1, slot: 1, winner: items[1]!.id },
    ]);
    own = await find(bracket.id);
    check(own?.kind === "bracket" && own.remaining === 1, "tras las semifinales falta 1 cruce");
    await brackets.setBracketPicks(bracket.id, ana.id, [{ round: 2, slot: 0, winner: items[0]!.id }]);
    own = await find(bracket.id);
    check(own?.kind === "bracket" && own.remaining === 0 && own.champion?.name.startsWith("Smoke Games") === true, "el cuadro completo lleva a su campeón");
    check((await games.getPendingGame(ana.id)) === null, "un cuadro completo no es pendiente");

    // Grupos: la fase de grupos cuenta y la final es la de la eliminación.
    const groups = await brackets.createBracket(ana.id, {
      title: `Grupos ${suffix}`,
      entityType: "artist",
      size: 8,
      layout: "groups",
      source: { type: "picked", targetIds: ids },
    });
    pending = await games.getPendingGame(ana.id);
    check(pending?.kind === "bracket" && pending.id === groups.id && pending.remaining === 15 && pending.next?.participants === "groups", "un cuadro de grupos cuenta sus 12 cruces de grupo y 3 de eliminación");

    // Tier list con bandeja y Top incompleto.
    const [tier] = await db
      .insert(userList)
      .values({ ownerId: ana.id, entityType: "release-group", title: `Tier ${suffix}`, audience: "public", kind: "tier", tierLabels: ["S", "A", "B", "C", "D", "E", "F"], theme: "personal_ranking" })
      .returning({ id: userList.id });
    await db.insert(userListItem).values([
      { listId: tier!.id, releaseGroupId: albums[0]!.id, position: 1, tier: 0 },
      { listId: tier!.id, releaseGroupId: albums[1]!.id, position: 2, tier: null },
    ]);
    own = await find(tier!.id);
    check(own?.kind === "tier" && own.placed === 1 && own.tray === 1 && own.audience === "public", "la tier list dice lo ubicado y lo que queda en la bandeja");
    pending = await games.getPendingGame(ana.id);
    check(pending?.kind === "tier" && pending.id === tier!.id && pending.tray === 1, "lo pendiente es lo último que se tocó");
    const top = await laminas.createLamina(ana.id, { title: `Top ${suffix}`, format: "top5", entityType: "release-group", targetIds: [albums[0]!.id] });
    own = await find(top.id);
    check(own?.kind === "top" && own.filled === 1 && own.capacity === 5, "el Top dice cuántos puestos tiene llenos");
    check((await games.getPendingGame(ana.id))?.id === tier!.id, "un Top incompleto no es pendiente");
    check((await games.listMyGames(ana.id))[0]?.id === top.id, "lo último que se tocó va primero");

    // Una lista común no es un juego.
    await db.insert(userList).values({ ownerId: ana.id, entityType: "artist", title: `Lista ${suffix}`, theme: "recommendations" });
    check((await games.listMyGames(ana.id)).every((game) => game.kind === "duel" || !("title" in game) || game.title !== `Lista ${suffix}`), "una lista común no aparece");

    // Liga, en vivo y duelos: lo creado sí, lo votado o ajeno no.
    const { id: leagueId } = await leagues.createLeague(ana.id, { title: `Smoke mygames liga ${suffix}`, entityType: "artist", cadence: "daily", promotionSpots: 1, divisions: [ids.slice(0, 4), ids.slice(4, 8)] });
    own = await find(leagueId);
    check(own?.kind === "league" && own.season === 1 && !own.finished && own.matchday?.number === 1 && own.matchday.total === 3, "la liga dice su temporada y su jornada");
    const { id: liveId } = await live.createLive(ana.id, { title: `Smoke mygames en vivo ${suffix}`, entityType: "artist", roundLength: "hour", startsAt: null, entries: ids });
    own = await find(liveId);
    check(own?.kind === "live" && own.calendar.state === "open" && own.calendar.participants === 8 && own.champion === null, "el torneo en vivo dice su ronda");
    const mine = await duels.createDuel(ana.id, { entityType: "artist", first: ids[0]!, second: ids[1]! });
    const foreign = await duels.createDuel(leo.id, { entityType: "artist", first: ids[2]!, second: ids[3]! });
    await duels.castDuelVote(foreign.id, ana.id, "a");
    await duels.castDuelVote(mine.id, leo.id, "b");
    own = await find(mine.id);
    check(own?.kind === "duel" && own.votes === 1, "el duelo propio lleva sus votos");
    check((await find(foreign.id)) === undefined, "un duelo votado pero ajeno no aparece");

    // Pestañas, totales y páginas.
    const counts = await games.countMyGames(ana.id);
    check(counts.brackets === 2 && counts.rankings === 2 && counts.leagues === 1 && counts.live === 1 && counts.duels === 1, "los totales por pestaña no cuentan los duelos de la liga ni del torneo");
    const rankings = await games.listMyGames(ana.id, { tab: "rankings" });
    check(rankings.length === 2 && rankings.every((game) => game.kind === "tier" || game.kind === "top"), "la pestaña solo trae lo suyo");
    const all = await games.listMyGames(ana.id);
    const paged = [...(await games.listMyGames(ana.id, { limit: 3 })), ...(await games.listMyGames(ana.id, { limit: 4, offset: 3 }))];
    check(all.length === 7 && all.every((game, index) => game.id === paged[index]?.id), "las páginas siguen el mismo orden sin repetir");

    // Terminados y ocultos.
    await db.update(leagueSeason).set({ startsAt: new Date(Date.now() - 9 * DAY_MS), endsAt: new Date(Date.now() - DAY_MS) }).where(eq(leagueSeason.leagueId, leagueId));
    await db.update(league).set({ moderationStatus: "hidden" }).where(eq(league.id, leagueId));
    own = await find(leagueId);
    check(own?.kind === "league" && own.finished && own.matchday === null && own.hidden, "una liga terminada y oculta lo dice");
    await db.update(liveTournament).set({ startsAt: new Date(Date.now() - 9 * DAY_MS), endsAt: new Date(Date.now() - DAY_MS) }).where(eq(liveTournament.id, liveId));
    own = await find(liveId);
    check(own?.kind === "live" && own.calendar.state === "finished" && own.champion === null, "un torneo vencido sin leer se da por terminado, sin campeón");
    await db.update(userList).set({ moderationStatus: "hidden" }).where(eq(userList.id, tier!.id));
    own = await find(tier!.id);
    check(own?.kind === "tier" && own.hidden, "una tier list oculta sigue en Mis juegos");

    // Sin N+1: ocho cuadros más no suman consultas.
    const before = (await counter.countQueries(() => games.listMyGames(ana.id))).summary.total;
    for (let n = 0; n < 8; n += 1) {
      await brackets.createBracket(ana.id, { title: `Extra ${n} ${suffix}`, entityType: "artist", size: 4, source: { type: "picked", targetIds: ids.slice(0, 4) } });
    }
    const after = (await counter.countQueries(() => games.listMyGames(ana.id))).summary.total;
    check(after === before, `listar no crece con las tarjetas (${before} → ${after} consultas)`);
  },
});
