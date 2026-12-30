export {};

// Smoke test del cambio add-content-language contra Postgres REAL: el idioma que se guarda al publicar y editar reseñas y comentarios, el que
// devuelve cada lectura (una por superficie), los CHECK de la migración 0134 y el relleno, que no cambia `updated_at` ni un idioma elegido.
// Escribe un artista y un álbum sintéticos (MBID `5e0ce000-0000-4000-8000-0000000c1001` / `…c1002`) y usuarios `smoke_clang_*`, y los borra al
// terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_clang_%';
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c1%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000c1%';
// El relleno recorre toda la base: correr contra una BD de scratch.
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-content-language.ts

import { randomUUID } from "node:crypto";
import { eq, like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { db } from "../src/db";
import { appUser, artist, comment, releaseGroup, review, userFollow } from "../src/db/schema";
import { runSmoke } from "./smoke-lib/run";

assertSmokeAllowed();

const PREFIX = "5e0ce000-0000-4000-8000-0000000c1";
const suffix = randomUUID().slice(0, 8);

const PT = "Que disco maravilhoso, não canso de ouvir";
const EN = "I can't stop listening to this record";
const ES = "La segunda mitad del disco es mucho mejor que la primera, sin ninguna duda";

async function cleanup() {
  await db.delete(appUser).where(like(appUser.username, "smoke_clang_%"));
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${PREFIX}%`}`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${PREFIX}%`}`);
}

const rejected = (run: () => Promise<unknown>) => run().then(() => false, () => true);

