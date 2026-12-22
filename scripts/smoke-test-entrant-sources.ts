// Smoke test del cambio add-tournament-entrant-sources contra Postgres REAL: los premios y las listas oficiales como fuente de
// participantes de un cuadro. Un premio de prueba con cuatro ceremonias verifica qué categorías se ofrecen (4 o más resueltos; un
// nominado sin resolver no cuenta), el orden (el curado en una ceremonia, la más reciente primero entre ganadores), que una categoría
// de otro tipo se rechaza y que las listas oficiales solo se ofrecen publicadas, del tipo y con 4 o más ítems.
// Escribe un premio `smoke-entrants-*`, artistas sintéticos (MBID `5e0ce000-0000-4000-8000-00000000b7f*`) y un usuario `smoke_entrants_*`,
// y los borra al terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM award WHERE slug LIKE 'smoke-entrants-%';
//   DELETE FROM app_user WHERE username LIKE 'smoke_entrants_%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000b7f%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-entrant-sources.ts
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, award, awardCategory, awardCategoryEdition, awardCeremony, awardNomination, userList, userListItem } from "../src/db/schema";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000b7f";
const suffix = randomUUID().slice(0, 8);
const SLUG = `smoke-entrants-${suffix}`;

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
  const [awards, lists, entrants] = await Promise.all([
    import("../src/services/games/award-sources"),
    import("../src/services/games/list-sources"),
    import("../src/services/games/entrants"),
  ]);
  return { awards, lists, entrants };
}

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function cleanup() {
  await db.delete(award).where(like(award.slug, "smoke-entrants-%"));
  await db.delete(appUser).where(like(appUser.username, "smoke_entrants_%"));
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "entrant-sources",
  cleanup,
  async run({ check }) {
    const { awards, lists, entrants } = await loadServices();
    const user = { id: randomUUID(), username: `smoke_entrants_${suffix}`, email: `smoke_entrants_${suffix}@example.test` };
    await db.insert(appUser).values(user);
    const made = await db
      .insert(artist)
      .values(Array.from({ length: 9 }, (_, n) => ({ mbid: `${MBID_PREFIX}${n + 1}`, type: "person", name: `Smoke Entrants ${n + 1} ${suffix}` })))
      .returning({ id: artist.id, name: artist.name });
    const ids = made.map((row) => row.id);

    // Premio con cuatro ceremonias (2022 a 2025) y tres categorías de artistas.
    const [prize] = await db.insert(award).values({ slug: SLUG }).returning({ id: award.id });
    const ceremonies = await db
      .insert(awardCeremony)
      .values([2022, 2023, 2024, 2025].map((year) => ({ awardId: prize!.id, year, heldOn: `${year}-02-01` })))
      .returning({ id: awardCeremony.id, year: awardCeremony.year });
    const ceremony = (year: number) => ceremonies.find((row) => row.year === year)!.id;
    const categories = await db
      .insert(awardCategory)
      .values([
        { awardId: prize!.id, key: "revelation", tier: "general" as const, subjectKind: "artist" as const, nameEs: "Revelación", nameEn: "Best New Artist", sortOrder: 1 },
        { awardId: prize!.id, key: "partial", tier: "general" as const, subjectKind: "artist" as const, nameEs: "Parcial", nameEn: "Partial", sortOrder: 2 },
        { awardId: prize!.id, key: "song", tier: "general" as const, subjectKind: "recording" as const, nameEs: "Canción", nameEn: "Song", sortOrder: 3 },
      ])
      .returning({ id: awardCategory.id, key: awardCategory.key });
    const category = (key: string) => categories.find((row) => row.key === key)!.id;
    const editionRows = await db
      .insert(awardCategoryEdition)
      .values(
        ceremonies.flatMap((c) =>
          ["revelation", "partial"].map((key) => ({ ceremonyId: c.id, categoryId: category(key), coverage: "complete" as const })),
        ).concat([{ ceremonyId: ceremony(2025), categoryId: category("song"), coverage: "complete" as const }]),
      )
      .returning({ id: awardCategoryEdition.id, ceremonyId: awardCategoryEdition.ceremonyId, categoryId: awardCategoryEdition.categoryId });
    const edition = (year: number, key: string) => editionRows.find((row) => row.ceremonyId === ceremony(year) && row.categoryId === category(key))!.id;

    // 2025 «Revelación»: cinco nominados en un orden curado (el ganador es el último), todos resueltos.
    await db.insert(awardNomination).values(
      [4, 2, 0, 3, 1].map((artistIndex, order) => ({
        categoryEditionId: edition(2025, "revelation"),
        won: order === 4,
        nomineeText: `Nominado ${order}`,
        artistId: ids[artistIndex]!,
        sortOrder: order,
      })),
    );
    // Las demás ceremonias: un ganador distinto por año y nominados sin resolver (solo texto).
    for (const [index, year] of [2022, 2023, 2024].entries()) {
      await db.insert(awardNomination).values([
        { categoryEditionId: edition(year, "revelation"), won: true, nomineeText: `Ganador ${year}`, artistId: ids[5 + index]!, sortOrder: 0 },
        { categoryEditionId: edition(year, "revelation"), won: false, nomineeText: "Solo texto", sortOrder: 1 },
      ]);
    }
    // 2025 «Parcial»: cinco nominados pero solo tres resueltos: no se ofrece.
    await db.insert(awardNomination).values(
      [0, 1, 2, null, null].map((artistIndex, order) => ({
        categoryEditionId: edition(2025, "partial"),
        won: order === 0,
        nomineeText: `Parcial ${order}`,
        artistId: artistIndex === null ? null : ids[artistIndex]!,
        sortOrder: order,
      })),
    );

    const sources = await awards.listAwardSources();
    const mine = sources.find((entry) => entry.slug === SLUG);
    check(mine?.ceremonies.map((c) => c.year).join(",") === "2025,2024,2023,2022", "el premio sale con sus ceremonias, de la más reciente a la más antigua");

    const nominees = await awards.listCeremonyCategories(ceremony(2025));
    check(nominees.length === 1 && nominees[0]!.key === "revelation" && nominees[0]!.entrants === 5, "solo se ofrece la categoría con 4 o más nominados resueltos");
    check(nominees[0]!.entityType === "artist" && nominees[0]!.editionIds.length === 1, "el tipo sale de la categoría y trae su edición");
    check((await awards.listCeremonyCategories(ceremony(2024))).length === 0, "una ceremonia sin categorías con 4 o más no ofrece ninguna");

    const winners = await awards.listAwardWinnerCategories(SLUG);
    check(winners.length === 1 && winners[0]!.key === "revelation" && winners[0]!.entrants === 4 && winners[0]!.editionIds.length === 4, "ganadores: una categoría con 4 resueltos entre ceremonias");

    const ordered = await awards.awardEntrantIds("artist", nominees[0]!.editionIds, false);
    check(ordered.join() === [4, 2, 0, 3, 1].map((n) => ids[n]).join(), "los nominados salen en el orden curado");
    const onlyWinners = await awards.awardEntrantIds("artist", winners[0]!.editionIds, true);
    check(onlyWinners.join() === [ids[1], ids[7], ids[6], ids[5]].join(), "los ganadores salen de la ceremonia más reciente a la más antigua");
    check((await awards.awardEntrantIds("artist", [edition(2024, "revelation")], false)).length === 1, "un nominado sin resolver se omite");
    check((await errorCode(() => awards.awardEntrantIds("recording", nominees[0]!.editionIds, false))) === "VALIDATION_ERROR", "una categoría de otro tipo se rechaza");
    check((await errorCode(() => awards.awardEntrantIds("artist", [], false))) === "VALIDATION_ERROR", "sin ediciones se rechaza");

    const described = await entrants.resolveEntrants(user.id, { entityType: "artist", awardEditionIds: nominees[0]!.editionIds });
    check(described.length === 5 && described[0]!.id === ids[4] && described[0]!.title.startsWith("Smoke Entrants"), "resolveEntrants describe los participantes en el orden de la fuente");

    // Listas oficiales: publicada con 5, publicada con 3, privada con 5 y de otro tipo.
    const listRows = await db
      .insert(userList)
      .values([
        { ownerId: user.id, entityType: "artist", title: `Oficial 5 ${suffix}`, audience: "public", isOfficial: true },
        { ownerId: user.id, entityType: "artist", title: `Oficial 3 ${suffix}`, audience: "public", isOfficial: true },
        { ownerId: user.id, entityType: "artist", title: `Privada 5 ${suffix}`, audience: "private", isOfficial: true },
        { ownerId: user.id, entityType: "artist", title: `Personal 5 ${suffix}`, audience: "public", isOfficial: false },
      ])
      .returning({ id: userList.id, title: userList.title });
    const listId = (prefix: string) => listRows.find((row) => row.title.startsWith(prefix))!.id;
    for (const [prefix, count] of [["Oficial 5", 5], ["Oficial 3", 3], ["Privada 5", 5], ["Personal 5", 5]] as const) {
      await db.insert(userListItem).values(Array.from({ length: count }, (_, position) => ({ listId: listId(prefix), artistId: ids[8 - position]!, position })));
    }
    const offered = (await lists.listOfficialListSources("artist")).filter((entry) => entry.title.endsWith(suffix));
    check(offered.length === 1 && offered[0]!.id === listId("Oficial 5") && offered[0]!.count === 5, "solo se ofrece la lista oficial publicada con 4 o más ítems");
    check((await lists.listOfficialListSources("release-group")).every((entry) => !entry.title.endsWith(suffix)), "no se ofrece para otro tipo");
    const items = await lists.officialListEntrantIds("artist", listId("Oficial 5"));
    check(items.join() === [8, 7, 6, 5, 4].map((n) => ids[n]).join(), "los ítems salen en el orden de la lista");
    check((await errorCode(() => lists.officialListEntrantIds("artist", listId("Privada 5")))) === "LIST_NOT_FOUND", "una lista privada no se carga");
    check((await errorCode(() => lists.officialListEntrantIds("artist", listId("Personal 5")))) === "LIST_NOT_FOUND", "una lista que no es oficial no se carga");
    check((await errorCode(() => lists.officialListEntrantIds("recording", listId("Oficial 5")))) === "LIST_NOT_FOUND", "una lista de otro tipo no se carga");
    const fromList = await entrants.resolveEntrants(user.id, { entityType: "artist", listId: listId("Oficial 5") });
    check(fromList.length === 5 && fromList[0]!.id === ids[8], "resolveEntrants carga la lista oficial en su orden");
  },
});
