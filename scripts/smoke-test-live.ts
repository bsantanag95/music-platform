// Smoke test del cambio add-tournaments-phase6 contra Postgres REAL: la migración 0117 (torneos en vivo, `duel.kind = 'live'`, su
// ventana y su trigger), quién puede crear uno (T8), votar solo con la ronda abierta, el cierre perezoso de rondas con sus cuatro
// criterios, varias rondas vencidas en una lectura, dos lecturas a la vez, la señal de voto inflado, la moderación, la imagen y el video.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-0000000017a*`) y usuarios `smoke_live_*`, y los borra al terminar
// (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM moderation_action WHERE actor_id IN (SELECT id FROM app_user WHERE username LIKE 'smoke_live_%');
//   DELETE FROM app_user WHERE username LIKE 'smoke_live_%';
//   DELETE FROM live_tournament WHERE title LIKE 'En vivo smoke %';
//   DELETE FROM duel WHERE a_artist_id IN (SELECT id FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000017a%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000017a%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-live.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { and, asc, eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, duel, duelVote, liveMatch, liveTournament, moderationAction, rating, userRole } from "../src/db/schema";
import { pgConstraintName } from "../src/db/errors";
import { DEFAULT_TOURNAMENT_FILTERS } from "../src/lib/tournaments/listing";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-0000000017a";
const suffix = randomUUID().slice(0, 8);
const DAY_MS = 24 * 60 * 60_000;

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
  const [live, duels, moderation, share, listing] = await Promise.all([
    import("../src/services/live/live"),
    import("../src/services/duels/duels"),
    import("../src/services/moderation"),
    import("../src/services/share/targets/live"),
    import("../src/services/tournaments/listing"),
  ]);
  return { live, duels, moderation, share, listing };
}

const newUser = (label: string, ageDays = 60) => ({
  id: randomUUID(),
  username: `smoke_live_${label}_${suffix}`,
  email: `smoke_live_${label}_${suffix}@example.test`,
  createdAt: new Date(Date.now() - ageDays * DAY_MS),
});

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  const smokeUsers = db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_live_%"));
  const smokeArtists = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  // La auditoría de moderación impide borrar a quien moderó: va primero.
  await db.delete(moderationAction).where(inArray(moderationAction.actorId, smokeUsers));
  await db.delete(appUser).where(like(appUser.username, "smoke_live_%"));
  await db.delete(liveTournament).where(like(liveTournament.title, "En vivo smoke %"));
  await db.delete(duel).where(inArray(duel.aArtistId, smokeArtists));
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

/** Mueve el calendario de un torneo hacia atrás, como si hubieran pasado `hours` horas. */
async function travel(tournamentId: string, hours: number) {
  await db.execute(sql`
    UPDATE live_tournament SET starts_at = starts_at - make_interval(hours => ${hours}), ends_at = ends_at - make_interval(hours => ${hours})
    WHERE id = ${tournamentId}`);
  await db.execute(sql`
    UPDATE duel d SET opens_at = d.opens_at - make_interval(hours => ${hours}), closes_at = d.closes_at - make_interval(hours => ${hours})
    FROM live_match m WHERE m.duel_id = d.id AND m.tournament_id = ${tournamentId}`);
}

const matchesOf = (tournamentId: string) =>
  db
    .select({
      round: liveMatch.round,
      slot: liveMatch.slot,
      duelId: liveMatch.duelId,
      aRef: duel.aRef,
      bRef: duel.bRef,
      votesA: liveMatch.votesA,
      votesB: liveMatch.votesB,
      winnerSide: liveMatch.winnerSide,
      decidedBy: liveMatch.decidedBy,
    })
    .from(liveMatch)
    .innerJoin(duel, eq(duel.id, liveMatch.duelId))
    .where(eq(liveMatch.tournamentId, tournamentId))
    .orderBy(asc(liveMatch.round), asc(liveMatch.slot));

