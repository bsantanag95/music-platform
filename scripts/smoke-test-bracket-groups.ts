// Smoke test del cambio add-tournaments-phase4 contra Postgres REAL: la migración 0115 (formato del torneo, `g8`…`g64`, ronda 0 en
// bracket_pick), crear un cuadro de grupos, elegir en la fase de grupos y en la eliminación (rechazo antes de tiempo, borrado de lo que
// dependía), "Arma la tuya" con el mismo formato, el cuadro de la comunidad con grupos, la página del torneo y la imagen del cuadro.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b7e*`) y usuarios `smoke_groups_*`, y los borra al terminar
// (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_groups_%';
//   DELETE FROM tournament WHERE id IN (SELECT e.tournament_id FROM tournament_entry e JOIN artist a ON a.id = e.artist_id
//     WHERE a.mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7e%');
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7e%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-bracket-groups.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, bracketPick, tournament, tournamentEntry } from "../src/db/schema";
import { groupStageMatches } from "../src/lib/brackets/groups";
import { bracketChampion, bracketRounds, roundMatches } from "../src/lib/brackets/seed";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000b7e";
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
  const [brackets, tournaments, recompute, share, activity] = await Promise.all([
    import("../src/services/laminas/brackets"),
    import("../src/services/tournaments/tournaments"),
    import("../src/services/tournaments/recompute"),
    import("../src/services/share/targets/bracket"),
    import("../src/services/activity/community-activity"),
  ]);
  return { brackets, tournaments, recompute, share, activity };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_groups_${label}_${suffix}`, email: `smoke_groups_${label}_${suffix}@example.test` });

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  // Usuarios primero: la cascada borra sus cuadros y elecciones. El torneo referencia el catálogo con RESTRICT: va antes que los artistas.
  await db.delete(appUser).where(like(appUser.username, "smoke_groups_%"));
  const smokeArtists = db.select({ id: artist.id }).from(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
  await db.delete(tournament).where(
    inArray(tournament.id, db.select({ id: tournamentEntry.tournamentId }).from(tournamentEntry).where(inArray(tournamentEntry.artistId, smokeArtists))),
  );
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "bracket-groups",
  cleanup,
  async run({ check }) {
    const { brackets, tournaments, recompute, share, activity } = await loadServices();
    const users = ["ana", "leo", "mia", "zoe"].map(newUser);
    const [ana, leo, mia, zoe] = users as [ReturnType<typeof newUser>, ReturnType<typeof newUser>, ReturnType<typeof newUser>, ReturnType<typeof newUser>];
    await db.insert(appUser).values(users);
    const artists = await db
      .insert(artist)
      .values([1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ mbid: `${MBID_PREFIX}${n}`, type: "person", name: `Smoke Groups ${n} ${suffix}` })))
      .returning({ id: artist.id });
    const ids = artists.map((row) => row.id);

    // Formato: grupos de 8, y menos de 8 se rechaza.
    check(
      (await errorCode(() =>
        brackets.createBracket(ana.id, { title: "Grupos smoke", entityType: "artist", size: 8, layout: "groups", source: { type: "picked", targetIds: ids.slice(0, 6) } }),
      )) === "VALIDATION_ERROR",
      "un cuadro de grupos con 6 participantes se rechaza",
    );
    const original = await brackets.createBracket(ana.id, {
      title: "Grupos smoke",
      entityType: "artist",
      size: 8,
      layout: "groups",
      source: { type: "picked", targetIds: ids },
    });
    const [row] = await db.select({ format: tournament.format, size: tournament.size }).from(tournament).where(eq(tournament.id, original.tournamentId));
    check(original.layout === "groups" && original.size === 8 && row?.format === "groups" && row.size === 8, "el cuadro y su torneo quedan en grupos de 8");

    // Antes de jugar, en grupos solo se reemplaza (add-bracket-byes): quitar o agregar cambiaría los grupos.
    const [spare] = await db.insert(artist).values({ mbid: `${MBID_PREFIX}9`, type: "person", name: `Smoke Groups 9 ${suffix}` }).returning({ id: artist.id });
    const targets = original.items.map((item) => item.target.id);
    check(
      (await errorCode(() => brackets.setBracketParticipants(original.id, ana.id, targets.slice(0, 7)))) === "VALIDATION_ERROR",
      "en grupos no se quita a un participante",
    );
    const replaced = await brackets.setBracketParticipants(original.id, ana.id, [...targets.slice(0, 7), spare!.id]);
    check(replaced.size === 8 && replaced.items[7]?.target.id === spare!.id, "en grupos se reemplaza a un participante en su siembra");
    const restored = await brackets.setBracketParticipants(original.id, ana.id, targets);
    const itemIds = restored.items.map((item) => item.id);
    // Gana siempre la mejor siembra: A = 1, 4, 5, 8 → pasan 1 y 4; B = 2, 3, 6, 7 → pasan 2 y 3.
    const favourites = (items: string[]) =>
      groupStageMatches(items, []).map((match) => ({ round: 0, slot: match.slot, winner: items.indexOf(match.a!) < items.indexOf(match.b!) ? match.a! : match.b! }));

    check(
      (await errorCode(() => brackets.setBracketPicks(original.id, ana.id, [{ round: 1, slot: 0, winner: itemIds[0]! }]))) === "VALIDATION_ERROR",
      "no se elige en la eliminación con los grupos sin decidir",
    );
    let played = await brackets.setBracketPicks(original.id, ana.id, favourites(itemIds));
    check(played.picks.length === 12 && played.picks.every((pick) => pick.round === 0), "se guardan los 12 duelos de grupo en la ronda 0");
    const semis = roundMatches(bracketRounds(itemIds, played.picks, "groups"), 1);
    check(
      semis.map((match) => [match.a, match.b].join()).join("|") === [itemIds[0], itemIds[2]].join() + "|" + [itemIds[1], itemIds[3]].join(),
      "semifinales: primero A contra segundo B y primero B contra segundo A",
    );
    played = await brackets.setBracketPicks(original.id, ana.id, [
      { round: 1, slot: 0, winner: itemIds[2]! },
      { round: 1, slot: 1, winner: itemIds[1]! },
      { round: 2, slot: 0, winner: itemIds[2]! },
    ]);
    check(bracketChampion(bracketRounds(itemIds, played.picks, "groups")) === itemIds[2], "la eliminación se juega y da un campeón");

    // Actividad (add-bracket-champion-activity): en grupos la final es la ronda 2; el campeón la completa.
    await brackets.updateBracket(original.id, ana.id, { audience: "public" });
    const inActivity = async () =>
      (await activity.listCommunityActivity(null, null, 50, { kind: "list" })).entries.find((entry) => entry.kind === "list" && entry.list.id === original.id);
    const crowned = await inActivity();
    check(crowned?.kind === "list" && crowned.event === "completed" && Boolean(crowned.list.champion), "actividad: un cuadro de grupos con campeón se anuncia");

    // Cambiar un resultado de grupo que saca a un clasificado borra la eliminación que dependía de él.
    const slotOf = (x: number, y: number) =>
      groupStageMatches(itemIds, []).find((match) => [match.a, match.b].sort().join() === [itemIds[x], itemIds[y]].sort().join())!.slot;
    played = await brackets.setBracketPicks(original.id, ana.id, [
      { round: 0, slot: slotOf(2, 5), winner: itemIds[5]! },
      { round: 0, slot: slotOf(1, 5), winner: itemIds[5]! },
    ]);
    const stored = await db.select({ round: bracketPick.round }).from(bracketPick).where(eq(bracketPick.listId, original.id));
    check(!played.picks.some((pick) => pick.round === 2) && !stored.some((pick) => pick.round === 2), "lo que dependía del grupo cambiado se borra");
    check((await inActivity()) === undefined, "actividad: sin la final ya no se anuncia");

    // "Arma la tuya" copia el formato; con 3 jugadas la comunidad tiene grupos y eliminación.
    await brackets.updateBracket(original.id, ana.id, { audience: "public" });
    for (const user of [leo, mia, zoe]) {
      const joined = await tournaments.playTournament(user.id, original.tournamentId, { title: "Grupos smoke", fromBracketId: original.id });
      check(joined.bracket.layout === "groups" && joined.bracket.size === 8, `Arma la tuya en grupos (${user.username.split("_")[2]})`);
      const own = joined.bracket.items.map((item) => item.id);
      await brackets.setBracketPicks(joined.bracket.id, user.id, favourites(own));
    }
    await recompute.ensureTournamentFresh(original.tournamentId);
    const page = await tournaments.getTournamentPage(original.tournamentId, null);
    check(page?.layout === "groups" && page.plays === 4, "la página del torneo es de grupos y cuenta 4 jugadas");
    check(page?.community?.groupMatches.length === 12 && page.community.rounds.length === 2, "la comunidad tiene 12 duelos de grupo y su eliminación");
    const finalists = new Set([page?.community?.champion.id, page?.community?.finalist.id]);
    check(
      [...finalists].every((id) => [ids[0], ids[1], ids[2], ids[3]].includes(id!)),
      "la final de la comunidad sale de los clasificados de los grupos",
    );

    // La Lámina del cuadro muestra la eliminación con el formato.
    const target = await share.loadBracketTarget(original.id, "es");
    check(Boolean(target?.card.meta.some((line) => line.includes("Grupos + eliminación"))), "la imagen del cuadro dice el formato");
    check(
      (target?.card.bracket?.stages ?? []).every((stage) => stage.names.length <= 4),
      "la imagen del cuadro muestra solo la eliminación, no los 12 duelos de grupo",
    );
  },
});
