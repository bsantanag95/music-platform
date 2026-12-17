// Smoke test del cambio add-tournament-listen-links contra Postgres REAL: la migración 0121 (`listen_link`, sus CHECK y su índice), quién
// edita los enlaces «Escuchar» de un cuadro, una liga y un torneo en vivo, qué se acepta, que «Arma la tuya» y la temporada siguiente los
// conservan, que un duelo directo no los lleva, y reportar, retirar y restaurar.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-0000000018a*`) y usuarios `smoke_listen_*`, y los borra al terminar
// (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM moderation_action WHERE actor_id IN (SELECT id FROM app_user WHERE username LIKE 'smoke_listen_%');
//   DELETE FROM app_user WHERE username LIKE 'smoke_listen_%';
//   DELETE FROM league WHERE title LIKE 'Liga escuchar smoke %';
//   DELETE FROM live_tournament WHERE title LIKE 'En vivo escuchar smoke %';
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id
//     WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-0000000018a%');
//   DELETE FROM duel WHERE a_artist_id IN (SELECT id FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000018a%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000018a%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-listen-links.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import {
  appUser,
  artist,
  contentReport,
  duel,
  league,
  leagueDivision,
  leagueMatch,
  leagueSeason,
  listenLink,
  liveTournament,
  moderationAction,
  tournament,
  tournamentEntry,
  userRole,
} from "../src/db/schema";
import { pgConstraintName } from "../src/db/errors";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-0000000018a";
const suffix = randomUUID().slice(0, 8);
const VIDEO = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const ARTIST_PAGE = "https://open.spotify.com/artist/7w29UYBi0qsHi5RTcv3lmA";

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
  const [links, brackets, leagues, live, duels, moderation, queue] = await Promise.all([
    import("../src/services/listen-links/manage"),
    import("../src/services/laminas/brackets"),
    import("../src/services/leagues/leagues"),
    import("../src/services/live/live"),
    import("../src/services/duels/duels"),
    import("../src/services/moderation"),
    import("../src/services/moderation-queries"),
  ]);
  return { links, brackets, leagues, live, duels, moderation, queue };
}

const newUser = (label: string) => ({
  id: randomUUID(),
  username: `smoke_listen_${label}_${suffix}`,
  email: `smoke_listen_${label}_${suffix}@example.test`,
  // Crear un torneo en vivo exige 30 días de antigüedad.
  createdAt: new Date(Date.now() - 60 * 24 * 60 * 60_000),
});

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function brokenConstraint(values: typeof listenLink.$inferInsert): Promise<string | undefined> {
  try {
    await db.insert(listenLink).values(values);
    return undefined;
  } catch (error) {
    return pgConstraintName(error);
  }
}

