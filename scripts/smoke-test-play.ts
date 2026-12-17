// Smoke test de los cambios add-tournaments-phase3 y split-play-hub-phase1 contra Postgres REAL: Torneos (torneos con página por jugadas,
// duelos por votos de la última semana antes que los de siempre, páginas y filtro por tipo), las tier lists y Tops públicos de Listas con su
// visibilidad, filtros y destacada, el duelo destacado de Inicio, «Para jugar»
// (duelos sin votar, cuadros de quienes sigue sin los torneos ya jugados) y la imagen «Mi voto» (sin quién vota ni el reparto).
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b7c*`) y usuarios `smoke_play_*`, y los borra al terminar (también
// si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_play_%';
//   DELETE FROM duel WHERE a_ref IN (SELECT id FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7c%');
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id
//     WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7c%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7c%';
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7c%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-play.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import type { getBracketPreview as GetBracketPreview } from "../src/services/tournaments/preview";
import { appUser, artist, duel, duelVote, tournament, tournamentEntry, releaseGroup, userFollow, userList, userListItem } from "../src/db/schema";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000b7c";
const suffix = randomUUID().slice(0, 8);
/** Los estantes son globales: se mira bien abajo para encontrar lo sembrado aunque la BD tenga otros duelos. */
const DEEP = 500;
const TIERS = ["S", "A", "B", "C", "D", "E", "F"];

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
  const [brackets, play, duels, share, community, preview] = await Promise.all([
    import("../src/services/laminas/brackets"),
    import("../src/services/play/play"),
    import("../src/services/duels/duels"),
    import("../src/services/share/targets/duel"),
    import("../src/services/laminas/community"),
    import("../src/services/tournaments/preview"),
  ]);
  return { brackets, play, duels, share, community, preview };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_play_${label}_${suffix}`, email: `smoke_play_${label}_${suffix}@example.test` });

