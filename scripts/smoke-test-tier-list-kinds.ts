// Smoke test del cambio add-tier-list-kinds contra Postgres REAL (el SQL que las pruebas unitarias mockean): la migración 0126 (instrumento de
// una tier list, `tier_custom_item`, sus CHECK y triggers: el tope de 50, el borrado del elemento propio al quitarlo, el tipo del objetivo),
// las tier lists de artistas (integrantes, seguidos, a mano, ubicadas por la nota), de músicos (integrantes de una banda por instrumento, lo
// mejor de un instrumento, sus bandas) y personalizadas (elementos propios, texto para la imagen, imagen subida y reemplazada, «Arma la tuya» sin
// imágenes), y reportar, ocultar y retirar la imagen.
// Escribe artistas sintéticos (MBID `5e0ce000-0000-4000-8000-0000000019c*`), usuarios `smoke_tierkinds_*` e imágenes en el storage configurado
// (driver local en desarrollo), y los borra al terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM moderation_action WHERE actor_id IN (SELECT id FROM app_user WHERE username LIKE 'smoke_tierkinds_%');
//   DELETE FROM image WHERE id IN (SELECT image_id FROM tier_custom_item WHERE owner_id IN
//     (SELECT id FROM app_user WHERE username LIKE 'smoke_tierkinds_%'));
//   DELETE FROM app_user WHERE username LIKE 'smoke_tierkinds_%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000019c%';
// (las imágenes del storage local quedan en `public/uploads/tier-item/`; las borra el barrido de huérfanas). Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-tier-list-kinds.ts

import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { eq, inArray, like, sql } from "drizzle-orm";
import sharp from "sharp";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { db } from "../src/db";
import {
  appUser,
  artist,
  artistFollow,
  contentReport,
  image,
  membership,
  membershipPeriod,
  moderationAction,
  rating,
  tierCustomItem,
  userList,
  userListItem,
  userRole,
} from "../src/db/schema";
import { pgConstraintName } from "../src/db/errors";

assertSmokeAllowed();

const MBID_PREFIX = "5e0ce000-0000-4000-8000-0000000019c";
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
  const [tiers, custom, laminas, moderation, queue, storage, target] = await Promise.all([
    import("../src/services/laminas/tiers"),
    import("../src/services/laminas/tier-custom-items"),
    import("../src/services/laminas/laminas"),
    import("../src/services/moderation"),
    import("../src/services/moderation-queries"),
    import("../src/services/storage/image-service"),
    import("../src/services/share/targets/tier"),
  ]);
  return { tiers, custom, laminas, moderation, queue, storage, target };
}

const newUser = (label: string) => ({ id: randomUUID(), username: `smoke_tierkinds_${label}_${suffix}`, email: `smoke_tierkinds_${label}_${suffix}@example.test` });

async function errorCode(fn: () => Promise<unknown>): Promise<string | null> {
  try {
    await fn();
    return null;
  } catch (error) {
    return (error as { code?: string }).code ?? "SIN_CODIGO";
  }
}

async function brokenConstraint(fn: () => Promise<unknown>): Promise<string | undefined> {
  try {
    await fn();
    return undefined;
  } catch (error) {
    return pgConstraintName(error) ?? (error as { cause?: { message?: string } }).cause?.message ?? "SIN_RESTRICCION";
  }
}

/** Una imagen de prueba real (PNG cuadrado) para pasar por el mismo procesamiento que una subida. */
const png = (color: string) => sharp({ create: { width: 128, height: 128, channels: 3, background: color } }).png().toBuffer();

async function cleanup() {
  const smokeUsers = db.select({ id: appUser.id }).from(appUser).where(like(appUser.username, "smoke_tierkinds_%"));
  // La auditoría de moderación impide borrar a quien moderó: va primero. Las imágenes no cuelgan del usuario: se borran por sus elementos.
  await db.delete(moderationAction).where(inArray(moderationAction.actorId, smokeUsers));
  const images = await db.select({ id: tierCustomItem.imageId }).from(tierCustomItem).where(inArray(tierCustomItem.ownerId, smokeUsers));
  const imageIds = images.flatMap((row) => (row.id ? [row.id] : []));
  if (imageIds.length > 0) await db.delete(image).where(inArray(image.id, imageIds));
  await db.delete(rating).where(inArray(rating.userId, smokeUsers));
  await db.delete(appUser).where(like(appUser.username, "smoke_tierkinds_%"));
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${MBID_PREFIX}%`}`);
}

