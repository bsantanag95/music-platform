// Smoke test del cambio add-tournaments-phase1 (tramo A, duelos) contra Postgres REAL: la migración 0112, la forma canónica del par
// y su índice único (orden invertido y dos creaciones simultáneas), el voto único por cuenta (cambiar y retirar), el reparto solo para
// quien votó, los comentarios del duelo con el lado votado del autor (y su respuesta), la dirección propia del comentario y el borrado
// de una cuenta (votos fuera, duelo sin creador).
// Escribe artistas y grabaciones sintéticos (MBID `5e0ce000-0000-4000-8000-00000000d0e*`) y usuarios `smoke_duel_*`, y los borra al terminar (también si
// falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_duel_%';
//   DELETE FROM duel WHERE a_ref IN (SELECT id FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000d0e%');
//   DELETE FROM duel WHERE a_ref IN (SELECT id FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000d0e%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000d0e%';
//   DELETE FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000d0e%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-duels.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, inArray, like, or, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, comment, duel, duelSkip, duelVote, recording } from "../src/db/schema";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000d0e";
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
  const [duels, social, rateLimit] = await Promise.all([
    import("../src/services/duels/duels"),
    import("../src/services/social"),
    import("../src/services/auth/rate-limit"),
  ]);
  return { duels, social, rateLimit };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_duel_${label}_${suffix}`, email: `smoke_duel_${label}_${suffix}@example.test` });

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  const users = await db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_duel_%"));
  // Usuarios primero: la cascada borra sus votos y comentarios (los comentarios bloquean borrar el duelo).
  await db.delete(appUser).where(like(appUser.username, "smoke_duel_%"));
  const artists = await db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  const recordings = await db.select({ id: recording.id }).from(recording).where(sql`${recording.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  const ids = [...artists, ...recordings].map((row) => row.id);
  if (ids.length > 0) {
    const duelIds = (await db.select({ id: duel.id }).from(duel).where(or(inArray(duel.aRef, ids), inArray(duel.bRef, ids)))).map((row) => row.id);
    if (duelIds.length > 0) {
      await db.delete(comment).where(inArray(comment.duelId, duelIds));
      await db.delete(duel).where(inArray(duel.id, duelIds));
    }
    await db.delete(artist).where(inArray(artist.id, ids));
    await db.delete(recording).where(inArray(recording.id, ids));
  }
  const { rateLimit } = await loadServices();
  await rateLimit.clearAuthAttempts(users.flatMap((user) => [`duel-create:user:${user.id}`, `duel-vote:user:${user.id}`, `duel-comment:user:${user.id}`]));
}

