// Smoke test del cambio add-winner-stays-format contra Postgres REAL: la migración 0129 (`w4`…`w64`, rondas hasta 63, `entry_order`), crear una
// partida de «El que gana sigue» con cada orden de entrada, lo que el formato rechaza, jugarla, cambiar un duelo anterior (borra los que
// siguen), «Arma la tuya», el resultado del torneo sin cuadro de la comunidad, que no suma en las cifras de los cuadros, la actividad, Mis
// juegos y la imagen. Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b8e*`) y usuarios `smoke_stays_*`, y los borra al
// terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_stays_%';
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id
//     WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b8e%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b8e%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-winner-stays.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, bracketPick, rating, tournament, tournamentEntry } from "../src/db/schema";
import { DEFAULT_TOURNAMENT_FILTERS } from "../src/lib/tournaments/listing";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000b8e";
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
  const [brackets, tournaments, recompute, share, tournamentShare, activity, games, listing] = await Promise.all([
    import("../src/services/laminas/brackets"),
    import("../src/services/tournaments/tournaments"),
    import("../src/services/tournaments/recompute"),
    import("../src/services/share/targets/bracket"),
    import("../src/services/share/targets/tournament"),
    import("../src/services/activity/community-activity"),
    import("../src/services/play/my-games"),
    import("../src/services/tournaments/listing"),
  ]);
  return { brackets, tournaments, recompute, share, tournamentShare, activity, games, listing };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_stays_${label}_${suffix}`, email: `smoke_stays_${label}_${suffix}@example.test` });

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  // Usuarios primero: la cascada borra sus partidas y elecciones. El torneo referencia el catálogo con RESTRICT: va antes que los artistas.
  await db.delete(appUser).where(like(appUser.username, "smoke_stays_%"));
  const smokeArtists = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(tournament).where(
    inArray(tournament.id, db.select({ id: tournamentEntry.tournamentId }).from(tournamentEntry).where(inArray(tournamentEntry.artistId, smokeArtists))),
  );
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "winner-stays",
  cleanup,
  async run({ check }) {
    const { brackets, tournaments, recompute, share, tournamentShare, activity, games, listing } = await loadServices();
    const users = ["ana", "leo", "mia", "zoe"].map(newUser);
    const [ana, leo, mia, zoe] = users as [ReturnType<typeof newUser>, ReturnType<typeof newUser>, ReturnType<typeof newUser>, ReturnType<typeof newUser>];
    await db.insert(appUser).values(users);
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4, 5, 6].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Stays ${n} ${suffix}` })))
      .returning({ id: artist.id });
    const ids = artists.map((row) => row.id);
    const create = (targetIds: string[], over: Record<string, unknown> = {}) =>
      brackets.createBracket(ana.id, { title: "Sigue smoke", entityType: "artist", layout: "winner_stays", source: { type: "picked", targetIds }, ...over });

    check((await errorCode(() => create(ids.slice(0, 3)))) === "VALIDATION_ERROR", "con 3 participantes se rechaza");
    check((await errorCode(() => create(ids.slice(0, 5), { instrument: "guitar" }))) === "VALIDATION_ERROR", "no admite instrumento");

    // Los que más te gustan, al final: 1 vale más que 2 y el resto no tiene nota.
    await db.insert(rating).values([
      { userId: ana.id, artistId: ids[0]!, stars: "5.0" },
      { userId: ana.id, artistId: ids[1]!, stars: "3.0" },
    ]);
    const strong = await create(ids.slice(0, 5), { entryOrder: "strong_last" });
    check(
      strong.entryOrder === "strong_last" && strong.items.map((item) => item.target.id).join() === [ids[2], ids[3], ids[4], ids[1], ids[0]].join(),
      "los favoritos entran al final y quienes no tienen nota, primero",
    );
    const drawn = await create(ids);
    check(drawn.entryOrder === "random" && drawn.items.map((item) => item.target.id).sort().join() === [...ids].sort().join(), "sin orden pedido se sortea, con los mismos seis");

    // Cinco, a mano: un número que ningún otro formato admite como tamaño.
    const original = await create(ids.slice(0, 5), { entryOrder: "manual" });
    const [row] = await db.select({ format: tournament.format, size: tournament.size, order: tournament.entryOrder }).from(tournament).where(eq(tournament.id, original.tournamentId));
    check(original.size === 5 && row?.format === "winner_stays" && row.size === 5 && row.order === "manual", "la partida y su torneo quedan con 5 participantes");
    const item = original.items.map((entry) => entry.id);
    check((await errorCode(() => brackets.setBracketSeeds(original.id, ana.id, [...item].reverse()))) === "VALIDATION_ERROR", "el orden no se cambia después");
    check(
      (await errorCode(() => brackets.setBracketPicks(original.id, ana.id, [{ round: 2, slot: 0, winner: item[0]! }]))) === "VALIDATION_ERROR",
      "no se elige el segundo duelo sin el primero",
    );

    const picks = (winners: number[], items: string[]) => winners.map((winner, index) => ({ round: index + 1, slot: 0, winner: items[winner]! }));
    let played = await brackets.setBracketPicks(original.id, ana.id, picks([0, 0, 0, 4], item));
    check(played.picks.length === 4 && played.picks.at(-1)?.winner === item[4], "se juegan los 4 duelos y el último en entrar queda en pie");

    // Mis juegos y actividad: la ronda final es N − 1.
    await brackets.updateBracket(original.id, ana.id, { audience: "public" });
    const inActivity = async () =>
      (await activity.listCommunityActivity(null, null, 50, { kind: "list" })).entries.find((entry) => entry.kind === "list" && entry.list.id === original.id);
    const announced = await inActivity();
    check(announced?.kind === "list" && announced.event === "completed" && announced.list.laminaKind === "winnerStays", "actividad: se anuncia con el nombre del formato");
    const mine = async () => (await games.listMyGames(ana.id, { limit: 60 })).find((game) => game.kind === "bracket" && game.id === original.id);
    const finished = await mine();
    check(finished?.kind === "bracket" && finished.layout === "winner_stays" && finished.remaining === 0 && finished.champion !== null, "Mis juegos: terminada, con su campeón");

    // La imagen: el campeón, sin rondas ni video.
    const image = await share.loadBracketTarget(original.id, "es");
    check(image?.card.winnerStays?.name === `Smoke Stays 5 ${suffix}` && !image.card.bracket && !image.video, "la imagen lleva a quien quedó en pie, sin rondas ni video");
    check(Boolean(image?.card.winnerStays?.lines.some((line) => line.includes(`Smoke Stays 1 ${suffix}`))), "la imagen nombra la mejor racha");

    // Cambiar el segundo duelo borra los dos que siguen, aunque su ganador todavía llegue.
    played = await brackets.setBracketPicks(original.id, ana.id, [{ round: 2, slot: 0, winner: item[2]! }]);
    const stored = await db.select({ round: bracketPick.round }).from(bracketPick).where(eq(bracketPick.listId, original.id));
    check(played.picks.map((pick) => pick.round).join() === "1,2" && stored.length === 2, "cambiar un duelo borra todos los que siguen");
    check((await inActivity()) === undefined, "actividad: sin el último duelo ya no se anuncia");
    const reopened = await mine();
    check(reopened?.kind === "bracket" && reopened.remaining === 2, "Mis juegos: vuelven a faltar 2 duelos");
    await brackets.setBracketPicks(original.id, ana.id, [{ round: 2, slot: 0, winner: item[0]! }, ...picks([0, 0, 0, 4], item).slice(2)]);

    // «Arma la tuya»: mismo orden de entrada.
    for (const [user, winners] of [
      [leo, [0, 0, 0, 0]],
      [mia, [1, 2, 3, 4]],
      [zoe, [0, 2, 2, 4]],
    ] as const) {
      const { bracket } = await tournaments.playTournament(user.id, original.tournamentId, { title: "Sigue smoke", fromBracketId: original.id });
      check(
        bracket.layout === "winner_stays" && bracket.items.map((entry) => entry.target.id).join() === ids.slice(0, 5).join(),
        `Arma la tuya con el mismo orden (${user.username.split("_")[2]})`,
      );
      await brackets.setBracketPicks(bracket.id, user.id, picks([...winners], bracket.items.map((entry) => entry.id)));
    }
    await recompute.ensureTournamentFresh(original.tournamentId);
    const page = await tournaments.getTournamentPage(original.tournamentId, null);
    check(page?.layout === "winner_stays" && page.plays === 4 && page.community === null && page.stats === null, "el torneo cuenta 4 jugadas y no tiene cuadro de la comunidad ni tabla");
    check(
      page?.winnerStays?.finished === 4 && page.winnerStays.champions.map(({ side, count }) => `${ids.indexOf(side.id) + 1}:${count}`).join() === "5:3,1:1",
      "con quién termina la gente: el quinto 3 veces y el primero 1",
    );
    check(page?.winnerStays?.runs.map(({ side, run }) => `${ids.indexOf(side.id) + 1}:${run}`).join() === "1:4,3:2", "las rachas más largas, sin las de un solo duelo");
    const [saved] = await db
      .select({ champion: tournament.championSeed, finalist: tournament.finalistSeed, result: tournament.result })
      .from(tournament)
      .where(eq(tournament.id, original.tournamentId));
    check(saved?.champion === 5 && saved.finalist === null && saved.result === null, "se guarda el campeón, sin finalista ni resultado de cuadro");

    // La ficha: palmarés con su formato, sin sumar en las cifras de los cuadros.
    const entity = await tournaments.getEntityTournaments("artist", ids[4]!, null);
    check(entity.palmares[0]?.layout === "winner_stays" && entity.palmares[0].place === "champion", "palmarés: campeón, con el formato");
    check(entity.players === null && entity.crownedBy === null, "no suma en «Lo que dicen los cuadros»");

    const poster = await tournamentShare.loadTournamentTarget(original.tournamentId, "es");
    check(poster?.card.winnerStays?.name === `Smoke Stays 5 ${suffix}` && poster.card.winnerStays.side === null, "la imagen del torneo es solo texto");
    const counts = await listing.listTournaments({ filters: { ...DEFAULT_TOURNAMENT_FILTERS, state: "all", q: "Sigue smoke" }, view: "winnerStays", page: 1, viewerId: null });
    check(counts.counts.winnerStays === 1 && counts.counts.brackets === 0 && counts.items[0]?.id === original.tournamentId, "está en su pestaña y no en la de cuadros");

    // Borrarlo no deja nada colgando: el torneo sigue con las otras partidas.
    const left = await db.select({ seed: tournamentEntry.seed }).from(tournamentEntry).where(eq(tournamentEntry.tournamentId, original.tournamentId));
    check(left.length === 5, "el torneo conserva sus 5 participantes");
  },
});