void runSmoke({
  name: "live",
  cleanup,
  async run({ check }) {
    const { live, duels, moderation, share, listing } = await loadServices();
    const owner = newUser("owner");
    const young = newUser("young", 5);
    const editor = newUser("editor", 1);
    const mod = newUser("mod");
    const other = newUser("other");
    const voters = Array.from({ length: 6 }, (_, index) => newUser(`v${index}`));
    const fresh = Array.from({ length: 8 }, (_, index) => newUser(`f${index}`, 1));
    await db.insert(appUser).values([owner, young, editor, mod, other, ...voters, ...fresh]);
    await db.insert(userRole).values([
      { userId: mod.id, role: "moderator" },
      { userId: editor.id, role: "editorial_curator" },
    ]);
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Live ${n} ${suffix}` })))
      .returning({ id: artist.id, mbid: artist.mbid });
    const ids = artists.sort((x, y) => x.mbid!.localeCompare(y.mbid!)).map((row) => row.id);
    const input = { title: `En vivo smoke ${suffix}`, entityType: "artist" as const, roundLength: "hour" as const, startsAt: null, entries: ids };

    // Quién crea (T8).
    check((await errorCode(() => live.createLive(young.id, input))) === "LIVE_NOT_ELIGIBLE", "una cuenta de 5 días no crea torneos en vivo");
    check((await errorCode(() => live.createLive(owner.id, { ...input, entries: ids.slice(0, 5) }))) === "VALIDATION_ERROR", "5 participantes se rechazan");
    check(
      (await errorCode(() => live.createLive(owner.id, { ...input, startsAt: new Date(Date.now() + 20 * DAY_MS).toISOString() }))) === "VALIDATION_ERROR",
      "un inicio a 20 días se rechaza",
    );
    const { id } = await live.createLive(owner.id, input);
    check((await errorCode(() => live.createLive(owner.id, input))) === "LIVE_LIMIT_REACHED", "un segundo torneo en curso es LIVE_LIMIT_REACHED");
    const scheduled = { ...input, title: `En vivo smoke ${suffix} E`, entries: ids.slice(0, 4), startsAt: new Date(Date.now() + DAY_MS).toISOString() };
    const { id: editorialId } = await live.createLive(editor.id, scheduled);
    const second = await errorCode(() => live.createLive(editor.id, { ...scheduled, title: `En vivo smoke ${suffix} F` }));
    check(second === null, "el equipo editorial no tiene mínimo de antigüedad ni tope");

    // Ronda 1: 8 participantes, 4 cruces con la siembra del cuadro.
    const round1 = await matchesOf(id);
    const pairOf = (match: { aRef: string | null; bRef: string | null }) => [ids.indexOf(match.aRef!) + 1, ids.indexOf(match.bRef!) + 1].sort((x, y) => x - y).join("-");
    check(round1.length === 4 && round1.map(pairOf).join(",") === "1-8,4-5,2-7,3-6", "la ronda 1 sigue la siembra del cuadro");
    const upcoming = (await matchesOf(editorialId))[0]!;
    check((await errorCode(() => duels.castDuelVote(upcoming.duelId, other.id, "a"))) === "DUEL_CLOSED", "un torneo programado todavía no se vota");
    let triggerName: string | undefined;
    try {
      await db.insert(duelVote).values({ duelId: upcoming.duelId, userId: other.id, side: "a" });
    } catch (error) {
      triggerName = pgConstraintName(error);
    }
    check(triggerName === "chk_duel_vote_window", "el trigger de la base rechaza un voto fuera de la ronda");

    // Cruce 0 (1–8): gana la siembra 8 por votos, con 8 de 10 votos de cuentas nuevas. Cruce 1 (4–5): empate, decide el directo por la 5.
    // Cruce 2 (2–7): sin votos, decide la nota media por la 7. Cruce 3 (3–6): sin votos ni datos, decide la siembra por la 3.
    const sideOf = (match: { aRef: string | null }, seed: number) => (match.aRef === ids[seed - 1] ? ("a" as const) : ("b" as const));
    const [m0, m1] = round1 as [(typeof round1)[0], (typeof round1)[0]];
    const voted = await duels.castDuelVote(m0.duelId, voters[0]!.id, sideOf(m0, 8));
    check(voted.window?.state === "open" && voted.kind === "live", "se vota un cruce de la ronda abierta");
    await db.insert(duelVote).values([
      { duelId: m0.duelId, userId: voters[1]!.id, side: sideOf(m0, 8) },
      ...fresh.map((user) => ({ duelId: m0.duelId, userId: user.id, side: sideOf(m0, 8) })),
      { duelId: m0.duelId, userId: voters[2]!.id, side: sideOf(m0, 1) },
      { duelId: m1.duelId, userId: voters[0]!.id, side: "a" as const },
      { duelId: m1.duelId, userId: voters[1]!.id, side: "b" as const },
    ]);
    const direct = await duels.createDuel(other.id, { entityType: "artist", first: ids[3]!, second: ids[4]! });
    const [directRow] = await db.select({ aRef: duel.aRef }).from(duel).where(eq(duel.id, direct.id));
    await duels.castDuelVote(direct.id, voters[3]!.id, sideOf(directRow!, 5));
    await db.insert(rating).values([
      { userId: voters[0]!.id, artistId: ids[1]!, stars: "2" },
      { userId: voters[0]!.id, artistId: ids[6]!, stars: "4.5" },
    ]);

    // Reparto y señal de voto inflado.
    const open = (await live.getLivePage(id, null))!;
    check(open.current?.round === 1 && open.matches.every((match) => match.sides.every((side) => side.percent === null)), "abierto, sin votar no se ve ningún reparto");
    const asVoter = (await live.getLivePage(id, voters[0]!.id))!;
    check(asVoter.matches[0]!.sides[1]!.percent === 91 && asVoter.matches[2]!.sides[0]!.percent === null, "quien votó ve el reparto solo de ese cruce");
    check(!open.matches.some((match) => match.sides.some((side) => side.suspicious)), "la señal de voto inflado no se ve sin permiso");
    const asModerator = (await live.getLivePage(id, mod.id, { moderator: true }))!;
    check(
      asModerator.matches[0]!.sides[1]!.suspicious && asModerator.matches.flatMap((match) => match.sides).filter((side) => side.suspicious).length === 1,
      "quien modera ve la señal en el lado con mayoría de cuentas nuevas",
    );

    // Cierre de la ronda 1, con dos lecturas a la vez.
    await travel(id, 1);
    const [closedPage] = await Promise.all([live.getLivePage(id, null), live.getLivePage(id, null), duels.getDuel(m0.duelId)]);
    const after = await matchesOf(id);
    const winnerSeed = (match: (typeof after)[0]) => ids.indexOf((match.winnerSide === "a" ? match.aRef : match.bRef)!) + 1;
    const closed = after.filter((match) => match.round === 1);
    check(after.length === 6, "dos lecturas a la vez crean la ronda 2 una sola vez");
    check(
      closed.map((match) => `${winnerSeed(match)}:${match.decidedBy}`).join(",") === "8:votes,5:head_to_head,7:rating,3:seed",
      "cada cruce avanza por su criterio: votos, directo, nota media y siembra",
    );
    check(after.filter((match) => match.round === 2).map(pairOf).join(",") === "5-8,3-7", "la ronda 2 enfrenta a los ganadores en orden");
    check(closedPage?.current?.round === 2 && closedPage.current.state === "open", "la ronda 2 queda abierta");
    const semi = closedPage!.matches.find((match) => match.round === 2 && match.slot === 0)!;
    check(semi.sides[0].seed === 8 && semi.sides[1].seed === 5, "arriba va quien ganó el cruce de arriba");
    check((await errorCode(() => duels.castDuelVote(m0.duelId, other.id, "a"))) === "DUEL_CLOSED", "un cruce cerrado no admite votos");
    const closedDuel = await duels.getDuel(m0.duelId, null);
    check(closedDuel?.results !== null && closedDuel?.totalVotes === 11, "cerrado, el reparto se ve sin votar");
    const context = await live.getDuelLiveContext(m1.duelId);
    check(context?.participants === 8 && context.decidedBy === "head_to_head", "el duelo sabe su ronda y con qué se decidió");
    await db.delete(appUser).where(eq(appUser.id, fresh[0]!.id));
    check((await duels.getDuel(m0.duelId, null))?.totalVotes === 11, "borrar una cuenta no cambia un cruce cerrado");

    // Estante, y semifinal y final vencidas en una sola lectura.
    const shelf = await live.listLiveTournaments(200);
    const shelfItem = shelf.find((item) => item.id === id);
    check(shelfItem?.participants === 4 && shelf.find((item) => item.id === editorialId)?.participants === null, "el estante dice la ronda de cada torneo");
    check((await share.loadLiveTarget(id, "es"))?.video === undefined, "sin campeón no hay video");
    await travel(id, 5);
    const finished = (await live.getLivePage(id, null))!;
    check(finished.status === "finished" && finished.matches.length === 7 && finished.champion?.id === ids[2], "dos rondas vencidas se cierran en orden, hasta el campeón");
    check(!(await live.listLiveTournaments(200)).some((item) => item.id === id), "terminado, sale del estante");
    const { items: ended } = await listing.listTournaments({ filters: { ...DEFAULT_TOURNAMENT_FILTERS, state: "finished", q: suffix }, view: "live", page: 1, viewerId: null });
    check(ended.find((item) => item.id === id)?.winner?.id === ids[2], "terminado, sigue en la lista de Torneos con su campeón");
    check((await live.getLiveEligibility(owner.id)).reason === null, "terminado, la cuenta puede crear otro");
    check(!(await duels.listPopularDuels(200)).some((item) => finished.matches.some((match) => match.duelId === item.id)), "los listados de duelos no muestran cruces en vivo");

    // Imagen, video y moderación.
    const target = await share.loadLiveTarget(id, "es");
    check(target?.card.bracket?.champion === finished.champion?.name && target?.video?.scenes.length === 3, "terminado, la imagen y el video llevan el campeón y las 3 rondas");
    await moderation.hideLive(mod.id, id, "Prueba de moderación");
    check((await live.getLivePage(id, null)) === null && (await share.loadLiveTarget(id, "es")) === null, "oculto, no tiene página ni imagen");
    check((await live.getDuelLiveContext(m0.duelId))?.title === null, "el duelo de un torneo oculto muestra la miga sin título");
    await moderation.restoreLive(mod.id, id, "Restaurado");
    const [restored] = await db.select({ status: liveTournament.moderationStatus }).from(liveTournament).where(and(eq(liveTournament.id, id)));
    check(restored?.status === "visible", "restaurar lo vuelve a mostrar");
  },
});
