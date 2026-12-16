export {};

// Smoke test de add-artist-community-tiers contra Postgres REAL (el SQL que las pruebas unitarias mockean): la regla de pertenencia de una
// tier list a un artista (crédito principal en todos los ítems ubicados; mezcla, solo bandeja, colaboración, canciones), la visibilidad
// compartida con el descubrimiento de listas (perfil privado, moderación, seguidores, cuenta desactivada, bloqueo en las dos direcciones),
// el orden por actualización, la paginación, la vista previa (tres primeros niveles, cuatro carátulas por nivel, etiquetas del dueño) y
// «Ver la tuya» (la propia, con cualquier audiencia y contando la bandeja).
// Crea artistas, discos y canciones sintéticos (MBID `5e0ce000-0000-4000-8000-0000a7e700*`) y usuarios `smoke_atier_*`, y los borra al
// terminar (también si falla). Si se interrumpió, volver a correrlo (limpia antes de empezar) o limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_atier_%';
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000a7e700%';
//   DELETE FROM recording WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000a7e700%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000a7e700%';
// No sale a internet. Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-artist-tier-lists.ts

import { randomUUID } from "node:crypto";
import { inArray, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import { appUser, artist, credit, recording, releaseGroup, userBlock, userList, userListItem } from "../src/db/schema";
import {
  countArtistTierLists,
  findOwnArtistTierList,
  getOwnArtistTierList,
  listArtistTierLists,
} from "../src/services/laminas/artist-tier-lists";

assertSmokeAllowed();

const PREFIX = "5e0ce000-0000-4000-8000-0000a7e700";
const mbid = (n: number) => `${PREFIX}${n.toString(16).padStart(2, "0")}`;
const suffix = randomUUID().slice(0, 8);
const LABELS = ["S", "A", "B", "C", "D", "E", "F"];

async function cleanup() {
  const users = await db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_atier_%"));
  if (users.length > 0) await db.delete(appUser).where(inArray(appUser.id, users.map((u) => u.id)));
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${PREFIX}%`}`);
  await db.delete(recording).where(sql`${recording.mbid}::text LIKE ${`${PREFIX}%`}`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${PREFIX}%`}`);
}

async function newUser(label: string, extra: Partial<typeof appUser.$inferInsert> = {}) {
  const [user] = await db
    .insert(appUser)
    .values({ username: `smoke_atier_${label}_${suffix}`, email: `smoke_atier_${label}_${suffix}@example.test`, ...extra })
    .returning();
  return user!;
}

/** Una tier list con sus ítems: `[id, nivel]`, `null` = bandeja. */
async function tierList(
  ownerId: string,
  title: string,
  items: [string, number | null][],
  options: { entityType?: "release-group" | "recording"; audience?: string; hidden?: boolean; labels?: string[] } = {},
) {
  const entityType = options.entityType ?? "release-group";
  const [list] = await db
    .insert(userList)
    .values({
      ownerId,
      title,
      entityType,
      kind: "tier",
      tierLabels: options.labels ?? LABELS,
      audience: options.audience ?? "public",
      moderationStatus: options.hidden ? "hidden" : "visible",
    })
    .returning();
  if (items.length > 0) {
    await db.insert(userListItem).values(
      items.map(([targetId, tier], position) => ({
        listId: list!.id,
        position,
        tier,
        ...(entityType === "recording" ? { recordingId: targetId } : { releaseGroupId: targetId }),
      })),
    );
  }
  return list!.id;
}

