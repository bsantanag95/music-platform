// Smoke test del cambio add-official-tournaments contra Postgres REAL: un admin arma un torneo oficial (cuadro de la cuenta curadora
// `@exploracion`), nace sin publicar y solo él lo ve y lo edita; al publicarlo tiene página, sale en la lista con su marca y cualquiera
// lo juega con «Arma la tuya» (su propio cuadro y campeón; el original no cuenta como jugada); al retirarlo la página y la lista se
// cierran aunque otros hayan publicado su cuadro, y cada acción deja rastro en `editorial_action`. Sin permiso se rechaza todo. Y el destaque (add-official-tournament-highlight): recién publicado se destaca, vence a los 30 días, ya jugado o retirado no.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b7d*`), usuarios `smoke_official_*` y, si no existe, la cuenta
// `exploracion` (se borra al terminar solo si la creó el script). Si se interrumpió, limpiar con
//   DELETE FROM user_list WHERE kind = 'bracket' AND owner_id IN (SELECT id FROM app_user WHERE username = 'exploracion') AND tournament_id IN
//     (SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7d%');
//   DELETE FROM app_user WHERE username LIKE 'smoke_official_%' OR email = 'smoke_official_curator@example.test';
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id
//     WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7d%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7d%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-official-tournaments.ts
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, editorialAction, officialTournamentDeletion, tournament, userList, userRole } from "../src/db/schema";
import { DEFAULT_TOURNAMENT_FILTERS } from "../src/lib/tournaments/listing";
import { CURATOR_USERNAME } from "../src/services/discovery/constants";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000b7d";
const CURATOR_EMAIL = "smoke_official_curator@example.test";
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
  const [official, brackets, tournaments, listing, recompute, play] = await Promise.all([
    import("../src/services/laminas/official"),
    import("../src/services/laminas/brackets"),
    import("../src/services/tournaments/tournaments"),
    import("../src/services/tournaments/listing"),
    import("../src/services/tournaments/recompute"),
    import("../src/services/play/play"),
  ]);
  return { official, brackets, tournaments, listing, recompute, play };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_official_${label}_${suffix}`, email: `smoke_official_${label}_${suffix}@example.test` });

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  // El rastro editorial restringe el borrado de su autor y es de los cuadros oficiales de prueba (los de la cuenta curadora cuyos
  // torneos tienen participantes sintéticos): se borran primero, y con ellos su torneo y su rastro en cascada.
  await db.execute(sql`
    DELETE FROM user_list WHERE kind = 'bracket' AND id IN (
      SELECT t.origin_list_id FROM tournament t JOIN tournament_entry e ON e.tournament_id = t.id JOIN artist a ON a.id = e.artist_id
      WHERE a.mbid::text LIKE ${`${MBID_PREFIX}%`}
    ) AND owner_id IN (SELECT id FROM app_user WHERE username = ${CURATOR_USERNAME})`);
  // El registro de borrados restringe el borrado de su autor (add-official-tournament-delete).
  await db.execute(sql`DELETE FROM official_tournament_deletion WHERE actor_id IN (SELECT id FROM app_user WHERE username LIKE 'smoke_official_%')`);
  await db.delete(appUser).where(like(appUser.username, "smoke_official_%"));
  // La cuenta curadora solo se borra si la creó el script (su correo es el del script): en la BD real ya existe con otro.
  await db.delete(appUser).where(eq(appUser.email, CURATOR_EMAIL));
  await db.execute(sql`
    DELETE FROM tournament WHERE id IN (
      SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id WHERE a.mbid::text LIKE ${`${MBID_PREFIX}%`}
    )`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "official-tournaments",
  cleanup,
  async run({ check }) {
    const { official, brackets, tournaments, listing, recompute, play } = await loadServices();
    const [admin, plain, leo, mia] = ["admin", "plain", "leo", "mia"].map(newUser) as [
      ReturnType<typeof newUser>,
      ReturnType<typeof newUser>,
      ReturnType<typeof newUser>,
      ReturnType<typeof newUser>,
    ];
    await db.insert(appUser).values([admin, plain, leo, mia]);
    await db.insert(userRole).values({ userId: admin.id, role: "admin" });
    const [existing] = await db.select({ id: appUser.id }).from(appUser).where(eq(appUser.username, CURATOR_USERNAME));
    const curatorId = existing?.id ?? (await db.insert(appUser).values({ username: CURATOR_USERNAME, email: CURATOR_EMAIL }).returning({ id: appUser.id }))[0]!.id;
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Official ${n} ${suffix}` })))
      .returning({ id: artist.id });
    const ids = artists.map((row) => row.id) as [string, string, string, string];
    const params = { title: `Oficial smoke ${suffix}`, entityType: "artist" as const, source: { type: "picked" as const, targetIds: ids } };

    // Solo quien puede publicar arma uno oficial.
    check((await errorCode(() => official.createOfficialBracket(plain.id, params))) === "ROLE_REQUIRED", "sin editorial.publish no se arma un torneo oficial");
    const created = await official.createOfficialBracket(admin.id, params);
    check(created.official && created.audience === "private" && created.items.length === 4, "el admin lo arma: es oficial, nace privado y trae sus participantes");
    check(!created.withdrawn, "recién armado no está retirado: nunca se publicó");
    const tournamentId = created.tournamentId;
    const [owner] = await db.execute<{ owner_id: string }>(sql`SELECT owner_id FROM user_list WHERE id = ${created.id}`);
    check(owner?.owner_id === curatorId, "el dueño del cuadro es la cuenta curadora, no el admin");
    check(
      created.items.every((item, index) => item.target.id === ids[index]),
      "se siembra con el orden elegido (la cuenta curadora no tiene notas ni se leen las del admin)",
    );
    const audit = async () => (await db.select({ action: editorialAction.action, actor: editorialAction.actorId }).from(editorialAction).where(eq(editorialAction.listId, created.id)).orderBy(editorialAction.createdAt));
    check((await audit()).some((row) => row.action === "create" && row.actor === admin.id), "la creación deja su rastro con quién la hizo");

    // Sin publicar: sin página, sin lista, sin juego; solo el admin lo abre y lo edita.
    check(!(await tournaments.tournamentHasPage(tournamentId)), "sin publicar no tiene página");
    check((await tournaments.getTournamentPage(tournamentId, null)) === null, "la página de un torneo sin publicar no abre");
    check((await errorCode(() => tournaments.playTournament(leo.id, tournamentId, { title: "x" }))) === "TOURNAMENT_NOT_FOUND", "nadie lo juega sin publicar");
    check((await official.actingBracketOwner(admin.id, created.id)) === curatorId, "el admin actúa en nombre de la cuenta curadora");
    check((await official.actingBracketOwner(plain.id, created.id)) === plain.id, "quien no puede publicar no hereda el cuadro (queda 404)");
    check((await errorCode(() => brackets.getOwnedBracket(created.id, plain.id))) === "LAMINA_NOT_FOUND", "otra persona no abre el cuadro oficial sin publicar");
    const reseeded = await brackets.setBracketSeeds(created.id, curatorId, [...created.items].reverse().map((item) => item.id));
    check(reseeded.items[0]?.target.id === ids[3], "el admin cambia la siembra antes de publicar");
    check((await errorCode(() => brackets.updateBracket(created.id, curatorId, { audience: "public" }))) === "VALIDATION_ERROR", "la audiencia no se cambia por la vía normal: solo publicar");
    check((await errorCode(() => official.publishOfficialBracket(plain.id, created.id))) === "ROLE_REQUIRED", "sin permiso no se publica");
    check((await official.listOfficialBrackets()).find((row) => row.id === created.id)?.state === "draft", "en /admin aparece sin publicar, con su autor");

    // Publicar: página, lista con marca y «Arma la tuya».
    const published = await official.publishOfficialBracket(admin.id, created.id);
    check(published.audience === "public", "publicar lo hace público");
    check(await tournaments.tournamentHasPage(tournamentId), "publicado tiene página");
    const page = await tournaments.getTournamentPage(tournamentId, null);
    check(page?.official === true && page.entries.length === 4, "la página lo marca como oficial");
    check(page?.brackets.every((bracket) => bracket.id !== created.id) === true, "el cuadro oficial no sale entre los cuadros de quienes lo jugaron");
    check(!published.withdrawn, "publicado no está retirado");
    const filters = { ...DEFAULT_TOURNAMENT_FILTERS, q: suffix };
    const row = (await listing.listTournaments({ filters, view: "brackets", page: 1, viewerId: null })).items.find((item) => item.id === tournamentId);
    check(row?.official === true, "sale en la lista con la marca de oficial");
    // Destacado (add-official-tournament-highlight): recién publicado, lo ve quien no lo jugó y también la portada.
    check((await play.findOfficialFeatured(plain.id))?.id === tournamentId, "recién publicado, se destaca a quien no lo ha jugado");
    check((await play.findOfficialFeatured(null))?.id === tournamentId, "sin sesión también se destaca el oficial más reciente");
    const featuredBracket = await play.getFeaturedBracket(plain.id);
    check(featuredBracket?.id === tournamentId && featuredBracket.official && !featuredBracket.played, "la zona destacada de la portada lo prioriza y lo marca como oficial");
    const leoPlay = await tournaments.playTournament(leo.id, tournamentId, { title: params.title });
    check((await play.findOfficialFeatured(leo.id))?.id !== tournamentId, "quien ya lo jugó no lo ve destacado");
    check(!leoPlay.existing && leoPlay.bracket.audience === "followers" && leoPlay.bracket.official === false, "cualquiera lo juega con «Arma la tuya»: su propio cuadro, suyo y, sin preferencia, para seguidores");
    const miaPlay = await tournaments.playTournament(mia.id, tournamentId, { title: params.title });
    const itemOf = (bracket: { items: Array<{ id: string; target: { id: string } }> }, artistId: string) => bracket.items.find((entry) => entry.target.id === artistId)!.id;
    for (const [play, owner] of [[leoPlay.bracket, leo.id], [miaPlay.bracket, mia.id]] as const) {
      const [a, b] = [play.items[0]!.target.id, play.items[1]!.target.id];
      const champion = await brackets.setBracketPicks(play.id, owner, [
        { round: 1, slot: 0, winner: itemOf(play, a) },
        { round: 1, slot: 1, winner: itemOf(play, b) },
        { round: 2, slot: 0, winner: itemOf(play, a) },
      ]);
      check(champion.picks.length === 3, "cada quien elige a mano y tiene su propio campeón");
    }
    await recompute.recomputeTournament(tournamentId);
    const [counted] = await db.select({ plays: tournament.plays }).from(tournament).where(eq(tournament.id, tournamentId));
    check(counted?.plays === 2, "las jugadas son las de quienes lo jugaron: el cuadro original no cuenta");

    // Vence a los 30 días de publicado: deja de destacarse, pero sigue en la lista.
    await db.execute(sql`UPDATE editorial_action SET created_at = now() - interval '45 days' WHERE list_id = ${created.id} AND action = 'publish'`);
    check((await play.findOfficialFeatured(plain.id))?.id !== tournamentId, "publicado hace 45 días, ya no se destaca");
    check((await play.getFeaturedBracket(plain.id))?.official !== true, "tampoco en la zona destacada de la portada");
    check(await tournaments.tournamentHasPage(tournamentId), "vencido el destaque, el torneo sigue con página");
    await db.execute(sql`UPDATE editorial_action SET created_at = now() - interval '29 days' WHERE list_id = ${created.id} AND action = 'publish'`);
    check((await play.findOfficialFeatured(plain.id))?.id === tournamentId, "publicado hace 29 días, aún se destaca");
    // Se devuelve a ahora para que el rastro siga en orden.
    await db.execute(sql`UPDATE editorial_action SET created_at = now() WHERE list_id = ${created.id} AND action = 'publish'`);

    // Retirar: se cierra aunque otros tengan su cuadro público.
    await brackets.updateBracket(leoPlay.bracket.id, leo.id, { audience: "public" });
    const withdrawn = await official.withdrawOfficialBracket(admin.id, created.id);
    check(withdrawn.withdrawn && withdrawn.audience === "private", "retirado, el cuadro lo dice: privado después de haberse publicado");
    check((await official.listOfficialBrackets()).find((entry) => entry.id === created.id)?.state === "withdrawn", "en /admin aparece retirado");
    check(!(await tournaments.tournamentHasPage(tournamentId)), "retirado, el torneo no tiene página aunque Leo haya publicado su cuadro");
    check((await tournaments.getTournamentPage(tournamentId, null)) === null, "la página de un torneo retirado no abre");
    check(
      (await listing.listTournaments({ filters, view: "brackets", page: 1, viewerId: null })).items.every((item) => item.id !== tournamentId),
      "retirado, sale de la lista",
    );
    check(
      (await errorCode(() => tournaments.playTournament(plain.id, tournamentId, { title: params.title, fromBracketId: leoPlay.bracket.id }))) === "TOURNAMENT_NOT_FOUND",
      "retirado, tampoco se juega desde el cuadro público de otra persona",
    );
    check((await play.findOfficialFeatured(plain.id))?.id !== tournamentId, "retirado, deja de destacarse de inmediato");
    check((await brackets.getOwnedBracket(leoPlay.bracket.id, leo.id)).picks.length === 3, "los cuadros de quienes lo jugaron quedan intactos");

    // Vuelve a publicarse.
    await official.publishOfficialBracket(admin.id, created.id);
    check(await tournaments.tournamentHasPage(tournamentId), "al volver a publicarlo, la página vuelve");
    check((await play.findOfficialFeatured(plain.id))?.id === tournamentId, "al volver a publicarlo, vuelve a destacarse con su fecha nueva");
    const actions = (await audit()).map((entry) => entry.action);
    check(JSON.stringify(actions) === JSON.stringify(["create", "publish", "withdraw", "publish"]), "cada acción dejó su rastro, en orden");
    check((await official.listOfficialBrackets()).find((entry) => entry.id === created.id)?.state === "published", "en /admin vuelve a figurar publicado");

    // Borrar (add-official-tournament-delete): solo no publicado y sin cuadros ajenos.
    check((await errorCode(() => official.deleteOfficialBracket(plain.id, created.id))) === "ROLE_REQUIRED", "sin permiso no se borra");
    check((await errorCode(() => official.deleteOfficialBracket(admin.id, created.id))) === "OFFICIAL_TOURNAMENT_PUBLISHED", "publicado no se borra: se retira primero");
    await official.withdrawOfficialBracket(admin.id, created.id);
    check((await errorCode(() => official.deleteOfficialBracket(admin.id, created.id))) === "OFFICIAL_TOURNAMENT_PLAYED", "retirado pero jugado no se borra (los cuadros de otras personas)");
    check(
      (await official.listOfficialBrackets()).find((entry) => entry.id === created.id)?.players === 2,
      "en /admin cuenta a quienes tienen su cuadro, también el privado sin votos (el dato que impide borrarlo)",
    );
    check(
      (await db.select({ id: userList.id }).from(userList).where(eq(userList.id, created.id))).length === 1 &&
        (await db.select({ id: tournament.id }).from(tournament).where(eq(tournament.id, tournamentId))).length === 1,
      "el rechazo no tocó el cuadro oficial ni el torneo",
    );
    check((await errorCode(() => official.deleteOfficialBracket(admin.id, leoPlay.bracket.id))) === "LAMINA_NOT_FOUND", "no sirve para borrar el cuadro de otra persona");
    check((await db.select({ id: userList.id }).from(userList).where(eq(userList.id, leoPlay.bracket.id))).length === 1, "el cuadro de Leo sigue ahí");
    check((await db.select().from(officialTournamentDeletion).where(eq(officialTournamentDeletion.actorId, admin.id))).length === 0, "los rechazos no dejan registro de borrado");

    // Un borrador nunca jugado se borra del todo, con su registro.
    const draft = await official.createOfficialBracket(admin.id, { ...params, title: `Borrador smoke ${suffix}` });
    const draftTournamentId = draft.tournamentId;
    check((await official.listOfficialBrackets()).find((entry) => entry.id === draft.id)?.players === 0, "un borrador nuevo no tiene a nadie: se puede borrar");
    await official.deleteOfficialBracket(admin.id, draft.id);
    check((await db.select({ id: userList.id }).from(userList).where(eq(userList.id, draft.id))).length === 0, "el borrador se borró");
    check((await db.select({ id: tournament.id }).from(tournament).where(eq(tournament.id, draftTournamentId))).length === 0, "su torneo también");
    const logged = await db.select().from(officialTournamentDeletion).where(eq(officialTournamentDeletion.actorId, admin.id));
    check(logged.length === 1 && logged[0]!.title === `Borrador smoke ${suffix}` && logged[0]!.entityType === "artist" && logged[0]!.size === 4, "queda quién lo borró, cuándo y qué era");
    check((await official.listOfficialBrackets()).every((entry) => entry.id !== draft.id), "ya no figura en /admin");
    check((await errorCode(() => official.deleteOfficialBracket(admin.id, draft.id))) === "LAMINA_NOT_FOUND", "borrarlo de nuevo responde que no existe");

    // Un torneo retirado que nunca se jugó también se borra.
    const spare = await official.createOfficialBracket(admin.id, { ...params, title: `Retirado smoke ${suffix}` });
    await official.publishOfficialBracket(admin.id, spare.id);
    await official.withdrawOfficialBracket(admin.id, spare.id);
    await official.deleteOfficialBracket(admin.id, spare.id);
    check((await db.select({ id: tournament.id }).from(tournament).where(eq(tournament.id, spare.tournamentId))).length === 0, "un retirado sin jugadas se borra");
  },
});
