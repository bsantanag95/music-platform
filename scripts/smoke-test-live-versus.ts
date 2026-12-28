// Smoke test del cambio add-versus-live contra Postgres REAL: la migración 0133 (`live_tournament.format` y `live_side`), qué compite en un «Canción por
// canción» en vivo, el tope compartido con los demás torneos en vivo, el marcador que no sale antes del cierre, el cierre con un cruce empatado, el
// desempate por total de votos, el empate sin votos, y cómo lo ven la lista de Torneos, Mis juegos, la página del cruce, la moderación y la imagen.
// Escribe catálogo sintético (MBID `5e0ce000-0000-4000-8000-0000000e5a*`) y usuarios `smoke_livevs_*`, y los borra al terminar (también si falla). Si se
// interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_livevs_%';
//   DELETE FROM live_tournament WHERE title LIKE 'Duelo en vivo smoke %';
//   DELETE FROM duel WHERE a_recording_id IN (SELECT id FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000e5a%');
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000e5a%';
//   DELETE FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000e5a%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000e5a%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-live-versus.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, credit, duel, duelVote, liveMatch, liveSide, liveTournament, recording, release, releaseGroup, track } from "../src/db/schema";
import { pgConstraintName } from "../src/db/errors";
import { DEFAULT_TOURNAMENT_FILTERS } from "../src/lib/tournaments/listing";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-0000000e5a";
const mbid = (n: number) => `${MBID_PREFIX}${String(n).padStart(2, "0")}`;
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
  const [live, duels, share, listing, games] = await Promise.all([
    import("../src/services/live/live"),
    import("../src/services/duels/duels"),
    import("../src/services/share/targets/live"),
    import("../src/services/tournaments/listing"),
    import("../src/services/play/my-games"),
  ]);
  return { live, duels, share, listing, games };
}

const newUser = (label: string, ageDays = 60) => ({
  id: randomUUID(),
  username: `smoke_livevs_${label}_${suffix}`,
  email: `smoke_livevs_${label}_${suffix}@example.test`,
  createdAt: new Date(Date.now() - ageDays * DAY_MS),
});

