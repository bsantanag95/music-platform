// Smoke test de share-profile-resolution contra Postgres REAL: lo que ven en un perfil (público y privado) un anónimo, un visitante, un
// seguidor, quien tiene la solicitud pendiente, un bloqueado, quien bloqueó y el dueño es lo mismo compartiendo la resolución del perfil en la
// petición (`cache()` de React) que resolviéndola en cada sección; y esa resolución se lee una sola vez.
// Escribe un artista y tres álbumes sintéticos (MBID `5e0ce000-0000-4000-8000-00000000e51*`) y usuarios `smoke_access_*`, y los borra al
// terminar (también si falla). Si se interrumpió, limpiar con
//   DELETE FROM app_user WHERE username LIKE 'smoke_access_%';
//   DELETE FROM release_group WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000e51%';
//   DELETE FROM artist WHERE mbid::text LIKE '5e0ce000-0000-4000-8000-00000000e51%';
// Correr contra una BD de scratch:
//   ALLOW_SMOKE_ON_REAL_DB=1 npx tsx --env-file=.env scripts/smoke-test-profile-access.ts

import { createRequire } from "node:module";
import { assertSmokeAllowed } from "./assert-smoke-allowed";
import { runSmoke } from "./smoke-lib/run";
import { cleanupProfileAccess, seedProfileAccess, VIEWER_KINDS } from "./smoke-lib/profile-audience-fixture";
import { inRequest, requestCache } from "../src/test/request-cache";

assertSmokeAllowed();

async function loadServices() {
  // Fuera de un render `cache()` no memoiza: se cambia por el doble con ámbito de petición antes de cargar los servicios.
  const req = createRequire(import.meta.url);
  const nodeModule = req("node:module") as { _load: (request: string, parent: object | null, isMain: boolean) => unknown };
  const originalLoad = nodeModule._load;
  nodeModule._load = function (request, parent, isMain) {
    const loaded = originalLoad.call(this, request, parent, isMain);
    return request === "react" ? { ...(loaded as object), cache: requestCache } : loaded;
  };
  const [view, diary, reviews, favorites, lists, camino, collection, concerts, profileGames, stats, rotation, exploration, recency, affinity, highlights, counter] =
    await Promise.all([
      import("../src/services/profiles/profile-view"),
      import("../src/services/diary/diary"),
      import("../src/services/profiles/reviews"),
      import("../src/services/favorites/favorites"),
      import("../src/services/lists/lists"),
      import("../src/services/camino/camino"),
      import("../src/services/collection/collection"),
      import("../src/services/concerts/concerts"),
      import("../src/services/play/profile-games"),
      import("../src/services/profiles/stats"),
      import("../src/services/profiles/in-rotation"),
      import("../src/services/profiles/exploration"),
      import("../src/services/profiles/recency"),
      import("../src/services/profiles/affinity"),
      import("../src/services/rating-highlights/rating-highlights"),
      import("../src/db/query-counter"),
    ]);
  /** Lo que piden las secciones de `/users/[username]`. */
  const readProfile = async (username: string, viewerId: string | null) => {
    const [profile, diaryPage, reviewsPage, favoritesPage, listsPage, caminos, collectionPage, ...rest] = await Promise.all([
      view.getProfileView(username, viewerId),
      diary.listUserDiary(username, viewerId, 1, 5),
      reviews.getProfileReviews(username, viewerId),
      favorites.getFavoritesPreview(username, viewerId),
      lists.listUserLists(username, viewerId, 1, 5),
      camino.listVisibleCaminos(username, viewerId, 1, 5),
      collection.getCollectionPreview(username, viewerId),
      concerts.getConcertPreview(username, viewerId),
      profileGames.countProfileGames(username, viewerId),
      profileGames.listProfileGames(username, viewerId, { limit: profileGames.PROFILE_GAMES_SHOWN }),
      stats.getTasteFingerprint(username, viewerId),
      rotation.getProfileInRotation(username, viewerId),
      exploration.listProfileFollowedArtists(username, viewerId),
      recency.getProfileRecency(username, viewerId),
      affinity.getProfileAffinity(username, viewerId),
      affinity.getMutualFollowersPreview(username, viewerId),
      highlights.getProfileRatingHighlights(username, viewerId),
    ]);
    return { profile, diary: diaryPage, reviews: reviewsPage, favorites: favoritesPage, lists: listsPage, caminos, collection: collectionPage, rest };
  };
  return { readProfile, counter };
}

void runSmoke({
  name: "profile-access",
  cleanup: cleanupProfileAccess,
  async run({ check }) {
    const { readProfile, counter } = await loadServices();
    const { owners, viewers } = await seedProfileAccess();

    for (const visibility of ["public", "private"] as const) {
      const owner = owners[visibility];
      // Piezas visibles de las tres que hay por tipo (pública, seguidores, privada): lo que manda la matriz de audiencias.
      const open = visibility === "public" ? 1 : 0;
      const cases: [string, string | null, number, boolean][] = [
        ["anónimo", null, open, open === 1],
        ...VIEWER_KINDS.map((kind): [string, string, number, boolean] => {
          const blocked = kind === "blocker" || kind === "blockedByOwner";
          return [kind, viewers[kind].id, kind === "follower" ? 2 : blocked ? 0 : open, kind === "follower" || open === 1];
        }),
        ["dueño", owner.id, 3, true],
      ];
      console.log(`Perfil ${visibility}`);
      for (const [label, viewerId, pieces, accessible] of cases) {
        const separate = await readProfile(owner.username, viewerId);
        const { result: shared, summary } = await counter.countQueries(() => inRequest(() => readProfile(owner.username, viewerId)));
        check(JSON.stringify(shared) === JSON.stringify(separate), `${label}: ve lo mismo con la resolución compartida`);
        const seen = [shared.diary.totalCount, shared.favorites.counts["release-group"], shared.lists.totalCount, shared.collection.totalEntries];
        check(seen.every((n) => n === pieces), `${label}: ${pieces} de 3 en diario, favoritos, listas y colección (${seen.join(", ")})`);
        check(shared.profile.accessible === accessible, `${label}: ${accessible ? "con" : "sin"} acceso al perfil`);
        const repeats = (table: string) =>
          Math.max(0, ...summary.repeated.filter((item) => item.statement.includes(`from "${table}" where`)).map((item) => item.count));
        // La cuenta se lee con dos selecciones distintas (acceso e identidad): ninguna se repite. El seguimiento, ida y vuelta.
        check(repeats("app_user") <= 1 && repeats("user_block") <= 1, `${label}: la cuenta y el bloqueo se leen una vez`);
      }
    }

    const country = async (viewerId: string) => (await inRequest(() => readProfile(owners.private.username, viewerId))).profile.country;
    check((await country(viewers.follower.id)) === "CL", "un seguidor recibe el país de un perfil privado");
    check((await country(viewers.stranger.id)) === null && (await country(viewers.blocker.id)) === null, "un visitante y quien bloqueó, no");

    // Todos a la vez, cada uno en su petición: nadie recibe la vista de otro.
    const everyone = [null, ...VIEWER_KINDS.map((kind) => viewers[kind].id), owners.private.id];
    const concurrent = await Promise.all(everyone.map((id) => inRequest(() => readProfile(owners.private.username, id))));
    check(concurrent.map((r) => r.diary.totalCount).join() === "0,0,2,0,0,0,3", "peticiones simultáneas no mezclan visitantes");
  },
});
