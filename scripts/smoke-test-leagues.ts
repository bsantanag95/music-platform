// Smoke test del cambio add-tournaments-phase5 contra Postgres REAL: la migración 0116 (ligas, `duel.kind` y su ventana, el trigger
// del voto, el índice parcial del par), crear una liga, votar solo con la jornada abierta, el cierre perezoso con la regla de puntos
// T7, la tabla, el límite de 3 ligas en curso, la temporada siguiente con ascenso y descenso, la moderación y la imagen.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-0000000016a*`) y usuarios `smoke_leagues_*`, y los borra al terminar
// (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM moderation_action WHERE actor_id IN (SELECT id FROM app_user WHERE username LIKE 'smoke_leagues_%');
//   DELETE FROM app_user WHERE username LIKE 'smoke_leagues_%';
//   DELETE FROM league WHERE title LIKE 'Liga smoke %';
//   DELETE FROM duel WHERE a_artist_id IN (SELECT id FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000016a%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000016a%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-leagues.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { and, asc, eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, duel, duelVote, league, leagueDivision, leagueEntry, leagueMatch, leagueSeason, moderationAction, userRole } from "../src/db/schema";
import { pgConstraintName } from "../src/db/errors";
import { DEFAULT_TOURNAMENT_FILTERS } from "../src/lib/tournaments/listing";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-0000000016a";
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
  const [leagues, duels, moderation, share, listing] = await Promise.all([
    import("../src/services/leagues/leagues"),
    import("../src/services/duels/duels"),
    import("../src/services/moderation"),
    import("../src/services/share/targets/league"),
    import("../src/services/tournaments/listing"),
  ]);
  return { leagues, duels, moderation, share, listing };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_leagues_${label}_${suffix}`, email: `smoke_leagues_${label}_${suffix}@example.test` });

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

const smokeArtists = () => db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);

async function cleanup() {
  const smokeUsers = db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_leagues_%"));
  // La auditoría de moderación impide borrar a quien moderó: va primero.
  await db.delete(moderationAction).where(inArray(moderationAction.actorId, smokeUsers));
  await db.delete(appUser).where(like(appUser.username, "smoke_leagues_%"));
  // Las ligas en cascada (temporadas, divisiones, participantes, partidos); después los duelos y al final los artistas.
  await db.delete(league).where(like(league.title, "Liga smoke %"));
  await db.delete(duel).where(inArray(duel.aArtistId, smokeArtists()));
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

/** Mueve una temporada y las ventanas de sus partidos hacia atrás, como si hubieran pasado `days` días. */
async function travel(seasonId: string, days: number) {
  await db.execute(sql`
    UPDATE duel d SET opens_at = d.opens_at - make_interval(days => ${days}), closes_at = d.closes_at - make_interval(days => ${days})
    FROM league_match m JOIN league_division dv ON dv.id = m.division_id
    WHERE m.duel_id = d.id AND dv.season_id = ${seasonId}
  `);
  await db.execute(sql`
    UPDATE league_season SET starts_at = starts_at - make_interval(days => ${days}), ends_at = ends_at - make_interval(days => ${days}) WHERE id = ${seasonId}
  `);
}

void runSmoke({
  name: "leagues",
  cleanup,
  async run({ check }) {
    const { leagues, duels, moderation, share, listing } = await loadServices();
    const owner = newUser("owner");
    const other = newUser("other");
    const mod = newUser("mod");
    const voters = Array.from({ length: 23 }, (_, index) => newUser(`v${index}`));
    await db.insert(appUser).values([owner, other, mod, ...voters]);
    await db.insert(userRole).values({ userId: mod.id, role: "moderator" });
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke League ${n} ${suffix}` })))
      .returning({ id: artist.id });
    const ids = artists.map((row) => row.id);
    const first = ids.slice(0, 4);
    const second = ids.slice(4, 8);
    const input = { title: `Liga smoke ${suffix}`, entityType: "artist" as const, cadence: "daily" as const, promotionSpots: 1, divisions: [first, second] };

    // Alta.
    check(
      (await errorCode(() => leagues.createLeague(owner.id, { ...input, divisions: [first.slice(0, 3)] }))) === "VALIDATION_ERROR",
      "una división de 3 se rechaza",
    );
    const { id: leagueId } = await leagues.createLeague(owner.id, input);
    const [season] = await db.select().from(leagueSeason).where(eq(leagueSeason.leagueId, leagueId));
    const matches = await db
      .select({ duelId: leagueMatch.duelId, matchday: leagueMatch.matchday, level: leagueDivision.level, aRef: duel.aRef, bRef: duel.bRef, kind: duel.kind })
      .from(leagueMatch)
      .innerJoin(leagueDivision, eq(leagueDivision.id, leagueMatch.divisionId))
      .innerJoin(duel, eq(duel.id, leagueMatch.duelId))
      .where(eq(leagueDivision.seasonId, season!.id))
      .orderBy(asc(leagueDivision.level), asc(leagueMatch.matchday), asc(duel.id));
    const entries = await db.select().from(leagueEntry).where(eq(leagueEntry.seasonId, season!.id));
    check(
      season?.number === 1 && season.status === "active" && entries.length === 8 && matches.length === 12 && matches.every((m) => m.kind === "league"),
      "temporada 1 en curso con 8 participantes y 12 partidos de liga",
    );
    check(new Set(matches.map((m) => m.matchday)).size === 3, "dos divisiones de 4 juegan 3 jornadas");

    // El par de un partido de liga también puede tener su duelo directo, y los listados solo muestran directos.
    const pair = matches[0]!;
    const direct = await duels.createDuel(other.id, { entityType: "artist", first: pair.aRef!, second: pair.bRef! });
    check(direct.created && direct.id !== pair.duelId, "el par de un partido de liga admite su duelo directo");
    const popular = await duels.listPopularDuels(200);
    check(!popular.some((item) => matches.some((m) => m.duelId === item.id)), "los listados de duelos no muestran partidos de liga");

    // Ventana de voto.
    const day1 = matches.filter((m) => m.level === 1 && m.matchday === 1);
    const day2 = matches.find((m) => m.level === 1 && m.matchday === 2)!;
    const voted = await duels.castDuelVote(day1[0]!.duelId, other.id, "a");
    check(voted.window?.state === "open" && voted.results !== null, "se vota un partido de la jornada abierta");
    check((await errorCode(() => duels.castDuelVote(day2.duelId, other.id, "a"))) === "DUEL_CLOSED", "votar una jornada que no abrió es DUEL_CLOSED");
    let triggerName: string | undefined;
    try {
      await db.insert(duelVote).values({ duelId: day2.duelId, userId: other.id, side: "a" });
    } catch (error) {
      triggerName = pgConstraintName(error);
    }
    check(triggerName === "chk_duel_vote_window", "el trigger de la base rechaza un voto fuera de la ventana");

    // Jornada 1 de Primera: 12–11 (2 y 1), 0–0 (1 y 1). El primer partido ya tiene el voto de `other` por `a`.
    await db.insert(duelVote).values([
      ...voters.slice(0, 11).map((v) => ({ duelId: day1[0]!.duelId, userId: v.id, side: "a" as const })),
      ...voters.slice(11, 22).map((v) => ({ duelId: day1[0]!.duelId, userId: v.id, side: "b" as const })),
    ]);

    // Fin de la temporada: todas las ventanas al pasado y la página cierra lo vencido.
    const listed = async (state: "open" | "finished") =>
      (await listing.listTournaments({ filters: { ...DEFAULT_TOURNAMENT_FILTERS, state, q: suffix }, view: "leagues", page: 1, viewerId: null })).items.find((item) => item.id === leagueId);
    await travel(season!.id, 5);
    // Antes de abrir su página: la lista cierra lo vencido para poder decir quién ganó.
    const unseen = await listed("finished");
    const page = await leagues.getLeaguePage(leagueId, null);
    const closedFirst = await db.select().from(leagueMatch).where(eq(leagueMatch.duelId, day1[0]!.duelId));
    const closedSecond = await db.select().from(leagueMatch).where(eq(leagueMatch.duelId, day1[1]!.duelId));
    check(
      closedFirst[0]?.votesA === 12 && closedFirst[0].votesB === 11 && closedFirst[0].pointsA === 2 && closedFirst[0].pointsB === 1,
      "12–11 congela 2 y 1 puntos",
    );
    check(closedSecond[0]?.pointsA === 1 && closedSecond[0].pointsB === 1, "sin votos, 1 punto para cada uno");
    check(page?.season.status === "finished" && page.currentMatchday === null, "la temporada termina al cerrar todos sus partidos");
    const table = page!.divisions[0]!.table;
    check(unseen?.winner?.id === table[0]!.entry.id, "terminada, la lista de Torneos dice quién ganó aunque nadie la haya abierto");
    check(table[0]!.points >= table[1]!.points && table.reduce((sum, row) => sum + row.points, 0) === 3 + 5 * 2, "la tabla suma los puntos de sus 6 partidos");
    check(
      table[0]!.zone === null && table[3]!.zone === "relegation" && page!.divisions[1]!.table[0]!.zone === "promotion",
      "zonas: baja el último de Primera, sube el primero de Segunda",
    );
    check((await errorCode(() => duels.castDuelVote(day1[0]!.duelId, voters[22]!.id, "b"))) === "DUEL_CLOSED", "un partido cerrado no admite votos");
    const closedView = await duels.getDuel(day1[0]!.duelId, null);
    check(closedView?.window?.state === "closed" && closedView.results?.a.votes === 12, "cerrado, el reparto se ve sin votar");

    // Límite de 3 ligas en curso (la primera ya terminó).
    await leagues.createLeague(owner.id, { ...input, title: `Liga smoke ${suffix} B`, divisions: [first] });
    await leagues.createLeague(owner.id, { ...input, title: `Liga smoke ${suffix} C`, divisions: [second] });
    const fourth = await leagues.createLeague(owner.id, { ...input, title: `Liga smoke ${suffix} D`, divisions: [first] }).then(
      () => null,
      (error: { code?: string }) => error.code,
    );
    check(fourth === null, "con la primera terminada, la cuenta puede tener otras 3 en curso");
    check(
      (await errorCode(() => leagues.createLeague(owner.id, { ...input, title: `Liga smoke ${suffix} E`, divisions: [second] }))) === "LEAGUE_LIMIT_REACHED",
      "una cuarta liga en curso es LEAGUE_LIMIT_REACHED",
    );
    // Libera una plaza para empezar la temporada 2 de la primera.
    const [extra] = await db.select({ id: league.id }).from(league).where(eq(league.title, `Liga smoke ${suffix} D`));
    await db.delete(leagueSeason).where(eq(leagueSeason.leagueId, extra!.id));

    // Temporada siguiente.
    check((await errorCode(() => leagues.startNextSeason(other.id, leagueId))) === "PERMISSION_DENIED", "solo el dueño empieza temporadas");
    const relegated = table[3]!.entry.id;
    const promoted = page!.divisions[1]!.table[0]!.entry.id;
    const next = await leagues.startNextSeason(owner.id, leagueId);
    const nextPage = await leagues.getLeaguePage(leagueId, null);
    const levelOf = (id: string) => nextPage?.divisions.find((d) => d.table.some((row) => row.entry.id === id))?.level;
    check(next.number === 2 && nextPage?.season.number === 2 && nextPage.currentMatchday?.number === 1, "empieza la temporada 2 con la jornada 1 abierta");
    check(levelOf(promoted) === 1 && levelOf(relegated) === 2, "el primero de Segunda sube y el último de Primera baja");
    check(
      (await errorCode(() => leagues.startNextSeason(owner.id, leagueId))) === "SEASON_IN_PROGRESS",
      "no se empieza otra temporada con la actual en curso",
    );
    check((await leagues.getLeaguePage(leagueId, null, 1))?.season.status === "finished", "la temporada 1 se sigue viendo");

    // Estante, imagen y moderación.
    const current = await listed("open");
    check(current?.round === 1 && current.closesAt !== null && (await listed("finished")) === undefined, "la liga en curso está en la lista de Torneos con su jornada y su cierre");
    const target = await share.loadLeagueTarget(leagueId, "es");
    check(target?.card.league?.rows.length === 4 && target.canonicalPath === `/es/leagues/${leagueId}`, "la imagen lleva la tabla de Primera");
    await moderation.hideLeague(mod.id, leagueId, "Prueba de moderación");
    check((await leagues.getLeaguePage(leagueId, null)) === null, "una liga oculta no tiene página");
    const context = await leagues.getDuelLeagueContext(day1[0]!.duelId);
    check(context?.title === null, "el duelo de una liga oculta muestra la miga sin título");
    await moderation.restoreLeague(mod.id, leagueId, "Restaurada");
    const [restored] = await db.select({ status: league.moderationStatus }).from(league).where(and(eq(league.id, leagueId)));
    check(restored?.status === "visible", "restaurar la vuelve a mostrar");
  },
});
