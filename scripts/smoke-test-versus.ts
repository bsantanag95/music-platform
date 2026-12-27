// Smoke test de los cambios add-versus-albums y add-versus-artists contra Postgres REAL: las migraciones 0131 y 0132 (`v3`…`v20`, `tournament_side`, `tie_side`), las canciones de
// un disco para el alta, crear un duelo «Canción por canción», lo que el formato rechaza, jugarlo, saltar un cruce, el empate y su respuesta,
// editar los cruces, «Arma la tuya», lo jugado sin cuenta, el resultado de la comunidad, las exclusiones, la actividad, Mis juegos, las fichas,
// la lista y la imagen; y dos artistas por canciones y por discos. Escribe discos y artistas sintéticos (MBID `5e0ce000-0000-4000-8000-0000000c99**`) y usuarios `smoke_versus_*`, y los borra al
// terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_versus_%';
//   DELETE FROM tournament WHERE id IN (SELECT s.tournament_id FROM tournament_side s JOIN release_group g ON g.id = s.release_group_id
//     WHERE g.mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c99%');
//   DELETE FROM tournament WHERE id IN (SELECT s.tournament_id FROM tournament_side s JOIN artist a ON a.id = s.artist_id
//     WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c99%');
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c99%';
//   DELETE FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c99%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c99%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-versus.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, inArray, like, or, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, credit, rating, recording, release, releaseGroup, tournament, tournamentEntry, tournamentSide, track, userList } from "../src/db/schema";
import { DEFAULT_TOURNAMENT_FILTERS } from "../src/lib/tournaments/listing";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-0000000c99";
const mbid = (n: number) => `${MBID_PREFIX}${String(n).padStart(2, "0")}`;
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
  const [brackets, tournaments, recompute, share, tournamentShare, activity, games, listing, entrants, crowned] = await Promise.all([
    import("../src/services/laminas/brackets"),
    import("../src/services/tournaments/tournaments"),
    import("../src/services/tournaments/recompute"),
    import("../src/services/share/targets/bracket"),
    import("../src/services/share/targets/tournament"),
    import("../src/services/activity/community-activity"),
    import("../src/services/play/my-games"),
    import("../src/services/tournaments/listing"),
    import("../src/services/games/entrants"),
    import("../src/services/tournaments/crowned"),
  ]);
  return { brackets, tournaments, recompute, share, tournamentShare, activity, games, listing, entrants, crowned };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_versus_${label}_${suffix}`, email: `smoke_versus_${label}_${suffix}@example.test` });

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  // Usuarios primero: la cascada borra sus partidas. El torneo referencia el catálogo con RESTRICT: va antes que discos y canciones.
  await db.delete(appUser).where(like(appUser.username, "smoke_versus_%"));
  const smokeAlbums = db.select({ id: releaseGroup.id }).from(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  const smokeArtists = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db
    .delete(tournament)
    .where(
      inArray(
        tournament.id,
        db
          .select({ id: tournamentSide.tournamentId })
          .from(tournamentSide)
          .where(or(inArray(tournamentSide.releaseGroupId, smokeAlbums), inArray(tournamentSide.artistId, smokeArtists))),
      ),
    );
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(recording).where(sql`${recording.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "versus",
  cleanup,
  async run({ check }) {
    const { brackets, tournaments, recompute, share, tournamentShare, activity, games, listing, entrants, crowned } = await loadServices();
    const users = ["ana", "leo", "mia"].map(newUser);
    const [ana, leo, mia] = users as [ReturnType<typeof newUser>, ReturnType<typeof newUser>, ReturnType<typeof newUser>];
    await db.insert(appUser).values(users);

    // Dos discos con cinco canciones; la quinta de cada uno es la misma (`shared`), y la edición de lujo no cuenta.
    const [band] = await db.insert(artist).values({ mbid: mbid(99), type: "person", name: `Smoke Versus ${suffix}` }).returning({ id: artist.id });
    const [albumA, albumB] = await db
      .insert(releaseGroup)
      .values(["A", "B"].map((name, index) => ({ mbid: mbid(index + 1), title: `Disco ${name} ${suffix}`, category: "studio" })))
      .returning({ id: releaseGroup.id });
    const songs = await db
      .insert(recording)
      .values(
        ["A1", "A2", "A3", "A4", "B1", "B2", "B3", "B4", "Las dos", "Extra"].map((name, index) => ({ mbid: mbid(index + 10), title: `${name} ${suffix}`, durationSec: 200 + index })),
      )
      .returning({ id: recording.id });
    const song = songs.map((row) => row.id);
    await db.insert(credit).values([
      ...[albumA!.id, albumB!.id].map((id) => ({ artistId: band!.id, releaseGroupId: id, position: 0, role: "primary" })),
      ...song.map((id) => ({ artistId: band!.id, recordingId: id, position: 0, role: "primary" })),
    ]);
    const [releaseA, releaseB, deluxe] = await db
      .insert(release)
      .values([
        { mbid: mbid(3), releaseGroupId: albumA!.id, isRepresentative: true },
        { mbid: mbid(4), releaseGroupId: albumB!.id, isRepresentative: true },
        { mbid: mbid(5), releaseGroupId: albumA!.id, isRepresentative: false },
      ])
      .returning({ id: release.id });
    const tracks = (releaseId: string, ids: string[]) => ids.map((recordingId, index) => ({ releaseId, recordingId, position: index + 1 }));
    await db.insert(track).values([
      ...tracks(releaseA!.id, [song[0]!, song[1]!, song[2]!, song[3]!, song[8]!]),
      ...tracks(releaseB!.id, [song[4]!, song[5]!, song[6]!, song[7]!, song[8]!]),
      ...tracks(deluxe!.id, [song[9]!]),
    ]);
    await db.insert(rating).values({ userId: leo.id, recordingId: song[1]!, stars: "4.0" });

    // El alta: las canciones de la edición representativa, en orden, con duración y nota de la casa.
    const pool = await entrants.resolveEntrants(ana.id, { entityType: "recording", albumId: albumA!.id });
    check(pool.map((entry) => entry.id).join() === [song[0], song[1], song[2], song[3], song[8]].join(), "las canciones salen de la edición representativa, en su orden");
    check(pool[0]?.durationSec === 200 && pool[1]?.house === 4 && pool[1].score === null && pool[0].house === null, "con su duración y la nota de la casa, sin la nota de otra persona como propia");

    const sides = { a: albumA!.id, b: albumB!.id };
    const four = [song[0]!, song[4]!, song[1]!, song[5]!, song[2]!, song[6]!, song[3]!, song[7]!];
    const create = (targetIds: string[], over: Partial<{ sides: typeof sides }> = {}) => brackets.createVersus(ana.id, { title: "Versus smoke", mode: "albumSongs", sides, targetIds, ...over });
    check((await errorCode(() => create(four.slice(0, 4)))) === "VALIDATION_ERROR", "con 2 cruces se rechaza");
    check((await errorCode(() => create(four.slice(0, 7)))) === "VALIDATION_ERROR", "con un cruce a medias se rechaza");
    check((await errorCode(() => create([...four.slice(0, 6), song[0]!, song[7]!]))) === "VALIDATION_ERROR", "una canción no se repite");
    check((await errorCode(() => create([...four.slice(0, 6), song[7]!, song[3]!]))) === "VALIDATION_ERROR", "una canción del otro lado se rechaza");
    check((await errorCode(() => create([...four.slice(0, 6), song[8]!, song[7]!]))) === "VALIDATION_ERROR", "una canción de los dos discos se rechaza");
    check((await errorCode(() => create([...four.slice(0, 6), song[9]!, song[7]!]))) === "VALIDATION_ERROR", "una canción que solo está en otra edición se rechaza");
    check((await errorCode(() => create(four, { sides: { a: albumA!.id, b: albumA!.id } }))) === "VALIDATION_ERROR", "el mismo disco en los dos lados se rechaza");
    check((await db.$count(userList, eq(userList.ownerId, ana.id))) === 0, "los rechazos no dejan nada guardado");

    const original = await create(four.slice(0, 6));
    const [row] = await db.select({ format: tournament.format, size: tournament.size }).from(tournament).where(eq(tournament.id, original.tournamentId));
    check(row?.format === "versus" && row.size === 6 && original.layout === "versus" && original.versus?.a.id === albumA!.id && original.versus.b.id === albumB!.id, "nace con 3 cruces y sus dos discos");
    check(original.audience === "private" && original.editsParticipants, "nace privado y se puede editar antes de jugar");

    // Editar: cuatro cruces, con las canciones de cada lado cambiadas de rival.
    const edited = await brackets.setBracketParticipants(original.id, ana.id, four);
    check(edited.size === 8 && edited.items.map((item) => item.target.id).join() === four.join(), "editar cambia los cruces y cuántos hay");
    check((await errorCode(() => brackets.setBracketParticipants(original.id, ana.id, [...four.slice(0, 6), song[7]!, song[3]!]))) === "VALIDATION_ERROR", "al editar también se comprueba el lado");
    const item = edited.items.map((entry) => entry.id);
    check((await errorCode(() => brackets.setBracketSeeds(original.id, ana.id, [...item].reverse()))) === "VALIDATION_ERROR", "los cruces no se reordenan como siembra");

    /** Un voto por cruce: `a`, `b` o `-` (saltado). */
    const votes = (line: string, items: string[]) =>
      [...line].map((choice, slot) => ({ round: 1, slot, winner: items[slot * 2 + (choice === "b" || choice === "-" ? 1 : 0)]!, automatic: choice === "-" }));
    const mine = async () => (await games.listMyGames(ana.id, { limit: 60, faces: true })).find((game) => game.kind === "bracket" && game.id === original.id);
    const inActivity = async () =>
      (await activity.listCommunityActivity(null, null, 50, { kind: "list" })).entries.find((entry) => entry.kind === "list" && entry.list.id === original.id);

    // Jugar: 1 a 1 con dos saltos, empate sin responder.
    await brackets.updateBracket(original.id, ana.id, { audience: "public" });
    check((await errorCode(() => brackets.setBracketPicks(original.id, ana.id, [], "a"))) === "VALIDATION_ERROR", "sin empate no se responde el desempate");
    let played = await brackets.setBracketPicks(original.id, ana.id, votes("ab--", item));
    check(played.picks.filter((pick) => pick.automatic).every((pick) => pick.winner === item[pick.slot * 2]), "un cruce saltado se guarda siempre igual");
    let game = await mine();
    check(game?.kind === "bracket" && game.remaining === 1 && game.champion === null && game.versus?.tied === true, "Mis juegos: empatada, falta responder");
    check((await games.getPendingGame(ana.id))?.id === original.id && (await inActivity()) === undefined, "empatada sin responder no está terminada ni se anuncia");
    played = await brackets.setBracketPicks(original.id, ana.id, [], "b");
    game = await mine();
    check(played.versus?.tieSide === "b" && game?.kind === "bracket" && game.remaining === 0 && game.champion?.id === albumB!.id, "al responder termina con el disco elegido");
    check(game?.kind === "bracket" && game.versus?.score.a === 1 && game.versus.score.b === 1 && game.faces?.map((face) => face.id).join() === [albumA!.id, albumB!.id].join(), "el marcador sigue 1 a 1 y se ven los dos discos");
    const announced = await inActivity();
    check(announced?.kind === "list" && announced.list.laminaKind === "versus" && announced.list.champion === `Disco B ${suffix}`, "actividad: se anuncia con el disco que ganó");
    check((await games.getPendingGame(ana.id)) === null, "terminada, ya no queda pendiente");

    // Romper el empate borra la respuesta; cambiar un cruce no toca los demás.
    played = await brackets.setBracketPicks(original.id, ana.id, votes("a", item));
    check(played.versus?.tieSide === "b" && played.picks.length === 4, "elegir lo mismo no cambia nada");
    played = await brackets.setBracketPicks(original.id, ana.id, [{ round: 1, slot: 2, winner: item[4]! }]);
    check(played.versus?.tieSide === null && played.picks.length === 4, "votar un cruce saltado rompe el empate y borra la respuesta");
    const afterBreak = await inActivity();
    check(afterBreak?.kind === "list" && afterBreak.list.champion === `Disco A ${suffix}`, "actividad: ahora ganó el otro disco");
    check((await errorCode(() => brackets.setBracketParticipants(original.id, ana.id, four.slice(0, 6)))) !== null, "con votos ya no se editan los cruces");

    // Otras dos personas; una trae lo que jugó sin cuenta, con empate y su respuesta.
    const leoGame = await tournaments.playTournament(leo.id, original.tournamentId, { title: "Versus smoke", fromBracketId: original.id });
    check(leoGame.bracket.layout === "versus" && leoGame.bracket.items.map((entry) => entry.target.id).join() === four.join() && leoGame.bracket.versus?.a.id === albumA!.id, "Arma la tuya con los mismos discos y cruces");
    await brackets.setBracketPicks(leoGame.bracket.id, leo.id, votes("bbba", leoGame.bracket.items.map((entry) => entry.id)));
    const stale = await tournaments.playTournament(mia.id, original.tournamentId, { title: "Versus smoke", picks: votes("aaab", four), tieSide: "a" });
    check(!stale.picksDropped && stale.bracket.picks.length === 4 && stale.bracket.versus?.tieSide === null, "una respuesta de empate que ya no corresponde no pierde la partida");
    await db.delete(userList).where(eq(userList.id, stale.bracket.id));
    const miaGame = await tournaments.playTournament(mia.id, original.tournamentId, { title: "Versus smoke", picks: votes("abab", four), tieSide: "a" });
    check(!miaGame.picksDropped && miaGame.bracket.picks.length === 4 && miaGame.bracket.versus?.tieSide === "a", "lo jugado sin cuenta se guarda con su desempate");

    // Comunidad: cruce 1 a:2 b:1 · 2 a:0 b:3 · 3 a:2 b:1 · 4 a:1 b:1 → 2 a 1 para A.
    await recompute.ensureTournamentFresh(original.tournamentId);
    const page = await tournaments.getTournamentPage(original.tournamentId, null);
    check(page?.plays === 3 && page.community === null && page.stats === null && page.winnerStays === null, "el torneo cuenta 3 jugadas, sin cuadro ni tabla");
    check(page?.versus?.community?.crossings.map((crossing) => `${crossing.a}${crossing.b}`).join() === "21,03,21,11", "los saltos no cuentan como votos");
    check(page?.versus?.community?.score.a === 2 && page.versus.community.score.b === 1 && page.versus.community.winner === "a", "la comunidad: 2 a 1");
    check(page?.brackets.some((entry) => entry.champion?.id === albumA!.id) === true, "las partidas publicadas dicen qué disco ganó");

    // Fichas de los dos discos, y solo de los discos.
    const [entityA, entityB, entitySong] = await Promise.all([
      tournaments.getEntityTournaments("release-group", albumA!.id, null),
      tournaments.getEntityTournaments("release-group", albumB!.id, null),
      tournaments.getEntityTournaments("recording", song[0]!, null),
    ]);
    check(entityA.versus[0]?.rival === `Disco B ${suffix}` && entityA.versus[0].community?.own === 2 && entityA.versus[0].community.won === true, "ficha del disco A: ganó 2 a 1");
    check(entityB.versus[0]?.community?.own === 1 && entityB.versus[0].community.won === false, "ficha del disco B: perdió 1 a 2");
    check(entitySong.tournamentCount === 0 && entitySong.palmares.length === 0 && entitySong.players === null, "la ficha de una canción no lo cuenta");
    const songsCrowned = await crowned.listMostCrowned("recording", 50).catch(() => []);
    check(!songsCrowned.some((entry) => four.includes((entry as { id?: string }).id ?? "")), "no suma en «Los más coronados»");

    // El par en cualquier orden, y la lista.
    const [found, reversed] = await Promise.all([tournaments.findVersusBetween("albumSongs", albumA!.id, albumB!.id), tournaments.findVersusBetween("albumSongs", albumB!.id, albumA!.id)]);
    check(found?.id === original.tournamentId && reversed?.id === original.tournamentId, "el duelo existente se encuentra en cualquier orden");
    const list = await listing.listTournaments({ filters: { ...DEFAULT_TOURNAMENT_FILTERS, state: "all", q: `Disco B ${suffix}` }, view: "versus", page: 1, viewerId: null });
    check(list.counts.versus === 1 && list.counts.brackets === 0 && list.items[0]?.id === original.tournamentId, "se busca por el nombre del disco y está en su pestaña");
    check(list.items[0]?.a.id === albumA!.id && list.items[0].b.id === albumB!.id && list.items[0].winner?.id === albumA!.id, "la fila lleva los dos discos y quién gana");

    // La imagen: dos nombres y el marcador, sin carátulas ni video.
    const image = await share.loadBracketTarget(original.id, "es");
    check(image?.card.versus?.a.score === 2 && image.card.versus.b.score === 1 && !image.card.bracket && !image.video, "la imagen lleva el marcador, sin rondas ni video");
    const poster = await tournamentShare.loadTournamentTarget(original.tournamentId, "es");
    check(poster?.card.versus?.a.score === 2 && poster.card.versus.winner === "a", "la imagen del torneo lleva el marcador de la comunidad");
    const loose = await tournamentShare.loadTournamentTarget(`${original.tournamentId}.12121`, "es");
    check(loose?.card.versus?.a.score === 2 && loose.card.versus.b.score === 2 && loose.card.versus.winner === "a", "la de una partida sin cuenta sale de su código, con el desempate");

    // Volver a empezar borra también el desempate; borrar la partida no borra el torneo de los demás.
    await brackets.setBracketPicks(miaGame.bracket.id, mia.id, votes("abab", miaGame.bracket.items.map((entry) => entry.id)));
    const reset = await brackets.resetBracketPicks(miaGame.bracket.id, mia.id);
    check(reset.picks.length === 0 && reset.versus?.tieSide === null, "volver a empezar borra los votos y el desempate");
    const left = await db.select({ seed: tournamentEntry.seed }).from(tournamentEntry).where(eq(tournamentEntry.tournamentId, original.tournamentId));
    check(left.length === 8, "el torneo conserva sus 4 cruces");

    // Dos artistas (add-versus-artists): cuatro discos de cada uno y uno de los dos, cada uno con dos canciones.
    const [one, two] = await db
      .insert(artist)
      .values(["Uno", "Dos"].map((name, index) => ({ mbid: mbid(20 + index), type: "person", name: `Smoke ${name} ${suffix}`, discographySyncedAt: new Date() })))
      .returning({ id: artist.id });
    const owners = [one!.id, one!.id, one!.id, one!.id, two!.id, two!.id, two!.id, two!.id, null];
    const discs = await db
      .insert(releaseGroup)
      .values(owners.map((_, index) => ({ mbid: mbid(30 + index), title: `LP ${index} ${suffix}`, category: "studio", primaryType: index === 3 ? "EP" : "Album", firstReleaseYear: 1990 + index, ...(index === 0 ? { coverThumbUrl: "/smoke.jpg", coverColor: "#aa3322", coverColorSource: "/smoke.jpg" } : {}) })))
      .returning({ id: releaseGroup.id });
    const editions = await db.insert(release).values(discs.map(({ id }, index) => ({ mbid: mbid(40 + index), releaseGroupId: id, isRepresentative: true }))).returning({ id: release.id });
    const cuts = await db
      .insert(recording)
      .values(owners.flatMap((_, disc) => [0, 1].map((place) => ({ mbid: mbid(50 + disc * 2 + place), title: `Corte ${disc}.${place} ${suffix}`, durationSec: 210 }))))
      .returning({ id: recording.id });
    const creditsOf = (owner: string | null) => (owner ? [owner] : [one!.id, two!.id]);
    await db.insert(credit).values(owners.flatMap((owner, disc) => creditsOf(owner).flatMap((artistId, position) => [
      { artistId, releaseGroupId: discs[disc]!.id, position, role: "primary" },
      ...[0, 1].map((place) => ({ artistId, recordingId: cuts[disc * 2 + place]!.id, position, role: "primary" })),
    ])));
    await db.insert(track).values(cuts.map(({ id }, index) => ({ releaseId: editions[index >> 1]!.id, recordingId: id, position: (index % 2) + 1 })));
    await db.insert(rating).values({ userId: ana.id, recordingId: cuts[3]!.id, stars: "5.0" });

    const [proposed, main] = await Promise.all([
      entrants.resolveEntrants(ana.id, { entityType: "recording", versusArtistId: one!.id }),
      entrants.resolveEntrants(ana.id, { entityType: "release-group", versusArtistId: one!.id }),
    ]);
    check(proposed.length === 8 && proposed[0]?.id === cuts[3]!.id && proposed[1]?.id === cuts[0]!.id && proposed[2]?.id === cuts[2]!.id, "la propuesta empieza por la que valoró y sigue alternando discos");
    check(main.map((entry) => entry.id).join() === [0, 1, 2, 3, 8].map((index) => discs[index]!.id).join(), "los discos principales, por año");
    check(main[4]?.artistIds?.length === 2 && main[0]?.artistIds?.join() === one!.id, "y de quién es cada uno");
    check(main.map((entry) => entry.ep).join() === "false,false,false,true,false" && !proposed.some((entry) => entry.id === cuts[6]!.id), "se sabe cuál es un EP, y sus canciones no se proponen");
    const saved = await entrants.resolveEntrants(ana.id, { entityType: "recording", ids: [cuts[0]!.id], versus: true });
    check(saved[0]?.durationSec === 210 && saved[0].artistIds?.join() === one!.id, "al editar, las que ya compiten llegan con lo mismo");

    const pairSides = { a: one!.id, b: two!.id };
    const lp = (...order: number[]) => order.map((index) => discs[index]!.id);
    const cut = (...order: number[]) => order.map((index) => cuts[index]!.id);
    const duel = (mode: "artistSongs" | "artistAlbums", targetIds: string[]) => brackets.createVersus(ana.id, { title: "Versus artistas", mode, sides: pairSides, targetIds });
    check((await errorCode(() => duel("artistAlbums", lp(0, 4, 1, 5, 8, 6)))) === "VALIDATION_ERROR", "un disco de los dos artistas se rechaza");
    check((await errorCode(() => duel("artistAlbums", lp(0, 4, 1, 5, 6, 2)))) === "VALIDATION_ERROR", "un disco del otro artista se rechaza");
    check((await errorCode(() => duel("artistSongs", cut(0, 8, 2, 10, 16, 12)))) === "VALIDATION_ERROR", "una canción de los dos se rechaza");
    check((await errorCode(() => duel("artistSongs", lp(0, 4, 1, 5, 2, 6)))) === "VALIDATION_ERROR", "por canciones no se aceptan discos");

    const whole = await duel("artistAlbums", lp(0, 4, 1, 5, 2, 6));
    const bySongs = await duel("artistSongs", cut(0, 8, 2, 10, 4, 12));
    check(whole.versus?.mode === "artistAlbums" && whole.entityType === "release-group" && whole.versus.a.id === one!.id, "nace disco por disco, con los artistas a los lados");
    check(whole.versus?.a.color === "#aa3322" && whole.versus.b.color !== whole.versus.a.color, "con el color de la carátula que representa a cada artista, o el de reserva");
    check(bySongs.versus?.mode === "artistSongs" && bySongs.entityType === "recording", "y canción por canción");
    const resized = await brackets.setBracketParticipants(whole.id, ana.id, lp(0, 4, 1, 5, 2, 6, 3, 7));
    check(resized.size === 8 && (await errorCode(() => brackets.setBracketParticipants(whole.id, ana.id, lp(0, 4, 1, 5, 8, 6)))) === "VALIDATION_ERROR", "editar los cruces comprueba lo mismo");
    await brackets.setBracketPicks(whole.id, ana.id, votes("aaab", resized.items.map((entry) => entry.id)));
    await brackets.updateBracket(whole.id, ana.id, { audience: "public" });

    const card = (await games.listMyGames(ana.id, { limit: 60, faces: true })).find((entry) => entry.kind === "bracket" && entry.id === whole.id);
    check(card?.kind === "bracket" && card.champion?.id === one!.id && card.versus?.sideType === "artist" && card.faces?.map((side) => side.id).join() === [one!.id, two!.id].join(), "Mis juegos: gana el artista, y se ven los dos");
    const news = (await activity.listCommunityActivity(null, null, 50, { kind: "list" })).entries.find((entry) => entry.kind === "list" && entry.list.id === whole.id);
    check(news?.kind === "list" && news.list.champion === `Smoke Uno ${suffix}` && news.list.entityType === "release-group", "actividad: se anuncia el artista que ganó");
    const [ofArtist, ofDisc] = await Promise.all([tournaments.getEntityTournaments("artist", two!.id, null), tournaments.getEntityTournaments("release-group", discs[0]!.id, null)]);
    check(ofArtist.versus.length === 1 && ofArtist.versus[0]?.mode === "artistAlbums" && ofArtist.versus[0].rival === `Smoke Uno ${suffix}`, "está en la ficha del artista");
    check(ofDisc.versus.length === 0 && ofDisc.tournamentCount === 0, "y no en la de un disco que compitió");
    const [sameMode, otherMode] = await Promise.all([tournaments.findVersusBetween("artistAlbums", two!.id, one!.id), tournaments.findVersusBetween("artistSongs", one!.id, two!.id)]);
    check(sameMode?.id === whole.tournamentId && otherMode === null, "el duelo existente es del mismo modo");
    const byName = await listing.listTournaments({ filters: { ...DEFAULT_TOURNAMENT_FILTERS, state: "all", q: `Smoke Dos ${suffix}` }, view: "versus", page: 1, viewerId: null });
    check(byName.items[0]?.id === whole.tournamentId && byName.items[0].sideType === "artist" && byName.items[0].b.id === two!.id, "se busca por el nombre del artista y la fila lleva los dos");
    const drawn = await share.loadBracketTarget(whole.id, "es");
    check(drawn?.card.kicker === "Disco por disco" && drawn.card.versus?.a.score === 3 && drawn.card.versus.songs[0] === `LP 0 ${suffix}`, "la imagen dice «Disco por disco» y con qué discos ganó");
    const copy = await tournaments.playTournament(leo.id, whole.tournamentId, { title: "Versus artistas", fromBracketId: whole.id });
    check(copy.bracket.versus?.mode === "artistAlbums" && copy.bracket.items.length === 8, "Arma la tuya con los mismos artistas y discos");
  },
});
