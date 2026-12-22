// Smoke test del cambio add-tournaments-phase1 (tramo B, cuadros) contra Postgres REAL: la migración 0113 (kind 'bracket', formato por
// tipo, `bracket_pick` con su FK compuesta al ítem del mismo cuadro), el ajuste del tamaño a los participantes, la siembra por las notas
// del dueño, las elecciones (ganador que no llega rechazado, cambiar una borra las que dependían), cambiar la siembra borra las
// elecciones, la visibilidad (nace privado; público se ve sin cuenta) y la imagen del cuadro sin ninguna carátula. Pases directos
// (add-bracket-byes): el tamaño sale de cuántos hay, se juega con pases directos y los participantes cambian antes de jugar.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b7a*`) y usuarios `smoke_bracket_*`, y los borra al terminar
// (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_bracket_%';
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e LEFT JOIN artist a ON a.id = e.artist_id
//     LEFT JOIN recording r ON r.id = e.recording_id WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7a%'
//     OR r.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7a%');
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7a%';
//   DELETE FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7a%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7a%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-brackets.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { countQueries } from "../src/db/query-counter";
import { bracketRounds } from "../src/lib/brackets/seed";
import { proposeSeeds } from "../src/lib/brackets/proposed-seeds";
import { previewRounds } from "../src/lib/games/preview";
import { appUser, artist, bracketPick, credit, favorite, rating, recording, release, releaseGroup, track, userList } from "../src/db/schema";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000b7a";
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
  const [brackets, share, entrants, activity, home] = await Promise.all([
    import("../src/services/laminas/brackets"),
    import("../src/services/share/targets/bracket"),
    import("../src/services/games/entrants"),
    import("../src/services/activity/community-activity"),
    import("../src/services/home/home"),
  ]);
  return { brackets, share, entrants, activity, home };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_bracket_${label}_${suffix}`, email: `smoke_bracket_${label}_${suffix}@example.test` });

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  // Usuarios primero: la cascada borra sus cuadros, ítems, elecciones y valoraciones (las valoraciones impiden borrar los artistas).
  await db.delete(appUser).where(like(appUser.username, "smoke_bracket_%"));
  // Los torneos de esos cuadros (0114) sobreviven a los cuadros y referencian el catálogo con RESTRICT: van antes que los artistas.
  await db.execute(sql`
    DELETE FROM tournament WHERE id IN (
      SELECT e.tournament_id FROM tournament_entry e
      LEFT JOIN artist a ON a.id = e.artist_id
      LEFT JOIN recording r ON r.id = e.recording_id
      WHERE a.mbid::text LIKE ${`${MBID_PREFIX}%`} OR r.mbid::text LIKE ${`${MBID_PREFIX}%`}
    )`);
  // El disco arrastra en cascada su edición, pistas y créditos; después las grabaciones y los artistas.
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(recording).where(sql`${recording.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "brackets",
  cleanup,
  async run({ check }) {
    const { brackets, share, entrants, activity, home } = await loadServices();
    const ana = newUser("ana");
    await db.insert(appUser).values([ana]);
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4, 5, 6].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Bracket ${n} ${suffix}` })))
      .returning({ id: artist.id, name: artist.name });
    const ids = artists.map((row) => row.id);
    // Ana valora mejor al sexto y al quinto: deben quedar como siembras 1 y 2.
    await db.insert(rating).values([
      { userId: ana.id, artistId: ids[5]!, stars: "5.0" },
      { userId: ana.id, artistId: ids[4]!, stars: "4.5" },
      { userId: ana.id, artistId: ids[0]!, stars: "3.0" },
    ]);

    // Seis participantes con un tope de 4 (solo scripts: la ruta no lo pasa): entran los mejor valorados.
    const created = await brackets.createBracket(ana.id, { title: "Mi cuadro", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids } });
    check(created.size === 4 && created.items.length === 4, "con un tope, entran los mejor valorados");
    check(created.audience === "private", "nace privado");
    check(created.items[0]?.target.id === ids[5] && created.items[1]?.target.id === ids[4], "la siembra sale de las notas del dueño");
    const [row] = await db.select({ kind: userList.kind, format: userList.laminaFormat }).from(userList).where(eq(userList.id, created.id));
    check(row?.kind === "bracket" && row.format === "b4", "se guarda como Lámina de tipo cuadro con su formato");
    check(
      (await errorCode(() => brackets.createBracket(ana.id, { title: "x", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids.slice(0, 3) } }))) ===
        "VALIDATION_ERROR",
      "con menos de 4 participantes se rechaza",
    );
    check(
      (await errorCode(() =>
        brackets.createBracket(ana.id, { title: "x", entityType: "artist", size: 4, source: { type: "picked", targetIds: [...ids.slice(0, 4), randomUUID()] } }),
      )) === "VALIDATION_ERROR",
      "un participante que no existe se rechaza",
    );
    check(
      (await errorCode(() => brackets.createBracket(ana.id, { title: "x", entityType: "recording", size: 4, source: { type: "picked", targetIds: ids } }))) ===
        "VALIDATION_ERROR",
      "un participante de otro tipo se rechaza",
    );

    // Elecciones: semifinales 1–4 y 2–3.
    const [s1, s2, s3, s4] = created.items.map((item) => item.id) as [string, string, string, string];
    check(
      (await errorCode(() => brackets.setBracketPicks(created.id, ana.id, [{ round: 2, slot: 0, winner: s1 }]))) === "VALIDATION_ERROR",
      "un ganador que no llega a la final se rechaza",
    );
    let played = await brackets.setBracketPicks(created.id, ana.id, [
      { round: 1, slot: 0, winner: s1 },
      { round: 1, slot: 1, winner: s3 },
      { round: 2, slot: 0, winner: s1 },
    ]);
    check(played.picks.length === 3, "el cuadro completo guarda tres elecciones");
    played = await brackets.setBracketPicks(created.id, ana.id, [{ round: 1, slot: 0, winner: s4 }]);
    check(played.picks.length === 2 && !played.picks.some((pick) => pick.round === 2), "cambiar una semifinal borra la final que dependía de ella");
    const stored = await db.select().from(bracketPick).where(eq(bracketPick.listId, created.id));
    check(stored.length === 2, "las elecciones borradas también salen de la base");

    // FK compuesta: el ganador debe ser un ítem de ESTE cuadro.
    const other = await brackets.createBracket(ana.id, { title: "Otro", entityType: "artist", size: 4, source: { type: "picked", targetIds: ids.slice(0, 4) } });
    const foreignInsert = await errorCode(() => db.insert(bracketPick).values({ listId: created.id, round: 1, slot: 0, winnerItemId: other.items[0]!.id, automatic: false }));
    check(foreignInsert !== null, "la base rechaza un ganador de otro cuadro");

    // Cambiar la siembra borra las elecciones; dejarla igual no.
    const same = await brackets.setBracketSeeds(created.id, ana.id, [s1, s2, s3, s4]);
    check(same.picks.length === 2, "guardar la misma siembra no borra nada");
    const reseeded = await brackets.setBracketSeeds(created.id, ana.id, [s2, s1, s3, s4]);
    check(reseeded.picks.length === 0 && reseeded.items[0]?.id === s2, "cambiar la siembra la guarda y borra las elecciones");

    // Visibilidad e imagen.
    check((await errorCode(() => brackets.getUserBracket(ana.username, created.id, null))) !== null, "privado: nadie sin cuenta lo ve");
    check((await share.loadBracketTarget(created.id, "es")) === null, "privado: no hay imagen anónima");
    check((await share.loadBracketTarget(created.id, "es", { owner: ana.id })) !== null, "el dueño tiene su imagen privada");
    await brackets.updateBracket(created.id, ana.id, { audience: "public" });
    const seen = await brackets.getUserBracket(ana.username, created.id, null);
    check(seen.items.every((item) => item.score === null), "público: se ve sin cuenta y sin las notas del dueño");
    const target = await share.loadBracketTarget(created.id, "es");
    check(target?.card.media.type === "typographic" && target.card.credits.length === 0, "la imagen del cuadro es solo texto");
    check(target?.card.bracket?.champion === null, "a medias, la imagen queda en juego");

    // Actividad (add-bracket-champion-activity): un cuadro público entra solo con campeón y lo nombra.
    const inActivity = async () => {
      const page = await activity.listCommunityActivity(null, null, 50, { kind: "list" });
      return page.entries.find((entry) => entry.kind === "list" && entry.list.id === created.id);
    };
    check((await inActivity()) === undefined, "actividad: un cuadro público sin elecciones no aparece");
    await brackets.setBracketPicks(created.id, ana.id, [{ round: 1, slot: 0, winner: s2 }]);
    check((await inActivity()) === undefined, "actividad: a medias tampoco");
    await brackets.setBracketPicks(created.id, ana.id, [{ round: 1, slot: 1, winner: s1 }, { round: 2, slot: 0, winner: s2 }]);
    const crowned = await inActivity();
    const [championRow] = await db.select({ name: artist.name }).from(artist).where(eq(artist.id, created.items.find((item) => item.id === s2)!.target.id));
    check(
      crowned?.kind === "list" && crowned.event === "completed" && crowned.list.laminaKind === "bracket" && crowned.list.champion === championRow?.name,
      "actividad: con campeón aparece una sola vez y nombra a quién coronó",
    );
    const own = await home.listMyRecentActivity(ana.id, null, 50);
    check(own.entries.some((entry) => entry.kind === "list" && entry.list.id === created.id && entry.event === "completed"), "actividad propia: también con campeón");
    await brackets.updateBracket(created.id, ana.id, { audience: "private" });
    check((await inActivity()) === undefined, "actividad: privado no aparece");
    await brackets.updateBracket(created.id, ana.id, { audience: "public" });
    await brackets.setBracketSeeds(created.id, ana.id, [s1, s2, s3, s4]);
    check((await inActivity()) === undefined, "actividad: volver a empezar la retira");
    await brackets.setBracketSeeds(created.id, ana.id, [s2, s1, s3, s4]);

    // Las canciones de una discografía ya sincronizada (sin salir a MusicBrainz): las de los discos principales, sin repetir.
    const now = new Date();
    await db.update(artist).set({ discographySyncedAt: now, discographyCompleteAt: now, discographyCheckedAt: now }).where(eq(artist.id, ids[0]!));
    const [disc] = await db
      .insert(releaseGroup)
      .values({ mbid: `${MBID_PREFIX}a`, title: `Smoke Bracket Disco ${suffix}`, category: "studio", primaryType: "Album", secondaryTypes: [], firstReleaseYear: 2020 })
      .returning({ id: releaseGroup.id });
    await db.insert(credit).values({ artistId: ids[0]!, releaseGroupId: disc!.id, position: 0, role: "primary" });
    const [edition] = await db.insert(release).values({ mbid: `${MBID_PREFIX}b`, releaseGroupId: disc!.id, isRepresentative: true }).returning({ id: release.id });
    const songs = await db
      .insert(recording)
      .values(["c", "d", "e", "f", "0"].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, title: `Smoke Bracket Song ${n} ${suffix}` })))
      .returning({ id: recording.id });
    await db.insert(track).values(songs.map((song, index) => ({ releaseId: edition!.id, recordingId: song.id, discNumber: 1, position: index + 1 })));
    const songBracket = await brackets.createBracket(ana.id, { title: "Canciones", entityType: "recording", source: { type: "discography", artistId: ids[0]! } });
    check(
      songBracket.size === 8 && songBracket.items.length === 5 && songBracket.items.every((item) => songs.some((song) => song.id === item.target.id)),
      "un cuadro de canciones nace de las canciones de los discos principales del artista",
    );
    check(
      (await errorCode(() => brackets.createBracket(ana.id, { title: "x", entityType: "artist", size: 4, source: { type: "discography", artistId: ids[0]! } }))) ===
        "VALIDATION_ERROR",
      "la discografía no arma cuadros de artistas",
    );

    // Pases directos: seis participantes sin tope arman un cuadro de 8 con dos pases directos, que no se guardan como elecciones.
    const byes = await brackets.createBracket(ana.id, { title: "Con pases", entityType: "artist", source: { type: "picked", targetIds: ids } });
    check(byes.size === 8 && byes.items.length === 6 && byes.editsParticipants, "seis participantes: cuadro de 8 que su dueño puede editar");

    // Alta (redesign-game-creation-forms): los participantes llegan en lote, con la nota de quien pide, y la vista previa es lo que se crea.
    const { result: few, summary: fewQueries } = await countQueries(() => entrants.resolveEntrants(ana.id, { entityType: "artist", ids: [ids[0]!] }));
    const { result: many, summary: manyQueries } = await countQueries(() => entrants.resolveEntrants(ana.id, { entityType: "artist", ids: [...ids, randomUUID()] }));
    check(few.length === 1 && many.map((entrant) => entrant.id).join() === ids.join(), "los participantes llegan en el orden pedido, sin el que no existe");
    check(manyQueries.total === fewQueries.total, `las consultas no crecen con los participantes (${manyQueries.total})`);
    check(many[5]!.score?.stars === "5.0" && many[1]!.score === null, "cada uno con la nota de quien pide");
    const seeds = proposeSeeds(ids, new Map(many.map((entrant) => [entrant.id, entrant.score])), 64);
    check(seeds.join() === byes.items.map((item) => item.target.id).join(), "la siembra de la vista previa es la del cuadro creado");
    const shown = previewRounds(seeds).map((round) => round.map((match) => [match.a, match.b]));
    const real = bracketRounds(byes.items.map((item) => item.target.id), []).map((round) => round.map((match) => [match.a, match.b]));
    check(JSON.stringify(shown) === JSON.stringify(real), "los cruces de la vista previa son los del cuadro creado");
    const fromArtist = await entrants.resolveEntrants(ana.id, { entityType: "recording", artistId: ids[0]! });
    check(fromArtist.length === 5 && fromArtist.every((entrant) => songs.some((song) => song.id === entrant.id)), "las canciones de una discografía llegan para elegirlas");
    await db.insert(favorite).values({ userId: ana.id, artistId: ids[2]! });
    const suggested = await entrants.suggestEntrants(ana.id, "artist");
    check(suggested.map((entrant) => entrant.id).join() === [ids[5], ids[4], ids[0], ids[2]].join(), "sugiere lo mejor valorado y después los favoritos");
    check((await entrants.suggestEntrants(ana.id, "recording")).length === 0, "sin nada de ese tipo no sugiere");

    const f1 = byes.items[0]!.id;
    // Primera ronda de 8: 1–(8), 4–5, 2–(7), 3–6. Los pases directos son los slots 0 y 2.
    check(
      (await errorCode(() => brackets.setBracketPicks(byes.id, ana.id, [{ round: 1, slot: 0, winner: f1 }]))) === "VALIDATION_ERROR",
      "un pase directo no se elige",
    );
    // Quitar uno: cinco en el mismo cuadro de 8. Agregar tres: 8 sin pases directos.
    const five = await brackets.setBracketParticipants(byes.id, ana.id, byes.items.slice(0, 5).map((item) => item.target.id));
    check(five.size === 8 && five.items.length === 5, "quitar a uno recalcula: cinco en un cuadro de 8");
    const extra = await db
      .insert(artist)
      .values([7, 8, 9].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Bracket ${n} ${suffix}` })))
      .returning({ id: artist.id });
    const eight = await brackets.setBracketParticipants(byes.id, ana.id, [...five.items.map((item) => item.target.id), ...extra.map((row) => row.id)]);
    const [entries] = await db.execute<{ total: number; size: number }>(
      sql`SELECT count(*)::int AS total, max(t.size)::int AS size FROM tournament_entry e JOIN tournament t ON t.id = e.tournament_id WHERE t.id = ${eight.tournamentId}`,
    );
    check(eight.size === 8 && eight.items.length === 8 && entries?.total === 8 && entries.size === 8, "agregar tres llena el cuadro y el torneo copia los participantes");
    const four = await brackets.setBracketParticipants(byes.id, ana.id, eight.items.slice(0, 4).map((item) => item.target.id));
    const [format] = await db.select({ format: userList.laminaFormat }).from(userList).where(eq(userList.id, byes.id));
    check(four.size === 4 && format?.format === "b4", "con cuatro el cuadro baja a 4");
    check(
      (await errorCode(() => brackets.setBracketParticipants(byes.id, ana.id, four.items.slice(0, 3).map((item) => item.target.id)))) === "VALIDATION_ERROR",
      "menos de 4 se rechaza",
    );
    check(
      (await errorCode(() => brackets.setBracketParticipants(byes.id, ana.id, [ids[0]!, ids[0]!, ids[1]!, ids[2]!]))) === "VALIDATION_ERROR",
      "un participante repetido se rechaza",
    );
    const bob = newUser("bob");
    await db.insert(appUser).values([bob]);
    check(
      (await errorCode(() => brackets.setBracketParticipants(byes.id, bob.id, four.items.map((item) => item.target.id)))) === "LAMINA_NOT_FOUND",
      "otra cuenta no cambia los participantes",
    );
    await brackets.setBracketPicks(byes.id, ana.id, [{ round: 1, slot: 0, winner: four.items[0]!.id }]);
    const afterPick = await brackets.getOwnedBracket(byes.id, ana.id);
    check(
      !afterPick.editsParticipants &&
        (await errorCode(() => brackets.setBracketParticipants(byes.id, ana.id, ids.slice(0, 4)))) === "VALIDATION_ERROR",
      "con elecciones no se cambian los participantes",
    );
    await brackets.resetBracketPicks(byes.id, ana.id);
    await brackets.joinTournament(bob.id, byes.tournamentId, "Mío");
    check(
      !(await brackets.getOwnedBracket(byes.id, ana.id)).editsParticipants &&
        (await errorCode(() => brackets.setBracketParticipants(byes.id, ana.id, ids.slice(0, 4)))) === "VALIDATION_ERROR",
      "si otra persona juega el torneo, sus participantes quedan fijos",
    );

    await brackets.resetBracketPicks(created.id, ana.id);
    await db.delete(userList).where(eq(userList.id, created.id));
    const orphanPicks = await db.select().from(bracketPick).where(eq(bracketPick.listId, created.id));
    check(orphanPicks.length === 0, "borrar el cuadro borra sus elecciones");
  },
});