void runSmoke({
  name: "duels",
  cleanup,
  async run({ check }) {
    const { duels, social } = await loadServices();
    const ana = newUser("ana");
    const bea = newUser("bea");
    await db.insert(appUser).values([ana, bea]);
    const [x, y, z] = await db
      .insert(artist)
      .values([1, 2, 3].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Duel ${n} ${suffix}` })))
      .returning({ id: artist.id, name: artist.name });
    if (!x || !y || !z) throw new Error("no se crearon los artistas sintéticos");

    // Crear y unicidad del par.
    const first = await duels.createDuel(ana.id, { entityType: "artist", first: y.id, second: x.id });
    check(first.created, "crea el duelo nuevo");
    const again = await duels.createDuel(bea.id, { entityType: "artist", first: x.id, second: y.id });
    check(again.id === first.id && !again.created, "el par en el otro orden devuelve el mismo duelo");
    const [stored] = await db.select().from(duel).where(eq(duel.id, first.id));
    check(Boolean(stored && stored.aRef! < stored.bRef!), "se guarda en forma canónica (a_ref < b_ref)");

    const [r1, r2] = await Promise.all([
      duels.createDuel(ana.id, { entityType: "artist", first: x.id, second: z.id }),
      duels.createDuel(bea.id, { entityType: "artist", first: z.id, second: x.id }),
    ]);
    check(r1.id === r2.id && r1.created !== r2.created, "dos creaciones simultáneas dejan un solo duelo");

    check((await errorCode(() => duels.createDuel(ana.id, { entityType: "artist", first: x.id, second: x.id }))) === "VALIDATION_ERROR", "rechaza la misma entidad dos veces");
    check((await errorCode(() => duels.createDuel(ana.id, { entityType: "release-group", first: x.id, second: y.id }))) === "INVALID_TARGET", "rechaza un tipo que no corresponde");

    // Canciones: la carátula sale de un disco que contiene la grabación (subconsulta correlacionada).
    const [s1, s2] = await db
      .insert(recording)
      .values([4, 5].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, title: `Smoke Duel Song ${n} ${suffix}` })))
      .returning({ id: recording.id });
    if (!s1 || !s2) throw new Error("no se crearon las grabaciones sintéticas");
    const candidate = await duels.getDuelCandidate("recording", s1.id);
    check(candidate?.id === s1.id && candidate.imageUrl === null, "el lado fijado de un duelo de canciones se resuelve");
    const songDuel = await duels.createDuel(ana.id, { entityType: "recording", first: s1.id, second: s2.id });
    const songView = await duels.getDuel(songDuel.id, ana.id);
    check(songView?.entityType === "recording" && songView.totalVotes === 0, "un duelo de canciones se lee");

    // Votar: reparto solo para quien votó.
    const before = await duels.getDuel(first.id, bea.id);
    check(before?.totalVotes === 0 && before.results === null, "sin votos ni voto propio no hay reparto");
    await duels.castDuelVote(first.id, ana.id, "a");
    const forBea = await duels.getDuel(first.id, bea.id);
    check(forBea?.totalVotes === 1 && forBea.results === null && forBea.viewerSide === null, "quien no votó ve el total, no el reparto");
    const forAna = await duels.getDuel(first.id, ana.id);
    check(forAna?.viewerSide === "a" && forAna.results?.a.percent === 100, "quien votó ve el reparto");
    const changed = await duels.castDuelVote(first.id, ana.id, "b");
    check(changed.totalVotes === 1 && changed.viewerSide === "b", "cambiar el voto no suma un segundo voto");
    const [{ count }] = (await db.select({ count: sql<number>`count(*)::int` }).from(duelVote).where(eq(duelVote.duelId, first.id))) as [{ count: number }];
    check(count === 1, "una sola fila de voto por cuenta y duelo");

    // Comentarios del duelo.
    const target = await social.resolveDuelCommentTarget(first.id);
    const created = await social.createComment(target, ana.id, "Gana el de abajo");
    check(created.authorDuelSide === "b", "el comentario nuevo trae el lado votado por su autor");
    const reply = await social.createReply(created.id, bea.id, "No estoy de acuerdo");
    check(reply.authorDuelSide === null, "la respuesta de quien no votó no trae lado");
    const ownReply = await social.createReply(created.id, ana.id, "Lo sostengo");
    check(ownReply.authorDuelSide === "b", "la respuesta de quien votó trae su lado (por la raíz del hilo)");
    const listed = await social.listComments(target, 1, 20, null);
    check(listed.total === 1 && listed.comments[0]?.authorDuelSide === "b", "el listado trae el lado votado del autor");
    check((await errorCode(() => social.createComment(target, ana.id, "con tema", "start"))) === "INVALID_TOPIC", "los duelos no tienen temas");
    const replies = await social.listReplies(created.id, 1, 20, null);
    check(replies.comments.length === 2, "las respuestas quedan en el hilo del duelo");
    const permalink = await social.getCommentPermalink(created.id, null);
    check(permalink?.object.type === "duel" && permalink.object.href === `/duels/${first.id}` && permalink.object.title.includes(" vs "), "la dirección propia del comentario lleva al duelo");

    // «No conozco a ninguno» (redesign-tournaments-home-phase1): se guarda una vez, no vota y votar lo deja sin efecto.
    const offered = async () => (await duels.listPopularDuelIds(500, { unvotedBy: bea.id })).includes(first.id);
    const skips = async () => (await db.select().from(duelSkip).where(eq(duelSkip.userId, bea.id))).length;
    check(await offered(), "un duelo sin votar se ofrece");
    await duels.skipDuel(first.id, bea.id);
    await duels.skipDuel(first.id, bea.id);
    check((await skips()) === 1 && !(await offered()), "descartarlo dos veces deja un solo descarte y ya no se ofrece");
    check((await duels.getDuel(first.id, bea.id))?.viewerSide === null, "descartar no es votar");
    check((await duels.listPopularDuelIds(500, { viewerId: bea.id })).includes(first.id), "sigue en el listado de enfrentamientos");
    await duels.castDuelVote(first.id, bea.id, "a");
    check((await skips()) === 0, "votarlo borra el descarte");
    await duels.withdrawDuelVote(first.id, bea.id);
    check(await offered(), "y, al retirar el voto, vuelve a ofrecerse");
    check((await errorCode(() => duels.skipDuel(randomUUID(), bea.id))) === "DUEL_NOT_FOUND", "un duelo inexistente no se descarta");
    const pair = await duels.getDuels([r1.id, randomUUID(), first.id], ana.id);
    check(pair.map((view) => view.id).join() === [r1.id, first.id].join() && pair[1]?.viewerSide === "b", "la lectura en lote respeta el orden y omite lo que no existe");
    await duels.skipDuel(r1.id, bea.id);

    // Retirar el voto.
    const withdrawn = await duels.withdrawDuelVote(first.id, ana.id);
    check(withdrawn.totalVotes === 0 && withdrawn.results === null, "retirar el voto lo saca del total y oculta el reparto");

    // Borrado de la cuenta: votos fuera, duelo sin creador.
    await duels.castDuelVote(first.id, ana.id, "a");
    await duels.castDuelVote(first.id, bea.id, "b");
    await db.delete(appUser).where(eq(appUser.id, ana.id));
    const [afterDelete] = await db.select({ createdBy: duel.createdBy }).from(duel).where(eq(duel.id, first.id));
    check(afterDelete?.createdBy === null, "el duelo de una cuenta eliminada queda sin creador");
    const remaining = await duels.getDuel(first.id, bea.id);
    check(remaining?.totalVotes === 1 && remaining.results?.b.votes === 1, "los votos de la cuenta eliminada salen del conteo");
  },
});
