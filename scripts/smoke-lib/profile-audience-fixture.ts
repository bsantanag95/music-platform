// Escenario de acceso a perfiles para `smoke-test-profile-access`: dos dueños (uno público y otro privado) con una pieza de contenido por
// audiencia en cada tipo, y un visitante por cada relación posible con ellos.

import { randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import { db } from "../../src/db";
import { appUser, artist, collectionEntry, credit, favorite, listenEntry, rating, releaseGroup, review, userBlock, userFollow, userList, userListItem } from "../../src/db/schema";

const MBID_PREFIX = "5e0ce000-0000-4000-8000-00000000e51";
export const PROFILE_ACCESS_USERS = "smoke_access_%";

/** Relación del visitante con los dos dueños. */
export const VIEWER_KINDS = ["stranger", "follower", "requester", "blockedByOwner", "blocker"] as const;
export type ViewerKind = (typeof VIEWER_KINDS)[number];

export interface ProfileAccessScenario {
  owners: Record<"public" | "private", { id: string; username: string }>;
  viewers: Record<ViewerKind, { id: string; username: string }>;
}

const byMbid = (column: typeof artist.mbid | typeof releaseGroup.mbid) => sql`${column}::text LIKE ${`${MBID_PREFIX}%`}`;

export async function cleanupProfileAccess(): Promise<void> {
  await db.delete(appUser).where(like(appUser.username, PROFILE_ACCESS_USERS));
  await db.delete(releaseGroup).where(byMbid(releaseGroup.mbid));
  await db.delete(artist).where(byMbid(artist.mbid));
}

export async function seedProfileAccess(suffix = randomUUID().slice(0, 8)): Promise<ProfileAccessScenario> {
  const newUser = (label: string) => ({
    id: randomUUID(),
    username: `smoke_access_${label.toLowerCase()}_${suffix}`,
    email: `smoke_access_${label.toLowerCase()}_${suffix}@example.test`,
  });
  const owners = { public: newUser("public"), private: newUser("private") };
  const viewers = Object.fromEntries(VIEWER_KINDS.map((kind) => [kind, newUser(kind)])) as ProfileAccessScenario["viewers"] &
    Record<ViewerKind, ReturnType<typeof newUser>>;
  await db.insert(appUser).values([owners.public, { ...owners.private, profileVisibility: "private", country: "CL" }, ...Object.values(viewers)]);

  const [band] = await db.insert(artist).values({ mbid: `${MBID_PREFIX}0`, type: "group", name: `Smoke Acceso ${suffix}` }).returning({ id: artist.id });
  const audiences = ["public", "followers", "private"] as const;
  const albums = await db
    .insert(releaseGroup)
    .values(audiences.map((audience, i) => ({ mbid: `${MBID_PREFIX}${i + 1}`, title: `Smoke Acceso ${audience}`, category: "studio" })))
    .returning({ id: releaseGroup.id });
  await db.insert(credit).values(albums.map(({ id }) => ({ artistId: band!.id, releaseGroupId: id, role: "primary", position: 0 })));

  for (const owner of Object.values(owners)) {
    const pieces = audiences.map((audience, i) => ({ userId: owner.id, releaseGroupId: albums[i]!.id, audience }));
    await db.insert(favorite).values(pieces);
    await db.insert(listenEntry).values(pieces.map((piece) => ({ ...piece, listenContext: "first_listen" })));
    await db.insert(collectionEntry).values(pieces.map((piece) => ({ ...piece, format: "vinyl" })));
    const lists = await db
      .insert(userList)
      .values(audiences.map((audience) => ({ ownerId: owner.id, entityType: "release-group", title: `Smoke lista ${audience}`, audience })))
      .returning({ id: userList.id });
    await db.insert(userListItem).values(lists.map(({ id }, i) => ({ listId: id, releaseGroupId: albums[i]!.id, position: 1 })));
    await db.insert(rating).values({ userId: owner.id, releaseGroupId: albums[0]!.id, stars: "4.0" });
    await db.insert(review).values({ userId: owner.id, releaseGroupId: albums[0]!.id, body: "Smoke reseña de acceso" });
    await db.insert(userFollow).values([
      { followerId: viewers.follower.id, followedId: owner.id, status: "accepted" },
      { followerId: viewers.requester.id, followedId: owner.id, status: "pending" },
    ]);
    await db.insert(userBlock).values([
      { blockerId: owner.id, blockedId: viewers.blockedByOwner.id },
      { blockerId: viewers.blocker.id, blockedId: owner.id },
    ]);
  }
  return { owners, viewers };
}
