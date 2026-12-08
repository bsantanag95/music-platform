export {};

// Smoke test del cambio redesign-comment-box-phase3 contra Postgres REAL (el SQL que las pruebas unitarias mockean): el total de
// raíces visibles y el conteo por tema, el orden «Más apreciados» con likes umbralizados y la valoración pública del autor
// (reseña visible, o destacada/compartida con perfil público; nunca solo para seguidores ni en artista).
// Escribe un artista y un álbum sintéticos (MBID `5e0ce000-0000-4000-8000-0000000cb001` / `…cb002`) y usuarios
// `smoke_cbox_*`, y los borra al terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_cbox_%';
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000cb%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-0000000cb%';
// (el `ON DELETE CASCADE` de `app_user` limpia valoraciones, reseñas, marcas, comentarios y likes antes del álbum).
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-comment-box.ts

import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { db } from "../src/db";
import { appUser, artist, comment, commentLike, rating, ratingHighlight, ratingShare, releaseGroup, review } from "../src/db/schema";
import { runSmoke } from "./smoke-lib/run";

assertSmokeAllowed();

const PREFIX = "5e0ce000-0000-4000-8000-0000000cb";
const ARTIST_MBID = `${PREFIX}001`;
const ALBUM_MBID = `${PREFIX}002`;
const suffix = randomUUID().slice(0, 8);

const newUser = (label: string, profileVisibility: "public" | "private" = "public") => ({
  id: randomUUID(),
  username: `smoke_cbox_${label}_${suffix}`,
  email: `smoke_cbox_${label}_${suffix}@example.test`,
  profileVisibility,
});

async function cleanup() {
  await db.delete(appUser).where(like(appUser.username, "smoke_cbox_%"));
  await db.delete(releaseGroup).where(sql`${releaseGroup.mbid}::text LIKE ${`${PREFIX}%`}`);
  await db.delete(artist).where(sql`${artist.mbid}::text LIKE ${`${PREFIX}%`}`);
}