async function cleanup() {
  const smokeUsers = db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_listen_%"));
  const smokeArtists = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  // La auditoría de moderación impide borrar a quien moderó: va primero.
  await db.delete(moderationAction).where(inArray(moderationAction.actorId, smokeUsers));
  await db.delete(appUser).where(like(appUser.username, "smoke_listen_%"));
  // Los torneos en cascada (con sus enlaces); después los duelos y al final los artistas.
  await db.delete(league).where(like(league.title, "Liga escuchar smoke %"));
  await db.delete(liveTournament).where(like(liveTournament.title, "En vivo escuchar smoke %"));
  await db
    .delete(tournament)
    .where(inArray(tournament.id, db.select({ id: tournamentEntry.tournamentId }).from(tournamentEntry).where(inArray(tournamentEntry.artistId, smokeArtists))));
  await db.delete(duel).where(inArray(duel.aArtistId, smokeArtists));
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "listen-links",
  cleanup,
  async run({ check }) {
    const { links, brackets, leagues, live, duels, moderation, queue } = await loadServices();
    const owner = newUser("owner");
    const other = newUser("other");
    const third = newUser("third");
    const mod = newUser("mod");
    await db.insert(appUser).values([owner, other, third, mod]);
    await db.insert(userRole).values({ userId: mod.id, role: "moderator" });
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Listen ${n} ${suffix}` })))
      .returning({ id: artist.id });
    const ids = artists.map((row) => row.id) as [string, string, string, string];
    const rowsOf = (containerId: string) => db.select().from(listenLink).where(eq(listenLink.containerRef, containerId));

    // Cuadro: solo su creador edita; «Arma la tuya» los ve y no los edita.
    const original = await brackets.createBracket(owner.id, { title: "Escuchar smoke", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids } });
    const onBracket = { container: "tournament" as const, id: original.tournamentId, targetId: ids[0] };
    check(original.editsListenLinks && original.items.every((item) => item.listen === null), "un cuadro nace sin enlaces y su creador los edita");
    const set = await links.setListenLink(owner.id, { ...onBracket, url: "https://youtu.be/dQw4w9WgXcQ?si=seguimiento&t=3" });
    check(set.link?.url === VIDEO && !set.link.hidden, "guarda el identificador: la dirección sale limpia");
    const copy = (await brackets.joinTournament(other.id, original.tournamentId, "Escuchar smoke")).bracket;
    check(
      copy.items.find((item) => item.target.id === ids[0])?.listen?.url === VIDEO && !copy.editsListenLinks,
      "«Arma la tuya» ve el enlace del creador y no lo edita",
    );
    check((await errorCode(() => links.listListenLinks(other.id, "tournament", original.tournamentId))) === "PERMISSION_DENIED", "quien no creó el torneo no abre el editor");
    check((await errorCode(() => links.setListenLink(other.id, { ...onBracket, url: null }))) === "PERMISSION_DENIED", "ni cambia un enlace");
    check((await errorCode(() => links.setListenLink(owner.id, { ...onBracket, targetId: randomUUID(), url: VIDEO }))) === "INVALID_TARGET", "solo participantes del torneo");
    check((await errorCode(() => links.setListenLink(owner.id, { ...onBracket, id: randomUUID(), url: VIDEO }))) === "INVALID_TARGET", "un torneo que no existe es 404");
    check((await errorCode(() => links.setListenLink(owner.id, { ...onBracket, url: "https://example.com/watch?v=dQw4w9WgXcQ" }))) === "LISTEN_LINK_NOT_ALLOWED", "otro sitio se rechaza");
    const kept = await links.listListenLinks(owner.id, "tournament", original.tournamentId);
    check(kept.items.length === 4 && kept.items.filter((item) => item.link).length === 1 && kept.items[0]!.link?.url === VIDEO, "un rechazo conserva lo que había");

    // Cambiar y quitar sin reportes no deja rastro; el mismo enlace dos veces no crea otra fila.
    await links.setListenLink(owner.id, { ...onBracket, url: ARTIST_PAGE });
    const [changed] = await rowsOf(original.tournamentId);
    await links.setListenLink(owner.id, { ...onBracket, url: ARTIST_PAGE });
    const same = await rowsOf(original.tournamentId);
    check(same.length === 1 && same[0]!.id === changed!.id && same[0]!.mediaType === "artist", "cambiar deja una sola fila y repetir no la toca");
    await Promise.all([links.setListenLink(owner.id, { ...onBracket, url: VIDEO }), links.setListenLink(owner.id, { ...onBracket, url: ARTIST_PAGE })]);
    check((await rowsOf(original.tournamentId)).length === 1, "dos guardados a la vez dejan uno");
    await links.setListenLink(owner.id, { ...onBracket, url: null });
    check((await rowsOf(original.tournamentId)).length === 0, "quitarlo lo borra");

    // Liga: en el duelo del partido, del lado que toca, y en la temporada siguiente.
    const { id: leagueId } = await leagues.createLeague(owner.id, { title: `Liga escuchar smoke ${suffix}`, entityType: "artist", cadence: "daily", promotionSpots: 1, divisions: [ids] });
    await links.setListenLink(owner.id, { container: "league", id: leagueId, targetId: ids[1], url: VIDEO });
    const leagueDuels = async (season: number) => {
      const rows = await db
        .select({ id: leagueMatch.duelId })
        .from(leagueMatch)
        .innerJoin(leagueDivision, eq(leagueDivision.id, leagueMatch.divisionId))
        .innerJoin(leagueSeason, eq(leagueSeason.id, leagueDivision.seasonId))
        .where(and(eq(leagueSeason.leagueId, leagueId), eq(leagueSeason.number, season)));
      return duels.getDuels(rows.map((row) => row.id));
    };
    const onlyOnItsSide = (list: Awaited<ReturnType<typeof leagueDuels>>) =>
      list.length === 6 && list.every((view) => (["a", "b"] as const).every((side) => (view.listen[side]?.url === VIDEO) === (view[side].id === ids[1])));
    check(onlyOnItsSide(await leagueDuels(1)), "el enlace sale en los partidos de su participante, de su lado");
    await db.update(leagueSeason).set({ status: "finished" }).where(eq(leagueSeason.leagueId, leagueId));
    await leagues.startNextSeason(owner.id, leagueId);
    check(onlyOnItsSide(await leagueDuels(2)), "y sigue en la temporada siguiente");
    const direct = await duels.createDuel(other.id, { entityType: "artist", first: ids[0], second: ids[1] });
    const directView = await duels.getDuel(direct.id);
    check(directView?.listen.a === null && directView.listen.b === null, "el duelo directo del mismo par no lleva enlaces");
    const listed = await links.listListenLinks(owner.id, "league", leagueId);
    check(listed.items.length === 4, "el editor de una liga de dos temporadas no repite participantes");

    // En vivo: en la página y en el duelo del cruce.
    const { id: liveId } = await live.createLive(owner.id, { title: `En vivo escuchar smoke ${suffix}`, entityType: "artist", roundLength: "hour", startsAt: null, entries: ids });
    const onLive = { container: "live" as const, id: liveId, targetId: ids[0] };
    const { link } = await links.setListenLink(owner.id, { ...onLive, url: VIDEO });
    const liveSide = async () => {
      const page = await live.getLivePage(liveId, null);
      return page!.matches.flatMap((match) => match.sides).find((side) => side.entry.id === ids[0]);
    };
    check((await liveSide())?.listen?.url === VIDEO, "el cruce en vivo lleva el enlace de su lado");

    // Moderación.
    const report = () => moderation.reportContent(other.id, { listenLinkId: link!.id }, "Es otra canción");
    check((await report()) !== null && (await report()) === null, "un solo reporte abierto por persona y enlace");
    const reported = async () =>
      (await queue.listModerationReports({ status: "pending", targetType: "listen-link", page: 1, pageSize: 50 })).reports.find((item) => item.listenLink?.id === link!.id);
    const queued = await reported();
    check(
      queued?.targetType === "listen-link" && queued.listenLink?.url === VIDEO && queued.listenLink.tournament.href === `/live/${liveId}` && queued.listenLink.targetName.startsWith("Smoke Listen 1"),
      "la cola dice qué enlace, de quién y en qué torneo",
    );
    check((await errorCode(() => moderation.hideListenLink(owner.id, link!.id, "No"))) !== null, "sin permiso no se retira");
    await moderation.hideListenLink(mod.id, link!.id, "Es otra canción");
    check((await liveSide())?.listen === null && (await reported()) === undefined, "retirado, nadie lo ve y su reporte queda resuelto");
    check((await links.listListenLinks(owner.id, "live", liveId)).items[0]!.link?.hidden === true, "su creador ve que lo retiraron");
    check((await errorCode(() => links.setListenLink(owner.id, { ...onLive, url: "https://youtu.be/dQw4w9WgXcQ" }))) === "LISTEN_LINK_REMOVED", "el mismo contenido no se vuelve a poner");
    await links.setListenLink(owner.id, { ...onLive, url: ARTIST_PAGE });
    check((await liveSide())?.listen?.url === ARTIST_PAGE, "otro sí");
    check((await errorCode(() => links.setListenLink(owner.id, { ...onLive, url: VIDEO }))) === "LISTEN_LINK_REMOVED", "el retirado sigue vetado tras cambiarlo");
    check((await errorCode(() => moderation.reportContent(third.id, { listenLinkId: link!.id }, "Tarde"))) === "LISTEN_LINK_NOT_FOUND", "un enlace que ya no está no se reporta");
    await moderation.restoreListenLink(mod.id, link!.id, "Era correcto");
    check((await liveSide())?.listen?.url === ARTIST_PAGE, "restaurar uno ya reemplazado no pisa el vigente");
    await links.setListenLink(owner.id, { ...onLive, url: VIDEO });
    check((await liveSide())?.listen?.url === VIDEO, "y deja volver a ponerlo");
    const audited = await db.select().from(moderationAction).where(eq(moderationAction.listenLinkId, link!.id));
    check(audited.length === 2, "retirar y restaurar quedan registrados");
    // Uno reportado no se borra al cambiarlo: el reporte sigue apuntando a él.
    const [current] = (await rowsOf(liveId)).filter((row) => row.removedAt === null);
    await moderation.reportContent(third.id, { listenLinkId: current!.id }, "Otro motivo");
    await links.setListenLink(owner.id, { ...onLive, url: null });
    const [open] = await db.select().from(contentReport).where(and(eq(contentReport.listenLinkId, current!.id), eq(contentReport.status, "pending")));
    check(open !== undefined, "quitar un enlace reportado conserva su reporte");

    // La base no admite lo que el código no sabría abrir.
    const base = { leagueId, artistId: ids[2], provider: "youtube" as const, mediaType: "video" as const, mediaId: "dQw4w9WgXcQ" };
    check((await brokenConstraint({ ...base, mediaId: "../../evil" })) === "chk_listen_link_media", "CHECK de la forma del identificador");
    check((await brokenConstraint({ ...base, liveTournamentId: liveId })) === "chk_listen_link_container", "CHECK de un solo torneo");
    check((await brokenConstraint({ ...base, artistId: undefined })) === "chk_listen_link_entity", "CHECK de un solo participante");

    // Borrar la cuenta: la liga y sus enlaces quedan; nadie los edita.
    await db.delete(appUser).where(eq(appUser.id, owner.id));
    check((await rowsOf(leagueId)).length === 1, "al borrar la cuenta del creador, los enlaces de la liga quedan");
    check((await errorCode(() => links.listListenLinks(other.id, "league", leagueId))) === "PERMISSION_DENIED", "y nadie los edita");
  },
});