void runSmoke({
  name: "tier-list-kinds",
  cleanup,
  async run({ check }) {
    const { tiers, custom, laminas, moderation, queue, storage, target } = await loadServices();
    const owner = newUser("owner");
    const other = newUser("other");
    const mod = newUser("mod");
    await db.insert(appUser).values([owner, other, mod]);
    await db.insert(userRole).values({ userId: mod.id, role: "moderator" });

    // Una banda con dos bateristas y un guitarrista, y otra banda sin integrantes cargados.
    const [band, emptyBand, drummerA, drummerB, guitarist] = await db
      .insert(artist)
      .values([
        { mbid: `${MBID_PREFIX}1`, type: "group", name: `Smoke Kinds Banda ${suffix}` },
        { mbid: `${MBID_PREFIX}2`, type: "group", name: `Smoke Kinds Vacía ${suffix}` },
        { mbid: `${MBID_PREFIX}3`, type: "person", name: `Smoke Kinds Ana ${suffix}` },
        { mbid: `${MBID_PREFIX}4`, type: "person", name: `Smoke Kinds Beto ${suffix}` },
        { mbid: `${MBID_PREFIX}5`, type: "person", name: `Smoke Kinds Ciro ${suffix}` },
      ])
      .returning({ id: artist.id });
    const roles = [
      { person: drummerA!.id, instruments: ["drums"] },
      { person: drummerB!.id, instruments: ["drums (drum set)"] },
      { person: guitarist!.id, instruments: ["guitar"] },
    ];
    for (const role of roles) {
      const [link] = await db.insert(membership).values({ personId: role.person, groupId: band!.id }).returning({ id: membership.id });
      await db.insert(membershipPeriod).values({ membershipId: link!.id, instruments: role.instruments });
    }

    // --- SQL: la migración 0126 ---
    const [plain] = await db
      .insert(userList)
      .values({ ownerId: owner.id, title: "Smoke discos", kind: "tier", entityType: "release-group", audience: "private", tierLabels: ["S", "A", "B", "C", "D", "E", "F"] })
      .returning({ id: userList.id });
    check(
      (await brokenConstraint(() => db.update(userList).set({ tierInstrument: "drums" }).where(eq(userList.id, plain!.id)))) === "chk_user_list_tier_instrument",
      "un instrumento solo en una tier list de artistas",
    );
    const [stray] = await db.insert(tierCustomItem).values({ ownerId: owner.id, name: "Suelto" }).returning({ id: tierCustomItem.id });
    check(
      (await brokenConstraint(() => db.insert(userListItem).values({ listId: plain!.id, position: 1, customItemId: stray!.id }))) !== undefined,
      "un elemento propio no entra en una tier list de discos",
    );
    check(
      (await brokenConstraint(() => db.insert(tierCustomItem).values({ ownerId: owner.id, name: "  " }))) !== undefined,
      "un elemento propio sin nombre no se guarda",
    );
    await db.delete(tierCustomItem).where(eq(tierCustomItem.id, stray!.id));
    await laminas.deleteLamina(plain!.id, owner.id);

    // --- Artistas ---
    await db.insert(rating).values({ userId: owner.id, artistId: drummerA!.id, stars: "5" });
    const members = await tiers.createTierList(owner.id, { title: "Integrantes", entityType: "artist", instrument: null, source: { type: "members", artistId: band!.id } });
    const all = [...members.tiers.flat(), ...members.tray];
    check(all.length === 3 && members.instrument === null, "de artistas desde los integrantes: los tres");
    check(members.tiers[0]!.some((item) => item.target.id === drummerA!.id) && members.tray.length === 2, "cada artista en el nivel de tu nota; el resto, en la bandeja");
    check(
      (await errorCode(() => tiers.createTierList(owner.id, { title: "x", entityType: "artist", instrument: null, source: { type: "members", artistId: emptyBand!.id } }))) === null,
      "una banda sin integrantes cargados da una tier list vacía, no un error",
    );
    await db.insert(artistFollow).values([{ userId: owner.id, artistId: band!.id }, { userId: owner.id, artistId: guitarist!.id }]);
    const followed = await tiers.createTierList(owner.id, { title: "Sigo", entityType: "artist", instrument: null, source: { type: "followed" } });
    check([...followed.tiers.flat(), ...followed.tray].length === 2, "de artistas que sigo: los dos seguidos");
    const picked = await tiers.createTierList(owner.id, { title: "A mano", entityType: "artist", instrument: null, source: { type: "empty" } });
    const withBand = await tiers.addTierListItem(picked.id, owner.id, band!.id);
    check(withBand.tray.length === 1, "a mano: se agrega un artista");
    check((await errorCode(() => tiers.addTierListItem(picked.id, owner.id, randomUUID()))) !== null, "un artista que no existe no se agrega");

    // --- Músicos ---
    const drummers = await tiers.createTierList(owner.id, { title: "Bateristas", entityType: "artist", instrument: "drums", source: { type: "members", artistId: band!.id } });
    const drummerIds = drummers.tray.map((item) => item.target.id).sort();
    check(drummers.instrument === "drums" && JSON.stringify(drummerIds) === JSON.stringify([drummerA!.id, drummerB!.id].sort()), "de músicos: solo los bateristas de la banda");
    check(drummers.tiers.every((items) => items.length === 0), "un músico nunca se ubica por la nota: todos en la bandeja");
    check(drummers.tray.every((item) => item.bands.includes(`Smoke Kinds Banda ${suffix}`)), "cada músico lleva sus bandas");
    check((await errorCode(() => tiers.addTierListItem(drummers.id, owner.id, band!.id))) !== null, "una banda no entra en una tier list de músicos");
    const top = await tiers.createTierList(owner.id, { title: "Batería", entityType: "artist", instrument: "drums", source: { type: "instrument" } });
    // Son los más conocidos de toda la base (los sintéticos, sin seguidores, pueden no entrar): se comprueba la forma, no quiénes.
    check(top.tray.length > 0 && top.tray.every((item) => item.bands.length > 0), "lo mejor de un instrumento: músicos con sus bandas, en la bandeja");
    check(
      (await errorCode(() => tiers.createTierList(owner.id, { title: "x", entityType: "release-group", instrument: null, source: { type: "followed" } }))) === "VALIDATION_ERROR",
      "«artistas que sigo» no es una fuente de discos",
    );

    // --- Personalizada ---
    const list = await tiers.createTierList(owner.id, { title: "Comidas", entityType: "custom", instrument: null, source: { type: "empty" } });
    check(list.entityType === "custom" && list.tray.length === 0, "una personalizada nace vacía");
    let detail = await custom.addTierCustomItem(list.id, owner.id, { name: "  Pizza  " });
    detail = await custom.addTierCustomItem(list.id, owner.id, { name: "Empanadas", imageTitle: "Empas" });
    detail = await custom.addTierCustomItem(list.id, owner.id, { name: "Sushi" });
    const [pizza, empanadas, sushi] = detail.tray;
    check(detail.tray.length === 3 && pizza!.target.title === "Pizza" && pizza!.custom?.imageTitle === null, "cada elemento cae en la bandeja con su nombre recortado");
    check(empanadas!.custom?.imageTitle === "Empas", "el texto para la imagen se guarda aparte del nombre");
    check((await errorCode(() => custom.addTierCustomItem(list.id, owner.id, { name: "x".repeat(81) }))) === "VALIDATION_ERROR", "un nombre de más de 80 se rechaza");
    check((await errorCode(() => custom.addTierCustomItem(list.id, owner.id, { name: "x", imageTitle: "y".repeat(41) }))) === "VALIDATION_ERROR", "un texto para la imagen de más de 40 se rechaza");
    check((await errorCode(() => custom.addTierCustomItem(drummers.id, owner.id, { name: "x" }))) === "VALIDATION_ERROR", "una tier list de músicos no tiene elementos propios");
    check((await errorCode(() => custom.addTierCustomItem(list.id, other.id, { name: "x" }))) === "LAMINA_NOT_FOUND", "nadie más agrega elementos");
    detail = await custom.updateTierCustomItem(list.id, owner.id, empanadas!.target.id, { imageTitle: null });
    check(detail.tray.find((item) => item.id === empanadas!.id)?.custom?.imageTitle === null, "el texto vacío vuelve a automático");
    check((await errorCode(() => custom.updateTierCustomItem(list.id, other.id, empanadas!.target.id, { name: "x" }))) === "LAMINA_NOT_FOUND", "nadie más los renombra");

    // Imagen: subir, reemplazar (la anterior se borra) y quitar.
    const first = await storage.imageService.upload({ buffer: await png("#c0392b"), kind: "tier-item" });
    detail = await custom.setTierCustomItemImage(list.id, owner.id, pizza!.target.id, first.id);
    check(Boolean(detail.tray.find((item) => item.id === pizza!.id)?.target.coverThumbUrl), "la imagen subida se ve en el elemento");
    const second = await storage.imageService.upload({ buffer: await png("#27ae60"), kind: "tier-item" });
    await custom.setTierCustomItemImage(list.id, owner.id, pizza!.target.id, second.id);
    check((await db.select().from(image).where(eq(image.id, first.id))).length === 0, "reemplazarla borra la anterior");
    const foreign = await storage.imageService.upload({ buffer: await png("#2980b9"), kind: "tier-item" });
    check((await errorCode(() => custom.setTierCustomItemImage(list.id, other.id, pizza!.target.id, foreign.id))) === "LAMINA_NOT_FOUND", "nadie más le pone una imagen");
    check((await db.select().from(image).where(eq(image.id, foreign.id))).length === 0, "y la imagen que subió no queda huérfana");
    const third = await storage.imageService.upload({ buffer: await png("#8e44ad"), kind: "tier-item" });
    await custom.setTierCustomItemImage(list.id, owner.id, sushi!.target.id, third.id);
    detail = await custom.removeTierCustomItemImage(list.id, owner.id, sushi!.target.id);
    check(detail.tray.find((item) => item.id === sushi!.id)?.target.coverThumbUrl === null, "quitar la imagen vuelve a la ficha de texto");
    check((await db.select().from(image).where(eq(image.id, third.id))).length === 0, "y borra la imagen");

    // Quitar un elemento borra el elemento propio (trigger) y su imagen.
    await tiers.arrangeTierList(list.id, owner.id, { tiers: [[pizza!.id], [empanadas!.id], [sushi!.id], [], [], [], []], tray: [] });
    const extra = await custom.addTierCustomItem(list.id, owner.id, { name: "Para quitar" });
    const doomed = extra.tray[0]!;
    const doomedImage = await storage.imageService.upload({ buffer: await png("#f1c40f"), kind: "tier-item" });
    await custom.setTierCustomItemImage(list.id, owner.id, doomed.target.id, doomedImage.id);
    await tiers.removeTierListItem(list.id, owner.id, doomed.id);
    check((await db.select().from(tierCustomItem).where(eq(tierCustomItem.id, doomed.target.id))).length === 0, "quitar un elemento borra el elemento propio");
    check((await db.select().from(image).where(eq(image.id, doomedImage.id))).length === 0, "y su imagen");

    // Tope de 50: el servicio y la base.
    for (let n = 0; n < 47; n++) await custom.addTierCustomItem(list.id, owner.id, { name: `Relleno ${n}` });
    check((await errorCode(() => custom.addTierCustomItem(list.id, owner.id, { name: "El 51" }))) === "VALIDATION_ERROR", "el elemento 51 se rechaza");
    const [over] = await db.insert(tierCustomItem).values({ ownerId: owner.id, name: "Directo" }).returning({ id: tierCustomItem.id });
    check(
      (await brokenConstraint(() => db.insert(userListItem).values({ listId: list.id, position: 999, customItemId: over!.id }))) !== undefined,
      "la base también rechaza el 51 (trigger)",
    );
    await db.delete(tierCustomItem).where(eq(tierCustomItem.id, over!.id));

    // Imagen para compartir: el título de cada uno es su texto propio o su nombre; las imágenes propias no se acreditan como carátulas.
    await custom.updateTierCustomItem(list.id, owner.id, empanadas!.target.id, { imageTitle: "Empas" });
    await tiers.updateTierList(list.id, owner.id, { audience: "public", showTitles: true });
    const share = await target.loadTierTarget(list.id, "es");
    const shared = JSON.stringify(share);
    check(shared.includes("Empas") && !shared.includes("Cover Art Archive"), "la imagen para compartir usa el texto propio y no acredita carátulas");

    // «Arma la tuya»: mismos nombres y textos, sin imágenes, todo en la bandeja.
    const copy = await tiers.createTierList(other.id, { title: "Mis comidas", entityType: "custom", instrument: null, source: { type: "lamina", id: list.id, copyLabels: false } });
    const copied = copy.tray;
    check(copy.tiers.every((items) => items.length === 0) && copied.length === 3, "«Arma la tuya» trae los elementos ubicados, todos a la bandeja");
    check(copied.every((item) => item.target.coverThumbUrl === null) && copied.some((item) => item.custom?.imageTitle === "Empas"), "con sus textos y sin sus imágenes");
    check(copied.every((item) => item.target.id !== pizza!.target.id), "son elementos propios nuevos");

    // Moderación: reportar, retirar la imagen, ocultar.
    check((await errorCode(() => moderation.reportContent(owner.id, { tierCustomItemId: pizza!.target.id }, "propio"))) === "VALIDATION_ERROR", "no se reporta lo propio");
    check((await errorCode(() => moderation.reportContent(other.id, { tierCustomItemId: copied[0]!.target.id }, "privada"))) === "LAMINA_NOT_FOUND", "un elemento de una privada no se reporta");
    const report = await moderation.reportContent(other.id, { tierCustomItemId: pizza!.target.id }, "Imagen ajena");
    check(report !== null, "otra persona reporta un elemento de una tier list pública");
    check((await moderation.reportContent(other.id, { tierCustomItemId: pizza!.target.id }, "Otra vez")) === null, "un segundo reporte pendiente no se crea");
    const listed = await queue.listModerationReports({ status: "pending", targetType: "tier-item", page: 1, pageSize: 20 });
    const row = listed.reports.find((entry) => entry.id === report!.id);
    check(row?.targetType === "tier-item" && row.tierItem?.name === "Pizza" && Boolean(row.tierItem.imageUrl), "la moderación ve el elemento, su imagen y su tier list");
    check((await errorCode(() => moderation.moderateTierItem(owner.id, pizza!.target.id, "x", "hide"))) !== null, "sin permiso no se modera");
    await moderation.moderateTierItem(mod.id, pizza!.target.id, "Imagen con derechos de autor", "hide_image");
    const [resolved] = await db.select({ status: contentReport.status }).from(contentReport).where(eq(contentReport.id, report!.id));
    check(resolved?.status === "resolved", "retirar la imagen resuelve el reporte");
    const publicView = await tiers.getUserTierList(owner.username, list.id, other.id);
    const shown = publicView.tiers.flat().find((item) => item.target.id === pizza!.target.id);
    check(shown?.target.coverThumbUrl === null && shown.custom?.imageHidden === true, "con la imagen retirada se ve como ficha de texto");
    await moderation.moderateTierItem(mod.id, pizza!.target.id, "Revisado", "restore_image");
    await moderation.moderateTierItem(mod.id, sushi!.target.id, "Texto ofensivo", "hide");
    const hiddenView = await tiers.getUserTierList(owner.username, list.id, other.id);
    check(!hiddenView.tiers.flat().some((item) => item.target.id === sushi!.target.id), "un elemento oculto no se ve en la página pública");
    const ownerView = await tiers.getOwnedTierList(list.id, owner.id);
    check(ownerView.tiers.flat().find((item) => item.target.id === sushi!.target.id)?.custom?.hidden === true, "su dueño lo ve, marcado como oculto");
    check(Boolean(hiddenView.tiers.flat().find((item) => item.target.id === pizza!.target.id)?.target.coverThumbUrl), "restaurar la imagen la vuelve a mostrar");
    const actions = await db.select({ action: moderationAction.action }).from(moderationAction).where(eq(moderationAction.actorId, mod.id));
    check(["hide_image", "restore_image", "hide"].every((action) => actions.some((entry) => entry.action === action)), "cada acción queda en la auditoría");

    // Borrar la tier list borra sus elementos y sus imágenes.
    const pizzaImage = (await db.select({ imageId: tierCustomItem.imageId }).from(tierCustomItem).where(eq(tierCustomItem.id, pizza!.target.id)))[0]?.imageId;
    await laminas.deleteLamina(list.id, owner.id);
    check((await db.select().from(tierCustomItem).where(eq(tierCustomItem.id, pizza!.target.id))).length === 0, "borrar la tier list borra sus elementos");
    check(pizzaImage ? (await db.select().from(image).where(eq(image.id, pizzaImage))).length === 0 : false, "y sus imágenes");
  },
});