runSmoke({
  name: "artist-tier-lists",
  cleanup,
  async run({ check }) {
    const [band, other, guest] = await db
      .insert(artist)
      .values([
        { mbid: mbid(0x00), type: "group", name: `Smoke ATier ${suffix}`, discographySyncedAt: new Date() },
        { mbid: mbid(0x01), type: "group", name: `Smoke ATier Otro ${suffix}`, discographySyncedAt: new Date() },
        { mbid: mbid(0x02), type: "person", name: `Smoke ATier Invitado ${suffix}`, discographySyncedAt: new Date() },
      ])
      .returning();
    const discs = await db
      .insert(releaseGroup)
      .values(
        Array.from({ length: 8 }, (_, n) => ({
          mbid: mbid(0x10 + n),
          title: `Smoke ATier Disco ${n + 1}`,
          category: "studio",
          primaryType: "Album",
          secondaryTypes: [],
          firstReleaseYear: 1980 + n,
          coverThumbUrl: `https://example.test/smoke-atier-${n + 1}.jpg`,
        })),
      )
      .returning();
    const [otherDisc, collab] = await db
      .insert(releaseGroup)
      .values([
        { mbid: mbid(0x30), title: "Smoke ATier Ajeno", category: "studio", primaryType: "Album", secondaryTypes: [], firstReleaseYear: 1999 },
        { mbid: mbid(0x31), title: "Smoke ATier Colaboración", category: "studio", primaryType: "Album", secondaryTypes: [], firstReleaseYear: 2001 },
      ])
      .returning();
    const [song] = await db.insert(recording).values({ mbid: mbid(0x40), title: "Smoke ATier Canción" }).returning();
    const [featured] = await db.insert(releaseGroup).values({ mbid: mbid(0x41), title: "Smoke ATier Invitada", category: "studio", primaryType: "Album", secondaryTypes: [], firstReleaseYear: 2002 }).returning();
    await db.insert(credit).values([
      ...discs.map((disc) => ({ artistId: band!.id, releaseGroupId: disc.id, role: "primary", position: 0 })),
      { artistId: other!.id, releaseGroupId: otherDisc!.id, role: "primary", position: 0 },
      { artistId: band!.id, releaseGroupId: collab!.id, role: "primary", position: 0 },
      { artistId: guest!.id, releaseGroupId: collab!.id, role: "primary", position: 1 },
      { artistId: band!.id, recordingId: song!.id, role: "primary", position: 0 },
      // La banda solo es invitada: no cuenta como suya.
      { artistId: other!.id, releaseGroupId: featured!.id, role: "primary", position: 0 },
      { artistId: band!.id, releaseGroupId: featured!.id, role: "featured", position: 1 },
    ]);
    const d = discs.map((disc) => disc.id);

    const ana = await newUser("ana");
    const bea = await newUser("bea");
    const reader = await newUser("reader");
    const hidden = await newUser("priv", { profileVisibility: "private" });
    const gone = await newUser("gone", { deactivatedAt: new Date() });
    const blocker = await newUser("blocker");

    // `updated_at` lo mantiene un trigger: el orden del estante es el de creación, de la más vieja a la más nueva.
    const blocked = await tierList(blocker.id, "De quien bloqueó", [[d[0]!, 0]]);
    const trayIgnored = await tierList(bea.id, "Bandeja ajena no cuenta", [[d[2]!, 4], [otherDisc!.id, null]]);
    const featuredOnly = await tierList(bea.id, "Invitada", [[featured!.id, 0]]);
    const songs = await tierList(bea.id, "Canciones", [[song!.id, 1]], { entityType: "recording" });
    const withCollab = await tierList(bea.id, "Con colaboración", [[collab!.id, 0], [d[1]!, 2]]);
    const discography = await tierList(ana.id, "Discografía de la banda", [[d[0]!, 0], [d[1]!, 0], [d[2]!, 1], [d[3]!, 0], [d[4]!, 0], [d[5]!, 0], [d[6]!, 3], [d[7]!, null]], {
      labels: ["Dios", ...LABELS.slice(1)],
    });
    const mixed = await tierList(bea.id, "Mezcla", [[d[0]!, 0], [otherDisc!.id, 1]]);
    const trayOnly = await tierList(bea.id, "Solo bandeja", [[d[0]!, null], [d[1]!, null]]);
    const privateProfile = await tierList(hidden.id, "Perfil privado", [[d[0]!, 0]]);
    const deactivated = await tierList(gone.id, "Cuenta desactivada", [[d[0]!, 0]]);
    const moderated = await tierList(ana.id, "Oculta", [[d[0]!, 0]], { hidden: true });
    const followersOnly = await tierList(ana.id, "Para seguidores", [[d[0]!, 0]], { audience: "followers" });
    await db.insert(userBlock).values({ blockerId: blocker.id, blockedId: reader.id });

    // ----- Pertenencia -----
    const anonIds = (await listArtistTierLists(band!.id, null, 1, 24)).map((list) => list.id);
    check(anonIds.includes(discography), "la armada desde la discografía es del artista");
    check(!anonIds.includes(mixed), "una mezcla con otro artista no es del artista");
    const otherIds = (await listArtistTierLists(other!.id, null, 1, 24)).map((list) => list.id);
    check(!otherIds.includes(mixed), "…ni del otro");
    check(!anonIds.includes(trayOnly), "solo bandeja: no es de ningún artista");
    check(anonIds.includes(withCollab), "una colaboración con el artista como principal cuenta");
    check(anonIds.includes(songs), "una tier list de canciones del artista cuenta");
    check(!anonIds.includes(featuredOnly) && otherIds.includes(featuredOnly), "un disco donde solo es invitado no es suyo");
    check(anonIds.includes(trayIgnored), "un ítem ajeno en la bandeja no la saca del artista");

    // ----- Visibilidad -----
    check(!anonIds.includes(privateProfile), "perfil privado: no aparece");
    check(!anonIds.includes(deactivated), "cuenta desactivada: no aparece");
    check(!anonIds.includes(moderated), "oculta por moderación: no aparece");
    check(!anonIds.includes(followersOnly), "para seguidores: no aparece");
    check(anonIds.includes(blocked), "sin sesión no aplica el bloqueo");
    const readerIds = (await listArtistTierLists(band!.id, reader.id, 1, 24)).map((list) => list.id);
    check(!readerIds.includes(blocked), "bloqueado por el dueño: no aparece");
    await db.delete(userBlock);
    await db.insert(userBlock).values({ blockerId: reader.id, blockedId: blocker.id });
    check(!(await listArtistTierLists(band!.id, reader.id, 1, 24)).some((list) => list.id === blocked), "bloqueó al dueño: no aparece");

    // ----- Orden, cantidad y paginación -----
    const expected = [discography, withCollab, songs, trayIgnored, blocked];
    check(JSON.stringify(anonIds) === JSON.stringify(expected), "de la actualizada más recientemente a la más antigua");
    check((await countArtistTierLists(band!.id, null)) === expected.length, "la cantidad coincide con el listado");
    check((await countArtistTierLists(band!.id, reader.id)) === expected.length - 1, "la cantidad respeta el bloqueo");
    const page2 = await listArtistTierLists(band!.id, null, 2, 2);
    check(JSON.stringify(page2.map((list) => list.id)) === JSON.stringify([songs, trayIgnored]), "la página 2 de a 2");

    // ----- Tarjeta -----
    const card = (await listArtistTierLists(band!.id, null, 1, 1))[0]!;
    check(card.owner.username === ana.username && card.owner.avatarUrl === null, "dueño sin avatar");
    check(card.placedCount === 7, "cuenta los ubicados, no la bandeja");
    check(JSON.stringify(card.preview.map((tier) => [tier.tier, tier.label])) === JSON.stringify([[0, "Dios"], [1, "A"], [3, "C"]]), "tres primeros niveles con ítems, con las etiquetas del dueño");
    check(card.preview[0]!.items.length === 4 && card.preview[0]!.items[0]!.title === "Smoke ATier Disco 1", "hasta cuatro por nivel, en su orden");
    check(card.preview[0]!.items[0]!.coverThumbUrl === "https://example.test/smoke-atier-1.jpg", "con su carátula");
    const songCard = (await listArtistTierLists(band!.id, null, 1, 24)).find((list) => list.id === songs)!;
    check(songCard.entityType === "recording" && songCard.preview[0]!.items[0]!.title === "Smoke ATier Canción", "la de canciones trae el título de la canción");

    // ----- Ver la tuya -----
    check((await findOwnArtistTierList(band!.id, ana.id))?.id === followersOnly, "la propia más reciente, con cualquier audiencia (incluso oculta o para seguidores)");
    const fresh = await tierList(reader.id, "Recién armada", [[d[0]!, null]], { audience: "private" });
    check((await findOwnArtistTierList(band!.id, reader.id))?.id === fresh, "una propia toda en la bandeja también cuenta");
    check((await findOwnArtistTierList(other!.id, reader.id)) === null, "sin una propia de ese artista, nada");
    const unplaced = await getOwnArtistTierList(band!.id, reader.id);
    check(unplaced?.id === fresh && unplaced.audience === "private" && unplaced.placedCount === 0 && unplaced.preview.length === 0, "la propia sin ubicar: cero ubicados, sin niveles y su audiencia");
    const placed = await getOwnArtistTierList(band!.id, ana.id);
    check(placed?.audience === "followers" && placed.placedCount === 1 && placed.preview[0]?.label === "S", "la propia con discos ubicados trae sus niveles");
    check((await getOwnArtistTierList(other!.id, reader.id)) === null, "sin propia, tampoco hay bloque");

    // ----- Las de otras personas -----
    const others = (await listArtistTierLists(band!.id, ana.id, 1, 24, ana.id)).map((list) => list.id);
    check(!others.includes(discography) && others.includes(withCollab), "el bloque de otras personas deja fuera las de quien mira");
  },
});