async function cleanup() {
  // De a una: borrar en una sentencia varias cuentas que jugaron el mismo torneo choca con `origin_list_id`.
  for (const { id } of await db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_play_%"))) {
    await db.delete(appUser).where(eq(appUser.id, id));
  }
  const smokeArtists = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(duel).where(inArray(duel.aRef, smokeArtists));
  await db.delete(tournament).where(
    inArray(tournament.id, db.select({ id: tournamentEntry.tournamentId }).from(tournamentEntry).where(inArray(tournamentEntry.artistId, smokeArtists))),
  );
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "play",
  cleanup,
  async run({ check }) {
    const { brackets, play, duels, share, community, preview: previews } = await loadServices();
    const getBracketPreview: typeof GetBracketPreview = previews.getBracketPreview;
    const users = ["ana", "leo", "mia", "zoe", "eva"].map(newUser);
    const [ana, leo, mia, zoe, eva] = users as [ReturnType<typeof newUser>, ReturnType<typeof newUser>, ReturnType<typeof newUser>, ReturnType<typeof newUser>, ReturnType<typeof newUser>];
    await db.insert(appUser).values(users);
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4, 5, 6].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Play ${n} ${suffix}` })))
      .returning({ id: artist.id });
    const ids = artists.map((row) => row.id) as [string, string, string, string, string, string];

    // Dos duelos: el «viejo» tiene 3 votos de hace un mes; el «nuevo», 1 voto de hoy. El nuevo va primero.
    const oldDuel = await duels.createDuel(ana.id, { entityType: "artist", first: ids[0], second: ids[1] });
    const newDuel = await duels.createDuel(ana.id, { entityType: "artist", first: ids[2], second: ids[3] });
    const monthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000);
    await db.insert(duelVote).values(
      [ana, leo, mia].map((user) => ({ duelId: oldDuel.id, userId: user.id, side: "a" as const, createdAt: monthAgo, updatedAt: monthAgo })),
    );
    await db.insert(duelVote).values({ duelId: newDuel.id, userId: zoe.id, side: "b" });
    const popular = await duels.listPopularDuels(DEEP);
    const at = (id: string) => popular.findIndex((entry) => entry.id === id);
    check(at(newDuel.id) >= 0 && at(oldDuel.id) > at(newDuel.id), "los votos de la última semana pesan antes que los de siempre");
    check(popular[at(oldDuel.id)]?.totalVotes === 3, "el duelo lleva su total de votos");
    check((await play.getFeaturedDuelId()) !== null, "con duelos, Inicio sin sesión tiene duelo destacado");

    // Páginas y filtro de la vista de enfrentamientos (split-play-hub-phase1).
    const [first, second] = [await duels.listPopularDuels(1), await duels.listPopularDuels(1, { offset: 1 })];
    check(first[0]!.id === popular[0]!.id && second[0]!.id === popular[1]!.id, "la segunda página sigue donde terminó la primera");
    check((await duels.countDirectDuels()) === popular.length || popular.length === DEEP, "el total coincide con el listado");
    check((await duels.listPopularDuels(DEEP, { entityType: "recording" })).every((entry) => entry.entityType === "recording"), "el filtro por tipo solo deja ese tipo");

    const unvoted = await duels.listPopularDuels(DEEP, { unvotedBy: zoe.id });
    check(!unvoted.some((entry) => entry.id === newDuel.id) && unvoted.some((entry) => entry.id === oldDuel.id), "«Para jugar» no ofrece un duelo ya votado");
    const asZoe = await duels.listPopularDuels(DEEP, { viewerId: zoe.id });
    check(asZoe.find((entry) => entry.id === newDuel.id)?.viewerSide === "b", "el hub marca el voto de quien mira");

    // Torneos: privado no aparece; público, sí, con sus jugadas.
    const bracket = await brackets.createBracket(ana.id, { title: "Mundial smoke play", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids.slice(0, 4) } });
    const inHub = async () => (await play.listPlayTournaments(DEEP)).find((entry) => entry.id === bracket.tournamentId);
    check((await inHub()) === undefined, "un torneo sin cuadros públicos no está en Torneos");
    await brackets.updateBracket(bracket.id, ana.id, { audience: "public" });
    const listed = await inHub();
    check(listed?.title === "Mundial smoke play" && listed.entityType === "artist" && listed.size === 4, "con un cuadro público el torneo está en Torneos con su título");
    check((await play.countPlayTournaments("artist")) >= 1 && !(await play.listPlayTournaments(DEEP, { entityType: "recording" })).some((entry) => entry.id === bracket.tournamentId), "el filtro por tipo lo incluye o lo deja fuera");
    check(listed?.champion === null, "sin las jugadas mínimas no muestra campeón");

    // Portada (redesign-tournaments-home-phase1): tanda sin lo votado, cuadro destacado con su vista previa y estantes sin repetir.
    const asZoeHub = await play.getPlayHub(zoe.id);
    check(asZoeHub.batch.length <= play.PLAY_DUEL_BATCH && !asZoeHub.batch.some((entry) => entry.id === newDuel.id), "la tanda no trae un duelo ya votado");
    check(!asZoeHub.duels.some((entry) => asZoeHub.batch.some((other) => other.id === entry.id)), "el estante de duelos no repite la tanda");
    check(Boolean(asZoeHub.live) !== Boolean(asZoeHub.bracket), "hay un torneo en vivo o un cuadro destacado, no los dos");
    const preview = await getBracketPreview(bracket.tournamentId);
    check(preview?.matches.length === 2 && preview.champion === null && preview.matches.every((match) => match.winner === null), "sin jugadas, los primeros cruces no tienen ganador");
    check(preview?.missingPlays === 3, "faltan las jugadas mínimas");
    for (const player of [leo, mia, zoe]) {
      const { bracket: own } = await brackets.joinTournament(player.id, bracket.tournamentId, "x");
      const [i1, i2, i3, i4] = own.items.map((item) => item.id) as [string, string, string, string];
      // Siembra de 4: 1–4 y 2–3. Gana siempre la siembra 4.
      await brackets.setBracketPicks(own.id, player.id, [{ round: 1, slot: 0, winner: i4 }, { round: 1, slot: 1, winner: i2 }, { round: 2, slot: 0, winner: i4 }]);
      void i1;
      void i3;
    }
    const played = await getBracketPreview(bracket.tournamentId);
    check(played?.champion?.id === ids[3] && played.matches[0]?.winner === ids[3] && played.matches[1]?.winner === ids[1], "con 3 jugadas, muestra quién pasó y el campeón");
    const spotlight = await play.getFeaturedBracket(null);
    check((spotlight?.recentPlays ?? 0) >= 3, "el más jugado de la semana se destaca con sus jugadas");
    const forZoe = await play.getFeaturedBracket(zoe.id);
    check(forZoe === null || forZoe.id !== bracket.tournamentId || forZoe.played, "un cuadro ya jugado no se destaca, salvo que los haya jugado todos");
    await db.delete(userList).where(inArray(userList.ownerId, [leo.id, mia.id, zoe.id]));

    // Tier list pública visible; la de un perfil privado, no.
    const [tier] = await db
      .insert(userList)
      .values({ ownerId: leo.id, entityType: "release-group", title: `Tier smoke ${suffix}`, audience: "public", kind: "tier", tierLabels: TIERS, theme: "personal_ranking" })
      .returning({ id: userList.id });
    const [hiddenTier] = await db
      .insert(userList)
      .values({ ownerId: eva.id, entityType: "release-group", title: `Tier privada ${suffix}`, audience: "public", kind: "tier", tierLabels: TIERS, theme: "personal_ranking" })
      .returning({ id: userList.id });
    await db.update(appUser).set({ profileVisibility: "private" }).where(eq(appUser.id, eva.id));
    // Con algo ubicado en un nivel se listan; una recién creada, con todo en la bandeja, todavía no tiene nada que mostrar.
    const discs = await db
      .insert(releaseGroup)
      .values([1, 2].map((n) => ({ mbid: `${MBID_PREFIX}${n + 6}`, title: `Smoke Play disco ${n}`, category: "studio" })))
      .returning({ id: releaseGroup.id });
    const ranked = async (readerId: string | null, filters = {}) => (await community.listCommunityRankings(readerId, filters, { limit: DEEP })).map((entry) => entry.id);
    await db.insert(userListItem).values({ listId: tier!.id, releaseGroupId: discs[0]!.id, position: 1, tier: null });
    check(!(await ranked(null)).includes(tier!.id), "una tier list con todo en la bandeja no se lista");
    await db.update(userListItem).set({ tier: 0 }).where(eq(userListItem.listId, tier!.id));
    await db.insert(userListItem).values([
      { listId: tier!.id, releaseGroupId: discs[1]!.id, position: 2, tier: 1 },
      { listId: hiddenTier!.id, releaseGroupId: discs[0]!.id, position: 1, tier: 0 },
    ]);
    const [top] = await db
      .insert(userList)
      .values({ ownerId: leo.id, entityType: "release-group", title: `Top smoke ${suffix}`, audience: "public", kind: "top", laminaFormat: "top5", theme: "personal_ranking" })
      .returning({ id: userList.id });
    await db.insert(userListItem).values({ listId: top!.id, releaseGroupId: discs[1]!.id, position: 1 });
    const everyone = await ranked(null);
    check(everyone.includes(tier!.id) && everyone.includes(top!.id), "una tier list y un Top públicos están en Listas");
    check(!everyone.includes(hiddenTier!.id), "la de un perfil privado no");
    check(!everyone.includes(bracket.id), "los cuadros no se listan ahí");
    check((await community.countCommunityRankings(null)) === everyone.length || everyone.length === DEEP, "el total coincide con el listado");
    const onlyTops = await ranked(null, { format: "top" });
    check(onlyTops.includes(top!.id) && !onlyTops.includes(tier!.id), "el filtro de formato deja solo los Tops");
    check(!(await ranked(null, { entityType: "recording" })).includes(tier!.id), "el filtro de contenido la deja fuera");
    await db.insert(userFollow).values({ followerId: zoe.id, followedId: leo.id, status: "accepted" });
    const fromFollowed = await ranked(zoe.id, { following: true });
    check(fromFollowed.length === 2 && fromFollowed.includes(tier!.id), "«De quienes sigo» solo trae los de cuentas que sigue");
    const featured = await community.getFeaturedTierList(zoe.id);
    check(featured !== null && featured.placedCount >= 2, "la destacada es de las que más ítems ubicaron");
    const card = (await community.listCommunityRankings(null, {}, { limit: DEEP })).find((entry) => entry.id === tier!.id);
    check(card?.kind === "tier" && card.placedCount === 2 && card.preview[0]?.label === "S", "la tarjeta lleva sus primeros niveles");

    // Cuadros de quienes sigue: Mia sigue a Ana. Hasta que Mia juega el torneo, el cuadro de Ana le aparece.
    await db.insert(userFollow).values({ followerId: mia.id, followedId: ana.id, status: "accepted" });
    let followed = await play.listFollowedBrackets(mia.id);
    check(followed.some((entry) => entry.id === bracket.id && entry.username === ana.username), "«Para jugar» muestra el cuadro público de quien sigue");
    check((await play.listFollowedBrackets(zoe.id)).length === 0, "sin seguir a nadie, ningún cuadro");
    await brackets.createBracket(mia.id, { title: "x", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids.slice(0, 4) } });
    const joined = await db.select({ t: userList.tournamentId }).from(userList).where(eq(userList.ownerId, mia.id));
    // Un cuadro armado a mano crea otro torneo: para «ya jugado» tiene que ser el mismo, como con «Arma la tuya».
    check(joined[0]?.t !== bracket.tournamentId, "un cuadro propio de otro torneo no cuenta como jugado");
    await db.delete(userList).where(eq(userList.ownerId, mia.id));
    await brackets.joinTournament(mia.id, bracket.tournamentId, "Mundial smoke play");
    followed = await play.listFollowedBrackets(mia.id);
    check(!followed.some((entry) => entry.id === bracket.id), "un torneo ya jugado no se vuelve a ofrecer");

    // «Mi voto»: título y lado elegido, sin quién vota ni el reparto.
    const vote = await share.loadDuelTarget(`${newDuel.id}.b`, "es");
    const serialized = JSON.stringify(vote);
    check(vote?.card.duel?.chosen === "b" && vote.title.startsWith("Mi voto: "), "la imagen «Mi voto» lleva el lado elegido");
    check(!serialized.includes(zoe.username) && !/percent|votes/.test(serialized), "«Mi voto» no dice quién vota ni el reparto");
    check((await share.loadDuelTarget(`${newDuel.id}.x`, "es")) === null, "un lado inválido no tiene imagen");

  },
});