runSmoke({
  name: "content-language",
  cleanup,
  async run({ check }) {
    const social = await import("../src/services/social");
    const reviews = await import("../src/services/reviews");
    const { listCommunityActivity } = await import("../src/services/activity/community-activity");
    const { listMyRecentActivity, listPopularComments } = await import("../src/services/home/home");
    const { listFeed } = await import("../src/services/feed/feed");
    const { getProfileReviews } = await import("../src/services/profiles/reviews");
    const { getRelationView } = await import("../src/services/profiles/relation");
    const { buildDataExport } = await import("../src/services/profiles/data-export");
    const { backfillContentLanguage } = await import("../src/services/content-language-backfill");

    const user = { id: randomUUID(), username: `smoke_clang_a_${suffix}`, email: `smoke_clang_a_${suffix}@example.test` };
    const other = { id: randomUUID(), username: `smoke_clang_b_${suffix}`, email: `smoke_clang_b_${suffix}@example.test` };
    await db.insert(appUser).values([user, other]);
    const [art] = await db.insert(artist).values({ mbid: `${PREFIX}001`, type: "group", name: `Smoke Idioma ${suffix}` }).returning();
    const [album] = await db.insert(releaseGroup).values({ mbid: `${PREFIX}002`, title: `Smoke Idioma Disco ${suffix}`, category: "studio" }).returning();
    if (!art || !album) throw new Error("no se crearon el artista y el álbum sintéticos");
    const albumTarget = await social.resolveSocialTarget("release-group", album.id);

    // Comentarios
    const root = await social.createComment(albumTarget, user.id, PT);
    check(root.language === "pt", "un comentario en portugués queda en pt");
    const reply = await social.createReply(root.id, other.id, EN);
    check(reply.language === "en", "una respuesta en inglés queda en en, aunque su raíz esté en pt");
    const short = await social.createComment(albumTarget, user.id, "Temazo!!");
    check(short.language === null, "un texto corto queda sin idioma");
    check((await social.updateComment(short.id, user.id, EN)).language === "en", "al editar se vuelve a detectar");
    check((await social.updateComment(short.id, user.id, "Wow")).language === null, "al acortarlo vuelve a quedar sin idioma");
    const listed = await social.listComments(albumTarget);
    check(listed.comments.find((item) => item.id === root.id)?.language === "pt", "el listado devuelve el idioma");
    check((await social.listReplies(root.id)).comments[0]?.language === "en", "el hilo devuelve el idioma");
    check((await social.getRootComment(root.id)).language === "pt", "la raíz devuelve el idioma");
    check((await social.getCommentPermalink(root.id, null))?.comment.language === "pt", "la página del comentario devuelve el idioma");

    // Reseñas: una fila por caso de la tabla D5 del diseño
    const created = await reviews.createOrReplaceReview(albumTarget, user.id, { title: null, body: ES, stars: 4 });
    check(created.language === "es" && created.languageSource === "auto", "crear sin language detecta");
    const edited = await reviews.updateReview(created.id, user.id, { body: EN });
    check(edited.language === "en" && edited.languageSource === "auto", "editar el cuerpo sin language vuelve a detectar");
    const chosen = await reviews.updateReview(created.id, user.id, { language: "gl" });
    check(chosen.language === "gl" && chosen.languageSource === "author" && chosen.body === EN, "elegir un idioma sin tocar el cuerpo");
    check((await reviews.updateReview(created.id, user.id, { body: ES })).language === "gl", "un idioma elegido se conserva al editar el cuerpo");
    check((await reviews.updateReview(created.id, user.id, { title: "Título" })).language === "gl", "cambiar el título no cambia el idioma");
    const auto = await reviews.updateReview(created.id, user.id, { language: "auto" });
    check(auto.language === "es" && auto.languageSource === "auto", "volver a auto detecta sobre el cuerpo vigente");
    const replaced = await reviews.createOrReplaceReview(albumTarget, user.id, { title: null, body: PT, language: "gl" });
    check(replaced.id === created.id && replaced.language === "gl", "reemplazar con un idioma elegido lo guarda");

    // Cada lectura del texto
    check((await reviews.listReviews(albumTarget)).reviews[0]?.language === "gl", "el listado de reseñas devuelve el idioma");
    check((await reviews.getReviewDetail(created.id))?.review.language === "gl", "la página de la reseña devuelve el idioma");
    const mine = (await listMyRecentActivity(user.id)).entries.filter((entry) => entry.kind === "review" || entry.kind === "comment");
    check(mine.some((entry) => entry.kind === "review" && entry.language === "gl") && mine.some((entry) => entry.id === root.id && entry.language === "pt"), "la actividad propia devuelve los dos idiomas");
    await db.insert(userFollow).values({ followerId: other.id, followedId: user.id, status: "accepted" });
    const feed = (await listFeed(other.id)).entries;
    check(feed.some((entry) => entry.kind === "review" && entry.language === "gl") && feed.some((entry) => entry.kind === "comment" && entry.language === "pt"), "el feed devuelve los dos idiomas");
    const popular = await listPopularComments(500);
    check(popular["release-group"].find((item) => item.id === root.id)?.language === "pt", "los comentarios populares devuelven el idioma");
    const community = (await listCommunityActivity(null)).entries;
    check(community.some((entry) => entry.kind === "review" && entry.id === created.id && entry.language === "gl"), "Actividad devuelve el idioma de la reseña");
    check(community.some((entry) => entry.kind === "comment" && entry.id === root.id && entry.language === "pt"), "Actividad devuelve el idioma del comentario");
    check((await getProfileReviews(user.username, null))?.reviews[0]?.language === "gl", "las reseñas del perfil devuelven el idioma");
    check((await getRelationView(user.username, "album", album.id, null, "es"))?.review?.language === "gl", "la página de relación devuelve el idioma");
    const exported = await buildDataExport(user.id);
    check(JSON.stringify(exported).includes('"language":"gl","languageSource":"author"'), "la exportación incluye el idioma y su origen");

    // CHECK de la migración
    check(await rejected(() => db.update(comment).set({ language: "Español" }).where(eq(comment.id, root.id))), "la base rechaza un código mal formado");
    check(await rejected(() => db.update(review).set({ language: null, languageSource: "author" }).where(eq(review.id, created.id))), "la base rechaza un idioma elegido y vacío");

    // Relleno: filas como las anteriores a la migración
    await db.insert(review).values({ userId: other.id, releaseGroupId: album.id, body: ES });
    await db.update(comment).set({ language: null }).where(eq(comment.id, root.id));
    const snapshot = () => db.select({ id: review.id, language: review.language, updatedAt: review.updatedAt }).from(review).where(eq(review.releaseGroupId, album.id)).orderBy(review.id);
    const before = await snapshot();
    const dry = await backfillContentLanguage("review", { dryRun: true });
    check((dry.byLanguage.es ?? 0) >= 1 && JSON.stringify(await snapshot()) === JSON.stringify(before), "el modo de prueba cuenta y no escribe");
    // De a uno: pasa de un lote al siguiente también cuando una fila sigue sin idioma.
    await backfillContentLanguage("review", { dryRun: false, batchSize: 1 });
    await backfillContentLanguage("comment", { dryRun: false, batchSize: 1 });
    const after = await snapshot();
    check(after.every((row, i) => row.updatedAt.getTime() === before[i]!.updatedAt.getTime()), "el relleno no cambia updated_at");
    check(after.find((row) => row.id !== created.id)?.language === "es", "el relleno detecta la reseña anterior");
    check(after.find((row) => row.id === created.id)?.language === "gl", "el relleno respeta el idioma elegido");
    const [filled] = await db.select({ language: comment.language }).from(comment).where(eq(comment.id, root.id));
    check(filled?.language === "pt", "el relleno detecta el comentario anterior");
    const touched = await reviews.updateReview(created.id, user.id, { title: "Otro título" });
    check(new Date(touched.updatedAt) > before.find((row) => row.id === created.id)!.updatedAt, "el trigger de updated_at queda activo tras el relleno");
  },
});