async function failure(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? pgConstraintName(error) ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  const ofSmoke = (column: typeof artist.mbid | typeof recording.mbid | typeof releaseGroup.mbid) => sql`${column}::text LIKE ${`${MBID_PREFIX}%`}`;
  await db.delete(appUser).where(like(appUser.username, "smoke_livevs_%"));
  // Los cruces y los lados referencian duelos y catálogo con RESTRICT: el torneo va antes.
  await db.delete(liveTournament).where(like(liveTournament.title, "Duelo en vivo smoke %"));
  await db.delete(duel).where(inArray(duel.aRecordingId, db.select({ id: recording.id }).from(recording).where(ofSmoke(recording.mbid))));
  await db.delete(releaseGroup).where(ofSmoke(releaseGroup.mbid));
  await db.delete(recording).where(ofSmoke(recording.mbid));
  await db.delete(artist).where(ofSmoke(artist.mbid));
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

void runSmoke({
  name: "live-versus",
  cleanup,
  async run({ check }) {
    const { live, duels, share, listing, games } = await loadServices();
    const [owner, young, ...voters] = [newUser("owner"), newUser("young", 5), ...[1, 2, 3, 4].map((n) => newUser(`v${n}`))] as ReturnType<typeof newUser>[];
    await db.insert(appUser).values([owner!, young!, ...voters]);

    // Dos artistas con un disco de cuatro canciones cada uno, y una quinta canción de los dos.
    const byMbid = <T extends { mbid: string | null }>(rows: T[]) => rows.sort((x, y) => x.mbid!.localeCompare(y.mbid!));
    const artists = byMbid(await db.insert(artist).values([1, 2].map((n) => ({ mbid: mbid(n), type: "person", name: `Smoke LV ${n} ${suffix}` }))).returning({ id: artist.id, mbid: artist.mbid }));
    const albums = byMbid(await db.insert(releaseGroup).values([1, 2].map((n) => ({ mbid: mbid(n), title: `Disco LV ${n} ${suffix}`, category: "studio" }))).returning({ id: releaseGroup.id, mbid: releaseGroup.mbid }));
    const songs = byMbid(
      await db
        .insert(recording)
        .values(Array.from({ length: 9 }, (_, index) => ({ mbid: mbid(10 + index), title: `Tema ${index} ${suffix}`, durationSec: 200 })))
        .returning({ id: recording.id, mbid: recording.mbid }),
    ).map((row) => row.id);
    const releases = byMbid(await db.insert(release).values([0, 1].map((n) => ({ mbid: mbid(n + 1), releaseGroupId: albums[n]!.id, isRepresentative: true }))).returning({ id: release.id, mbid: release.mbid }));
    const own = [songs.slice(0, 4), songs.slice(4, 8)];
    const shared = songs[8]!;
    await db.insert(track).values(own.flatMap((ids, n) => [...ids, shared].map((recordingId, index) => ({ releaseId: releases[n]!.id, recordingId, position: index + 1 }))));
    await db.insert(credit).values([
      ...albums.map(({ id }, n) => ({ artistId: artists[n]!.id, releaseGroupId: id, position: 0, role: "primary" })),
      ...own.flatMap((ids, n) => ids.map((recordingId) => ({ artistId: artists[n]!.id, recordingId, position: 0, role: "primary" }))),
    ]);

    const entries = own[0]!.flatMap((id, index) => [id, own[1]![index]!]);
    const input = {
      title: `Duelo en vivo smoke ${suffix}`,
      entityType: "recording" as const,
      roundLength: "day" as const,
      startsAt: null,
      entries,
      versus: { mode: "albumSongs" as const, sides: { a: albums[0]!.id, b: albums[1]!.id } },
    };
    const create = (over: Partial<Parameters<typeof live.createLive>[1]> = {}) => live.createLive(owner!.id, { ...input, ...over });

    // Qué se acepta.
    check((await failure(() => live.createLive(young!.id, input))) === "LIVE_NOT_ELIGIBLE", "una cuenta de 5 días tampoco crea un duelo en vivo");
    check((await failure(() => create({ entries: entries.slice(0, 4) }))) === "VALIDATION_ERROR", "con 2 cruces se rechaza");
    check((await failure(() => create({ entries: entries.slice(0, 7) }))) === "VALIDATION_ERROR", "con un cruce a medias se rechaza");
    check((await failure(() => create({ entries: [entries[1]!, entries[0]!, ...entries.slice(2)] }))) === "VALIDATION_ERROR", "una canción del otro lado se rechaza");
    check((await failure(() => create({ entries: [...entries.slice(0, 7), shared] }))) === "VALIDATION_ERROR", "una canción de los dos discos se rechaza");
    check((await failure(() => create({ versus: { ...input.versus, sides: { a: albums[0]!.id, b: albums[0]!.id } } }))) === "VALIDATION_ERROR", "el mismo disco en los dos lados se rechaza");
    check((await failure(() => create({ entityType: "release-group" }))) === "VALIDATION_ERROR", "un tipo que no es el del modo se rechaza");

    // Abierto: cuatro cruces a la vez, y ningún marcador.
    const { id } = await create();
    check((await failure(() => create({ title: `${input.title} B` }))) === "LIVE_LIMIT_REACHED", "cuenta para el tope de un torneo en vivo");
    check((await failure(() => db.insert(liveSide).values({ tournamentId: id, side: "c" as "a", releaseGroupId: albums[0]!.id }))) !== null, "la base rechaza un tercer lado");
    check((await failure(() => db.update(liveTournament).set({ size: 7 }).where(eq(liveTournament.id, id)))) === "chk_live_tournament_size", "la base rechaza un número impar");
    let page = (await live.getLivePage(id, null))!;
    const refs = page.matches.flatMap((match) => match.sides.map((side) => side.entry.id));
    check(page.format === "versus" && page.matches.length === 4 && page.matches.every((match) => match.state === "open"), "los 4 cruces están abiertos a la vez");
    check(refs.join() === entries.join(), "cada cruce lleva el lado A primero, sea cual sea el orden del par");
    check(page.versus?.sides.a.id === albums[0]!.id && page.versus.sides.mode === "albumSongs" && page.versus.result === null, "la página lleva los dos discos y ningún resultado");
    check(new Date(page.endsAt).getTime() - new Date(page.startsAt).getTime() === DAY_MS, "dura 1 día en total, no por cruce");

    /** Un voto de `voter` por el lado A o B del marcador. */
    const cast = (target: typeof page, slot: number, voter: number, side: "a" | "b") => {
      const match = target.matches[slot]!;
      return duels.castDuelVote(match.duelId, voters[voter]!.id, match.sides[side === "a" ? 0 : 1]!.side);
    };
    // 0: A 3–0 · 1: B 2–1 · 2: empate 1–1 · 3: sin votos → 1 a 1 en cruces y 5 a 3 en votos: gana A.
    for (const [slot, voter, side] of [[0, 0, "a"], [0, 1, "a"], [0, 2, "a"], [1, 0, "a"], [1, 1, "b"], [1, 2, "b"], [2, 0, "a"], [2, 1, "b"]] as const) await cast(page, slot, voter, side);
    page = (await live.getLivePage(id, voters[0]!.id))!;
    check(page.versus!.result === null && page.matches[0]!.sides[0].percent === 100 && page.matches[3]!.sides[0].percent === null, "quien votó un cruce ve su reparto, no el marcador ni los que no votó");
    const context = await live.getDuelLiveContext(page.matches[1]!.duelId);
    check(context?.participants === null && context.versus?.crossing === 2 && context.versus.crossings === 4, "la página del cruce sabe que es el 2 de 4, sin ronda");
    const openImage = await share.loadLiveTarget(id, "es");
    check(openImage?.card.versus !== undefined && openImage?.card.versus.a.score === null && !openImage.video, "la imagen abierta lleva los dos lados sin marcador ni video");
    const filters = { ...DEFAULT_TOURNAMENT_FILTERS, state: "all" as const, q: `Disco LV 2 ${suffix}` };
    let list = await listing.listTournaments({ filters, view: "live", page: 1, viewerId: null });
    check(list.items[0]?.id === id && list.items[0].crossings === 4 && list.items[0].winner === null && list.items[0].a.id === albums[0]!.id, "se busca por el nombre del disco y la fila lleva los dos lados, sin ganador");
    const mine = async () => (await games.listMyGames(owner!.id, { limit: 20, faces: true })).find((game) => game.kind === "live" && game.id === id);
    let game = await mine();
    check(game?.kind === "live" && game.versus?.crossings === 4 && game.versus.score === null && game.champion === null, "Mis juegos: abierto, sin marcador");

    // Cierre, con dos lecturas a la vez.
    await travel(id, 25);
    const [closed, again] = await Promise.all([live.getLivePage(id, voters[0]!.id), live.getLivePage(id, null)]);
    const result = closed!.versus!.result;
    check(result?.score.a === 1 && result.score.b === 1 && result.votes.a === 5 && result.votes.b === 3, "el marcador es 1 a 1, con 5 a 3 en votos");
    check(result?.winner === "a" && result.basis === "votes" && again!.versus!.result?.winner === "a", "con los cruces iguales decide el total de votos");
    check(closed!.current === null && closed!.matches.map((match) => match.decidedBy).join() === "votes,votes,tie,tie", "los cruces empatados se cierran sin dueño");
    const frozen = await db.select({ round: liveMatch.round, winner: liveMatch.winnerSide }).from(liveMatch).where(eq(liveMatch.tournamentId, id));
    check(frozen.length === 4 && frozen.every((row) => row.round === 1) && frozen.filter((row) => row.winner === null).length === 2, "no se crea ninguna ronda más");
    check((await failure(() => cast(closed!, 3, 3, "a"))) === "DUEL_CLOSED", "cerrado, ya no se vota");
    list = await listing.listTournaments({ filters, view: "live", page: 1, viewerId: null });
    check(list.items[0]?.winner?.id === albums[0]!.id, "la fila dice qué disco ganó");
    game = await mine();
    check(game?.kind === "live" && game.champion?.id === albums[0]!.id && game.versus?.score?.a === 1 && game.versus.winnerSide === "a", "Mis juegos: el marcador y el disco que ganó");
    const image = await share.loadLiveTarget(id, "es");
    check(image?.card.versus?.a.score === 1 && image.card.versus.winner === "a", "la imagen cerrada lleva el marcador");

    // Entre artistas, sin votos: termina en empate. Ya se puede crear otro.
    const { id: second } = await create({ title: `${input.title} C`, entries: entries.slice(0, 6), roundLength: "hour", versus: { mode: "artistSongs", sides: { a: artists[0]!.id, b: artists[1]!.id } } });
    check((await live.getLivePage(second, null))!.versus!.sides.mode === "artistSongs", "terminado el primero se crea otro, entre artistas");
    await travel(second, 2);
    const draw = (await live.getLivePage(second, null))!.versus!.result;
    check(draw?.winner === null && draw.score.a === 0 && draw.score.b === 0, "sin un solo voto termina en empate");
    check((await db.$count(duelVote, inArray(duelVote.userId, voters.map((voter) => voter.id)))) === 8, "el cierre no toca los votos");
  },
});
