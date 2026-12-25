// Smoke test del cambio add-tournaments-phase2 contra Postgres REAL: la migración 0114 (torneo por cuadro, un cuadro por cuenta y
// torneo, `bracket_pick.automatic`, triggers que marcan el resultado como viejo), "Arma la tuya" (visibilidad, mismo torneo, el existente),
// qué cuenta como voto (las automáticas no), el cuadro de la comunidad desde 3 jugadas, un cuadro oculto por moderación o de una cuenta
// desactivada que deja de contar, la página del torneo, el palmarés y los duelos del catálogo, el perfil y la imagen solo texto.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b7b*`) y usuarios `smoke_tourn_*`, y los borra al terminar (también si
// falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_tourn_%';
//   DELETE FROM duel WHERE a_ref IN (SELECT id FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7b%');
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id
//     WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7b%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7b%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-tournaments.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, artistGenreSeed, duel, genre, genreFamilyMember, tournament, tournamentEntry, userBlock, userFollow, userList } from "../src/db/schema";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000b7b";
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
  const [brackets, tournaments, recompute, duels, share, profileGames, crowned, shareCrowned] = await Promise.all([
    import("../src/services/laminas/brackets"),
    import("../src/services/tournaments/tournaments"),
    import("../src/services/tournaments/recompute"),
    import("../src/services/duels/duels"),
    import("../src/services/share/targets/tournament"),
    import("../src/services/play/profile-games"),
    import("../src/services/tournaments/crowned"),
    import("../src/services/share/targets/crowned"),
  ]);
  return { brackets, tournaments, recompute, duels, share, profileGames, crowned, shareCrowned };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_tourn_${label}_${suffix}`, email: `smoke_tourn_${label}_${suffix}@example.test` });

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function versions(id: string) {
  const [row] = await db
    .select({ change: tournament.changeVersion, computed: tournament.computedVersion, plays: tournament.plays })
    .from(tournament)
    .where(eq(tournament.id, id));
  return row!;
}

async function cleanup() {
  // Usuarios primero: la cascada borra sus cuadros, elecciones y votos. Los duelos y los torneos sobreviven y referencian el catálogo
  // con RESTRICT: van antes que los artistas.
  await db.delete(appUser).where(like(appUser.username, "smoke_tourn_%"));
  const smokeArtists = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(duel).where(inArray(duel.aRef, smokeArtists));
  await db.delete(tournament).where(
    inArray(tournament.id, db.select({ id: tournamentEntry.tournamentId }).from(tournamentEntry).where(inArray(tournamentEntry.artistId, smokeArtists))),
  );
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  // El género de prueba de «Los más coronados» por género, después de los artistas (sus etiquetas lo referencian con RESTRICT).
  await db.delete(genre).where(sql`${genre.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "tournaments",
  cleanup,
  async run({ check }) {
    const { brackets, tournaments, recompute, duels, share, profileGames, crowned, shareCrowned } = await loadServices();
    const [ana, leo, mia, zoe, eva, uma, ivy] = ["ana", "leo", "mia", "zoe", "eva", "uma", "ivy"].map(newUser) as [
      ReturnType<typeof newUser>,
      ReturnType<typeof newUser>,
      ReturnType<typeof newUser>,
      ReturnType<typeof newUser>,
      ReturnType<typeof newUser>,
      ReturnType<typeof newUser>,
      ReturnType<typeof newUser>,
    ];
    await db.insert(appUser).values([ana, leo, mia, zoe, eva, uma, ivy]);
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Tourn ${n} ${suffix}` })))
      .returning({ id: artist.id });
    const ids = artists.map((row) => row.id) as [string, string, string, string];

    // Crear un cuadro crea su torneo con los mismos participantes y la misma siembra. Nace privado aunque la cuenta prefiera público
    // (add-bracket-default-audience): publicarlo publica la página del torneo.
    await db.update(appUser).set({ defaultAudience: "public" }).where(eq(appUser.id, ana.id));
    const original = await brackets.createBracket(ana.id, { title: "Mundial smoke", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids } });
    const tournamentId = original.tournamentId;
    const entries = await db
      .select({ seed: tournamentEntry.seed, ref: tournamentEntry.ref })
      .from(tournamentEntry)
      .where(eq(tournamentEntry.tournamentId, tournamentId))
      .orderBy(tournamentEntry.seed);
    check(
      entries.length === 4 && entries.every((entry, index) => entry.ref === original.items[index]!.target.id),
      "crear un cuadro crea su torneo con sus participantes y su siembra",
    );
    const [origin] = await db.select({ origin: tournament.originListId }).from(tournament).where(eq(tournament.id, tournamentId));
    check(origin?.origin === original.id, "el cuadro original queda como origen del torneo");
    check(original.audience === "private", "el cuadro que crea el torneo nace privado aunque la cuenta prefiera público");
    const [orphans] = await db.execute<{ total: number }>(sql`SELECT count(*)::int AS total FROM user_list WHERE kind = 'bracket' AND tournament_id IS NULL`);
    check(Number(orphans?.total) === 0, "ningún cuadro queda sin torneo (backfill y CHECK)");

    // Cara de cada participante (redesign-bracket-play): foto solo con crédito completo y sin retirar; si no, iniciales sobre un color.
    const photo = { photoUrl: "https://upload.wikimedia.org/smoke.jpg", photoLicense: "CC BY-SA 4.0", photoSourceUrl: "https://commons.wikimedia.org/wiki/File:Smoke.jpg" };
    await db.update(artist).set({ ...photo, photoAuthor: "Autora smoke" }).where(eq(artist.id, ids[0]));
    await db.update(artist).set(photo).where(eq(artist.id, ids[1]));
    await db.update(artist).set({ ...photo, photoAuthor: "Autora smoke", photoBlockedAt: new Date() }).where(eq(artist.id, ids[2]));
    const faces = new Map((await brackets.getOwnedBracket(original.id, ana.id)).items.map((item) => [item.target.id, item.face]));
    check(faces.get(ids[0])?.imageUrl === photo.photoUrl && faces.get(ids[0])?.imageCredit?.author === "Autora smoke", "un participante con foto libre la trae con su crédito");
    check(
      [ids[1], ids[2], ids[3]].every((id) => faces.get(id)?.imageUrl === null && faces.get(id)?.imageCredit === null && faces.get(id)?.initials !== ""),
      "sin autor, retirada o sin foto: iniciales y ningún crédito",
    );

    // "Arma la tuya": con el cuadro privado, nadie más puede jugarlo.
    check(
      (await errorCode(() => tournaments.playTournament(leo.id, tournamentId, { title: "Mundial smoke", fromBracketId: original.id }))) === "TOURNAMENT_NOT_FOUND",
      "un cuadro privado no se puede jugar desde fuera",
    );
    await brackets.updateBracket(original.id, ana.id, { audience: "public" });
    check(await tournaments.tournamentHasPage(tournamentId), "con un cuadro público el torneo tiene página");
    const leoPlay = await tournaments.playTournament(leo.id, tournamentId, { title: "Mundial smoke", fromBracketId: original.id });
    check(
      !leoPlay.existing &&
        leoPlay.bracket.tournamentId === tournamentId &&
        leoPlay.bracket.audience === "followers" &&
        leoPlay.bracket.picks.length === 0 &&
        leoPlay.bracket.items.every((item, index) => item.target.id === original.items[index]!.target.id),
      "Arma la tuya: sin preferencia nace para seguidores, sin elecciones, mismos participantes y siembra",
    );
    const again = await tournaments.playTournament(leo.id, tournamentId, { title: "Otro título" });
    check(again.existing && again.bracket.id === leoPlay.bracket.id, "si ya lo jugó, devuelve el suyo");
    check(
      (await errorCode(() =>
        db.insert(userList).values({ ownerId: leo.id, entityType: "artist", title: "x", audience: "private", kind: "bracket", laminaFormat: "b4", tournamentId }),
      )) !== null,
      "la base impide un segundo cuadro de la misma cuenta en el torneo",
    );

    // Elecciones: semifinales 1–4 (slot 0) y 2–3 (slot 1). Lo automático no cuenta.
    const play = async (
      bracket: { id: string; items: Array<{ id: string; target: { id: string } }> },
      owner: string,
      winners: [string, string, string],
      automatic = false,
    ) => {
      const item = (artistId: string) => bracket.items.find((entry) => entry.target.id === artistId)!.id;
      await brackets.setBracketPicks(bracket.id, owner, [
        { round: 1, slot: 0, winner: item(winners[0]), automatic },
        { round: 1, slot: 1, winner: item(winners[1]), automatic },
        { round: 2, slot: 0, winner: item(winners[2]), automatic },
      ]);
    };
    const [a1, a2, a3, a4] = original.items.map((item) => item.target.id) as [string, string, string, string];
    const before = await versions(tournamentId);
    await play(original, ana.id, [a1, a2, a1], true);
    const afterAuto = await versions(tournamentId);
    check(afterAuto.change > before.change, "elegir sube la versión del torneo (trigger) en la misma transacción");
    await recompute.recomputeTournament(tournamentId);
    check((await versions(tournamentId)).plays === 0, "lo resuelto por notas no cuenta como jugada");

    // Tres jugadas a mano: Ana y Leo dan a 4 sobre 1; Mia da a 1 sobre 4. 3 le gana a 2 en las tres.
    await play(original, ana.id, [a4, a3, a4]);
    await play(leoPlay.bracket, leo.id, [a4, a3, a3]);
    const miaPlay = await tournaments.playTournament(mia.id, tournamentId, { title: "Mundial smoke" });
    await play(miaPlay.bracket, mia.id, [a1, a3, a3]);
    const page = await tournaments.getTournamentPage(tournamentId, null);
    check(page?.plays === 3, "la página recalcula en línea el resultado viejo: 3 jugadas");
    const first = page?.community?.rounds[0]?.[0];
    check(first?.winner.id === a4 && first.directVotes === 3 && first.basis === "direct", "cruce con votos directos: 2 a 1 gana el 4, con 3 votos");
    check(page?.community?.champion.id === a3, "campeón de la comunidad por votos directos en la final");
    check(page?.brackets.length === 1 && page.title === "Mundial smoke", "la página lista solo los cuadros públicos y toma el título del original");
    check((await tournaments.getTournamentPage(tournamentId, leo.id))?.viewerBracketId === leoPlay.bracket.id, "quien ya jugó ve su cuadro");

    // Estadísticas (add-tournament-stats): 3 cuadros terminados. Campeón: 3 dos veces (Leo, Mia) y 4 una (Ana).
    const stats = page?.stats;
    const statsOf = (id: string) => stats?.rows.find((row) => row.side.id === id);
    check(stats?.finished === 3 && stats.finalRound === 2, "estadísticas sobre 3 cuadros terminados, final en la ronda 2");
    check(
      stats?.rows.map((row) => row.side.id).join() === [a3, a4, a1, a2].join(),
      "la tabla se ordena por veces campeón, luego final, luego cruces",
    );
    check(
      JSON.stringify(statsOf(a3) && { ...statsOf(a3), side: undefined }) ===
        JSON.stringify({ champion: 2, finals: 3, won: 5, played: 6, typicalRound: 3 }),
      "el 3: campeón 2 veces, en las 3 finales, 5 de 6 cruces, llega a campeón",
    );
    check(
      JSON.stringify(statsOf(a4) && { ...statsOf(a4), side: undefined }) ===
        JSON.stringify({ champion: 1, finals: 2, won: 3, played: 5, typicalRound: 2 }),
      "el 4: campeón 1 vez, 2 finales, 3 de 5 cruces, llega a la final (mediana de cuartos, final y campeón)",
    );
    check(statsOf(a2)?.won === 0 && statsOf(a2)?.played === 3 && statsOf(a2)?.typicalRound === 1, "el 2 pierde sus 3 cruces y se queda en la primera ronda");

    // Resolver a mano después de resolver por notas pasa a contar.
    const zoePlay = await tournaments.playTournament(zoe.id, tournamentId, { title: "Mundial smoke" });
    await play(zoePlay.bracket, zoe.id, [a4, a3, a3], true);
    await recompute.recomputeTournament(tournamentId);
    check((await versions(tournamentId)).plays === 3, "las elecciones automáticas de Zoe no cuentan");
    const zoeItem = zoePlay.bracket.items.find((item) => item.target.id === a3)!.id;
    await brackets.setBracketPicks(zoePlay.bracket.id, zoe.id, [{ round: 2, slot: 0, winner: zoeItem }]);
    await recompute.recomputeTournament(tournamentId);
    check((await versions(tournamentId)).plays === 4, "elegir a mano un cruce resuelto por notas pasa a contar");
    const withZoe = (await tournaments.getTournamentPage(tournamentId, null))?.stats;
    check(
      withZoe?.finished === 4 && withZoe.rows.find((row) => row.side.id === a3)?.played === 7,
      "con la final a mano, el cuadro de Zoe pasa a estar terminado, pero sus cruces automáticos no suman",
    );

    // Moderación y desactivación dejan de contar (los triggers marcan el resultado como viejo).
    const beforeHide = await versions(tournamentId);
    await db.update(userList).set({ moderationStatus: "hidden" }).where(eq(userList.id, leoPlay.bracket.id));
    check((await versions(tournamentId)).change > beforeHide.change, "ocultar un cuadro marca el resultado como viejo");
    await recompute.recomputeTournament(tournamentId);
    check((await versions(tournamentId)).plays === 3, "un cuadro oculto por moderación deja de contar");
    await db.update(appUser).set({ deactivatedAt: new Date() }).where(eq(appUser.id, mia.id));
    await recompute.recomputeTournament(tournamentId);
    check((await versions(tournamentId)).plays === 2, "una cuenta desactivada deja de contar");
    await db.update(appUser).set({ deactivatedAt: null }).where(eq(appUser.id, mia.id));
    await db.update(userList).set({ moderationStatus: "visible" }).where(eq(userList.id, leoPlay.bracket.id));
    await recompute.recomputeTournament(tournamentId);
    check((await versions(tournamentId)).plays === 4, "al reactivarse y restaurarse vuelven a contar");

    // Catálogo: palmarés y duelos (el reparto solo para quien votó).
    const created = await duels.createDuel(eva.id, { entityType: "artist", first: a3, second: a1 });
    await duels.castDuelVote(created.id, eva.id, (await duels.getDuel(created.id))!.a.id === a3 ? "a" : "b");
    const champion = await tournaments.getEntityTournaments("artist", a3, null);
    check(
      champion.palmares.some((entry) => entry.tournamentId === tournamentId && entry.place === "champion" && entry.plays === 4) && champion.tournamentCount >= 1,
      "el campeón de la comunidad tiene el torneo en su palmarés",
    );
    check(champion.duels[0]?.totalVotes === 1 && champion.duels[0].percent === null && !champion.duels[0].viewerVoted, "sin votar, el duelo sale sin reparto");
    const voter = await tournaments.getEntityTournaments("artist", a3, eva.id);
    check(voter.duels[0]?.percent === 100, "quien votó ve el reparto");
    const loser = await tournaments.getEntityTournaments("artist", a2, null);
    check(loser.palmares.length === 0 && loser.tournamentCount >= 1, "quien no llegó a la final aparece en el torneo pero no en el palmarés");

    // Ficha (add-entity-tournament-stats): cifras de todos los cuadros, sin nombres; «Lo coronaron» según quién mira.
    // El 3 lo coronaron Leo (seguidores), Mia (público) y Zoe (privado); Ana coronó al 4.
    const audiencesBefore = await db
      .select({ id: userList.id, audience: userList.audience })
      .from(userList)
      .where(inArray(userList.id, [leoPlay.bracket.id, miaPlay.bracket.id, zoePlay.bracket.id]));
    await db.update(userList).set({ audience: "followers" }).where(eq(userList.id, leoPlay.bracket.id));
    await db.update(userList).set({ audience: "public" }).where(eq(userList.id, miaPlay.bracket.id));
    await db.update(userList).set({ audience: "private" }).where(eq(userList.id, zoePlay.bracket.id));
    await recompute.recomputeTournament(tournamentId);
    check(
      champion.players?.champion === 3 && champion.players.finished === 4 && champion.players.tournaments === 1 && champion.players.finals === 4,
      "la ficha suma las estadísticas guardadas: campeón en 3 de 4 cuadros terminados, privados incluidos",
    );
    const crownedFor = async (viewer: string | null) => (await tournaments.getEntityTournaments("artist", a3, viewer)).crownedBy;
    const anonymous = await crownedFor(null);
    check(
      anonymous?.visible === 1 && anonymous.brackets.map((bracket) => bracket.username).join() === mia.username,
      "sin sesión, «Lo coronaron» muestra solo el cuadro público: 1 de 3",
    );
    await db.insert(userFollow).values({ followerId: eva.id, followedId: leo.id, status: "accepted" });
    const follower = await crownedFor(eva.id);
    check(
      follower?.visible === 2 && follower.brackets.map((bracket) => bracket.username).sort().join() === [leo.username, mia.username].sort().join(),
      "quien sigue a Leo ve también su cuadro para seguidores, nunca el privado de Zoe",
    );
    check((await crownedFor(zoe.id))?.brackets.some((bracket) => bracket.username === zoe.username) === true, "su dueña ve su propio cuadro privado");
    await db.insert(userBlock).values({ blockerId: mia.id, blockedId: eva.id });
    check((await crownedFor(eva.id))?.brackets.map((bracket) => bracket.username).join() === leo.username, "un bloqueo oculta el cuadro en cualquier sentido");
    await db.delete(userBlock).where(eq(userBlock.blockerId, mia.id));
    await db.delete(userFollow).where(eq(userFollow.followerId, eva.id));
    check((await tournaments.getEntityTournaments("artist", a3, null)).players?.champion === 3, "la cifra es la misma para todos");
    check((await tournaments.getEntityTournaments("artist", a4, null)).crownedBy?.visible === 1, "el cuadro público de Ana coronó al 4");
    for (const row of audiencesBefore) await db.update(userList).set({ audience: row.audience }).where(eq(userList.id, row.id));
    await recompute.recomputeTournament(tournamentId);

    // «Los más coronados» (add-most-crowned-ranking): con un solo torneo nadie entra; con un segundo torneo con página y 3 jugadas, sí.
    const rankRow = async (id: string) => (await crowned.listMostCrowned("artist", 1000)).find((row) => row.side.id === id);
    check((await rankRow(a3)) === undefined, "con un solo torneo, ni el más coronado entra al ranking");
    const second = await brackets.createBracket(zoe.id, { title: "Mundial smoke 2", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids } });
    await brackets.updateBracket(second.id, zoe.id, { audience: "public" });
    await play(second, zoe.id, [a4, a3, a3]);
    for (const player of [ana, mia]) {
      const own = await tournaments.playTournament(player.id, second.tournamentId, { title: "Mundial smoke 2" });
      await play(own.bracket, player.id, [a4, a3, a3]);
    }
    await recompute.recomputeTournament(second.tournamentId);
    const [top, runnerUp] = [await rankRow(a3), await rankRow(a4)];
    check(
      top?.champion === 6 && top.tournaments === 2 && top.finals === 7,
      "el 3 entra con 6 títulos en 2 torneos, privados incluidos",
    );
    check(runnerUp !== undefined && runnerUp.champion === 1 && runnerUp.rank > top!.rank, "el 4 entra con 1 título, detrás del 3");
    check((await rankRow(a1)) === undefined && (await rankRow(a2)) === undefined, "quien nunca fue campeón no entra");
    const block = await crowned.loadMostCrowned("recording", 5);
    check(
      block !== null && block.types.includes("artist") && block.type === (block.types.includes("recording") ? "recording" : block.types[0]),
      "el bloque usa el tipo pedido si tiene datos y, si no, el primero que tiene",
    );

    // Por género (add-crowned-by-genre): el 3 es de metal (su primera etiqueta); el 4, sin etiquetas, solo está en «Todos».
    const [metal] = await db.insert(genre).values({ mbid: `${MBID_PREFIX}f`, slug: `smoke-tourn-metal-${suffix}`, name: "smoke tourn metal", kind: "style" }).returning({ id: genre.id });
    await db.insert(genreFamilyMember).values({ genreId: metal!.id, familyKey: "metal" });
    await db.insert(artistGenreSeed).values({ artistId: a3, genreId: metal!.id, position: 0 });
    const metalRows = await crowned.listMostCrowned("artist", 1000, "metal");
    check(
      metalRows.some((row) => row.side.id === a3) && !metalRows.some((row) => row.side.id === a4),
      "con un género, entra quien tiene esa familia y no quien no tiene etiquetas",
    );
    const withGenres = await crowned.loadMostCrowned("artist", 50, { withGenres: true });
    check(withGenres?.genres.includes("metal") === true && withGenres.genre === null, "la página ofrece las familias con alguien en el ranking");
    const emptyGenre = await crowned.loadMostCrowned("artist", 50, { withGenres: true, genre: "spoken" });
    check(emptyGenre?.genre === "spoken" && emptyGenre.rows.every((row) => row.side.id !== a3 && row.side.id !== a4), "un género sin los del smoke no los muestra ni cae en otro");
    const metalShare = await shareCrowned.loadCrownedTarget("artist.metal", "es");
    check(metalShare?.title === "Los más coronados · Artistas · Metal" && metalShare.canonicalPath.endsWith("type=artist&genre=metal"), "la imagen con género lo nombra y lo enlaza");

    // Perfil e imagen.
    const profile = await profileGames.listProfileGames(ana.username, null);
    check(profile.some((game) => game.id === original.id && game.kind === "bracket" && (game.faces?.length ?? 0) > 0), "el perfil muestra el cuadro público con sus caras");
    check(profileGames.totalOf(await profileGames.countProfileGames(leo.username, null)) === 0, "el cuadro privado no sale en el perfil");
    check((await profileGames.listProfileGames(leo.username, leo.id)).length > 0, "su dueño sí lo ve");
    const target = await share.loadTournamentTarget(tournamentId, "es");
    check(target?.card.media.type === "typographic" && target.card.bracket?.champion !== null, "la imagen del torneo es solo texto, con el campeón");

    // Sin sesión (add-anonymous-tournament-play): el cuadro de vista previa y guardar lo jugado al entrar, por participante.
    const shown = (await tournaments.getTournamentPage(tournamentId, null))!;
    const preview = await tournaments.tournamentPreviewBracket(shown, "Mundial smoke");
    check(
      preview !== null &&
        preview.picks.length === 0 &&
        preview.items.map((item) => item.id).join() === [a1, a2, a3, a4].join() &&
        preview.items.every((item) => item.target.id === item.id),
      "la vista previa trae los participantes en su siembra, identificados por participante y sin elecciones",
    );
    const winnerOf = (bracket: { items: Array<{ id: string; target: { id: string } }>; picks: Array<{ round: number; slot: number; winner: string }> }, round: number, slot: number) =>
      bracket.items.find((item) => item.id === bracket.picks.find((pick) => pick.round === round && pick.slot === slot)?.winner)?.target.id;
    const playsBefore = (await versions(tournamentId)).plays;
    await db.update(appUser).set({ defaultAudience: "public" }).where(eq(appUser.id, eva.id));
    const evaPlay = await tournaments.playTournament(eva.id, tournamentId, {
      title: "Mundial smoke",
      picks: [
        { round: 1, slot: 0, winner: a4, automatic: false },
        { round: 1, slot: 1, winner: a3, automatic: true },
        { round: 2, slot: 0, winner: a3, automatic: false },
      ],
    });
    check(
      !evaPlay.existing && !evaPlay.picksDropped && evaPlay.bracket.picks.length === 3 && winnerOf(evaPlay.bracket, 2, 0) === a3,
      "guardar lo jugado sin sesión crea el cuadro con esas elecciones",
    );
    check(evaPlay.bracket.audience === "public", "lo guardado nace con la audiencia por defecto de la cuenta");
    check(evaPlay.bracket.picks.find((pick) => pick.round === 1 && pick.slot === 1)?.automatic === true, "lo automático sin sesión sigue siendo automático");
    await recompute.recomputeTournament(tournamentId);
    check((await versions(tournamentId)).plays === playsBefore + 1, "al guardarse cuenta como una jugada más");
    const evaAgain = await tournaments.playTournament(eva.id, tournamentId, { title: "Otro", picks: [{ round: 1, slot: 0, winner: a1, automatic: false }] });
    check(evaAgain.existing && winnerOf(evaAgain.bracket, 1, 0) === a4, "si ya tenía cuadro, lo jugado sin sesión no lo pisa");
    await db.update(appUser).set({ defaultAudience: "private" }).where(eq(appUser.id, eva.id));
    check((await tournaments.playTournament(eva.id, tournamentId, { title: "Otro" })).bracket.audience === "public", "un cuadro existente conserva su audiencia");
    await brackets.updateBracket(evaPlay.bracket.id, eva.id, { audience: "private" });
    const umaPlay = await tournaments.playTournament(uma.id, tournamentId, { title: "Mundial smoke", picks: [{ round: 1, slot: 0, winner: a2, automatic: false }] });
    check(!umaPlay.existing && umaPlay.picksDropped === true && umaPlay.bracket.picks.length === 0, "un ganador que no llega a ese cruce: el cuadro se crea sin elecciones y lo avisa");
    const ivyPlay = await tournaments.playTournament(ivy.id, tournamentId, { title: "Mundial smoke", picks: [{ round: 1, slot: 0, winner: randomUUID(), automatic: false }] });
    check(!ivyPlay.existing && ivyPlay.picksDropped === true && ivyPlay.bracket.picks.length === 0, "un ganador que no es del torneo: tampoco se aplica nada");

    // Sin cuadros públicos no hay página; borrar el original no borra el torneo.
    await db.delete(userList).where(and(eq(userList.id, original.id), eq(userList.ownerId, ana.id)));
    const [kept] = await db.select({ origin: tournament.originListId }).from(tournament).where(eq(tournament.id, tournamentId));
    check(kept !== undefined && kept.origin === null, "borrar el cuadro original deja el torneo sin origen");
    check((await tournaments.getTournamentPage(tournamentId, null)) === null, "sin cuadros públicos el torneo no tiene página");
    check((await share.loadTournamentTarget(tournamentId, "es")) === null, "sin página, imagen genérica");

    // Borrar de una vez varias cuentas con cuadros cruzados (fix/deferred-origin-fk, migración 0128): cada una creó un torneo y jugó el de
    // la otra. Antes fallaba con 23503 (la FK de origen se volvía a chequear antes de su `SET NULL`); diferida, se borran las dos.
    const [kim, ned] = ["kim", "ned"].map(newUser) as [ReturnType<typeof newUser>, ReturnType<typeof newUser>];
    await db.insert(appUser).values([kim, ned]);
    const kimOwn = await brackets.createBracket(kim.id, { title: "Cruce smoke K", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids } });
    const nedOwn = await brackets.createBracket(ned.id, { title: "Cruce smoke N", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids } });
    // Con su cuadro público cada torneo tiene página y el otro lo puede jugar.
    await db.update(userList).set({ audience: "public" }).where(inArray(userList.id, [kimOwn.id, nedOwn.id]));
    await tournaments.playTournament(kim.id, nedOwn.tournamentId, { title: "Cruce smoke N" });
    await tournaments.playTournament(ned.id, kimOwn.tournamentId, { title: "Cruce smoke K" });
    let deleted = true;
    try {
      // En una transacción en la que los torneos ya cambiaron (como al borrar una tercera cuenta que jugó los dos): el toque del trigger
      // vuelve a chequear la FK, y el origen de uno ya está borrado sin su `SET NULL` todavía.
      await db.transaction(async (tx) => {
        await tx
          .update(tournament)
          .set({ changeVersion: sql`${tournament.changeVersion} + 1` })
          .where(inArray(tournament.id, [kimOwn.tournamentId, nedOwn.tournamentId]));
        await tx.delete(appUser).where(inArray(appUser.id, [kim.id, ned.id]));
      });
    } catch {
      deleted = false;
    }
    const crossOrigins = await db
      .select({ origin: tournament.originListId })
      .from(tournament)
      .where(inArray(tournament.id, [kimOwn.tournamentId, nedOwn.tournamentId]));
    check(
      deleted && crossOrigins.length === 2 && crossOrigins.every((row) => row.origin === null),
      "borrar de una vez cuentas con cuadros cruzados funciona y deja sus torneos sin origen",
    );
  },
});