runSmoke({
  name: "comment-box",
  cleanup,
  async run({ check }) {
    const social = await import("../src/services/social");

    // Autores: con reseña; solo para seguidores; privado con destacada; compartida; destacada pública.
    const withReview = newUser("review");
    const followersOnly = newUser("followers");
    const privateHighlighted = newUser("private", "private");
    const shared = newUser("shared");
    const highlighted = newUser("highlighted");
    const likers = Array.from({ length: 12 }, (_, i) => newUser(`liker${i}`));
    await db.insert(appUser).values([withReview, followersOnly, privateHighlighted, shared, highlighted, ...likers]);

    const [art] = await db.insert(artist).values({ mbid: ARTIST_MBID, type: "group", name: `Smoke Caja ${suffix}` }).returning();
    const [album] = await db.insert(releaseGroup).values({ mbid: ALBUM_MBID, title: `Smoke Caja Disco ${suffix}`, category: "studio" }).returning();
    if (!art || !album) throw new Error("no se crearon el artista y el álbum sintéticos");
    const albumTarget = await social.resolveSocialTarget("release-group", album.id);
    const artistTarget = await social.resolveSocialTarget("artist", art.id);

    // Valoraciones del álbum.
    const ratings = await db
      .insert(rating)
      .values([
        { userId: withReview.id, releaseGroupId: album.id, stars: "4.5" },
        { userId: followersOnly.id, releaseGroupId: album.id, stars: "3" },
        { userId: privateHighlighted.id, releaseGroupId: album.id, stars: "2" },
        { userId: shared.id, releaseGroupId: album.id, stars: "5" },
        { userId: highlighted.id, releaseGroupId: album.id, stars: "1.5" },
      ])
      .returning();
    const ratingOf = (userId: string) => ratings.find((row) => row.userId === userId)!.id;
    await db.insert(review).values({ userId: withReview.id, releaseGroupId: album.id, body: "smoke reseña" });
    await db.insert(ratingHighlight).values([
      { userId: privateHighlighted.id, ratingId: ratingOf(privateHighlighted.id) },
      { userId: highlighted.id, ratingId: ratingOf(highlighted.id) },
    ]);
    await db.insert(ratingShare).values({ userId: shared.id, ratingId: ratingOf(shared.id) });

    // Comentarios del álbum, del más viejo al más nuevo; uno oculto por moderación.
    const at = (minutes: number) => new Date(Date.UTC(2026, 11, 1, 12, minutes));
    const albumComments = await db
      .insert(comment)
      .values([
        { userId: withReview.id, releaseGroupId: album.id, body: "c-review", createdAt: at(1) },
        { userId: followersOnly.id, releaseGroupId: album.id, body: "c-followers", createdAt: at(2) },
        { userId: privateHighlighted.id, releaseGroupId: album.id, body: "c-private", createdAt: at(3) },
        { userId: shared.id, releaseGroupId: album.id, body: "c-shared", createdAt: at(4) },
        { userId: highlighted.id, releaseGroupId: album.id, body: "c-highlighted", createdAt: at(5) },
        { userId: highlighted.id, releaseGroupId: album.id, body: "c-hidden", createdAt: at(6), moderationStatus: "hidden" },
      ])
      .returning();
    const idOf = (body: string) => albumComments.find((row) => row.body === body)!.id;
    // Likes: shared 12, review 4, followers 2 (bajo el umbral), el resto 0.
    const likeRows = (body: string, count: number) => likers.slice(0, count).map((user) => ({ commentId: idOf(body), userId: user.id }));
    await db.insert(commentLike).values([...likeRows("c-shared", 12), ...likeRows("c-review", 4), ...likeRows("c-followers", 2)]);

    const recent = await social.listComments(albumTarget, 1, 20, null);
    check(recent.total === 5, `álbum: total de raíces visibles = 5 (fue ${recent.total})`);
    check(!("topicCounts" in recent), "álbum: sin conteo por tema");
    check(
      recent.comments.map((c) => c.body).join() === "c-highlighted,c-shared,c-private,c-followers,c-review",
      `orden por defecto: del más reciente al más antiguo (fue ${recent.comments.map((c) => c.body).join()})`,
    );

    const liked = await social.listComments(albumTarget, 1, 20, null, undefined, "liked");
    check(
      liked.comments.map((c) => c.body).join() === "c-shared,c-review,c-highlighted,c-private,c-followers",
      `«Más apreciados»: 12, 4 y después por fecha sin distinguir 2 de 0 (fue ${liked.comments.map((c) => c.body).join()})`,
    );
    const page2 = await social.listComments(albumTarget, 2, 2, null, undefined, "liked");
    check(page2.comments.map((c) => c.body).join() === "c-highlighted,c-private", "«Más apreciados» pagina con el mismo orden");

    const stars = Object.fromEntries(recent.comments.map((c) => [c.body, c.authorRating?.stars ?? null]));
    check(stars["c-review"] === 4.5, "con reseña visible: se muestra la nota (4,5)");
    check(stars["c-followers"] === null, "solo para seguidores: no se muestra");
    check(stars["c-private"] === null, "perfil privado con la nota destacada: no se muestra");
    check(stars["c-shared"] === 5, "compartida con perfil público: se muestra");
    check(stars["c-highlighted"] === 1.5, "destacada con perfil público: se muestra");

    // Reseña oculta por moderación: la nota deja de ser pública.
    await db.update(review).set({ moderationStatus: "hidden" }).where(sql`${review.userId} = ${withReview.id}`);
    const afterHide = await social.listComments(albumTarget, 1, 20, null);
    check(afterHide.comments.find((c) => c.body === "c-review")?.authorRating === null, "reseña oculta: la nota ya no se muestra");

    // Artista: total y conteo por tema; las respuestas no suman; nunca nota del autor.
    const artistRoots = await db
      .insert(comment)
      .values([
        { userId: withReview.id, artistId: art.id, body: "a1", topic: "start" },
        { userId: shared.id, artistId: art.id, body: "a2", topic: "albums" },
        { userId: highlighted.id, artistId: art.id, body: "a3", topic: "albums" },
      ])
      .returning();
    await db.insert(comment).values({ userId: shared.id, artistId: art.id, parentId: artistRoots[0]!.id, body: "respuesta", topic: null });
    await db.insert(rating).values({ userId: shared.id, artistId: art.id, stars: "5" });
    const artistList = await social.listComments(artistTarget, 1, 20, null, "albums");
    check(artistList.total === 3, `artista: total sin respuestas ni filtro = 3 (fue ${artistList.total})`);
    check(
      JSON.stringify(artistList.topicCounts) === JSON.stringify({ start: 1, albums: 2, songs: 0, general: 0 }),
      `artista: conteo por tema (fue ${JSON.stringify(artistList.topicCounts)})`,
    );
    check(artistList.comments.length === 2 && artistList.comments.every((c) => c.authorRating === null), "artista: filtra por tema y sin nota del autor");
  },
});
