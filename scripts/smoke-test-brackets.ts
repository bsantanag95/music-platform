// Smoke test del cambio add-tournaments-phase1 (tramo B, cuadros) contra Postgres REAL: la migración 0113 (kind 'bracket', formato por
// tipo, `bracket_pick` con su FK compuesta al ítem del mismo cuadro), el ajuste del tamaño a los participantes, la siembra por las notas
// del dueño, las elecciones (ganador que no llega rechazado, cambiar una borra las que dependían), cambiar la siembra borra las
// elecciones, la visibilidad (nace privado; público se ve sin cuenta) y la imagen del cuadro sin ninguna carátula.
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
import { appUser, artist, bracketPick, credit, rating, recording, release, releaseGroup, track, userList } from "../src/db/schema";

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
  const [brackets, share] = await Promise.all([import("../src/services/laminas/brackets"), import("../src/services/share/targets/bracket")]);
  return { brackets, share };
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
    const { brackets, share } = await loadServices();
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

    // Seis participantes en un cuadro de 8: queda en 4, con los mejor valorados.
    const created = await brackets.createBracket(ana.id, { title: "Mi cuadro", entityType: "artist", size: 8, source: { type: "picked", targetIds: ids } });
    check(created.size === 4 && created.items.length === 4, "con menos participantes que el tamaño queda en el mayor que cabe");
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
    const songBracket = await brackets.createBracket(ana.id, { title: "Canciones", entityType: "recording", size: 8, source: { type: "discography", artistId: ids[0]! } });
    check(
      songBracket.size === 4 && songBracket.items.every((item) => songs.some((song) => song.id === item.target.id)),
      "un cuadro de canciones nace de las canciones de los discos principales del artista",
    );
    check(
      (await errorCode(() => brackets.createBracket(ana.id, { title: "x", entityType: "artist", size: 4, source: { type: "discography", artistId: ids[0]! } }))) ===
        "VALIDATION_ERROR",
      "la discografía no arma cuadros de artistas",
    );

    await brackets.resetBracketPicks(created.id, ana.id);
    await db.delete(userList).where(eq(userList.id, created.id));
    const orphanPicks = await db.select().from(bracketPick).where(eq(bracketPick.listId, created.id));
    check(orphanPicks.length === 0, "borrar el cuadro borra sus elecciones");
  },
});
