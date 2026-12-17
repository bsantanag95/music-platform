import { cache } from "react";
import { and, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import {
  PROFILE_VISIBILITIES,
  type Audience,
  type FollowRelation,
  type ProfileVisibility,
} from "./types";
import { getRelationBetween, isBlocking, relationsFor } from "./relations";
import { activeUserCondition } from "@/services/auth/account-status";
import { resolveImageUrls } from "@/services/storage/avatar-urls";
import { countFollowedFollowersOf } from "@/services/profiles/affinity";

export interface OwnProfile {
  id: string;
  username: string;
  displayName: string | null;
  email: string;
  profileVisibility: ProfileVisibility;
  /** Audiencia por defecto del contenido nuevo; `null` = según el tipo. */
  defaultAudience: Audience | null;
}

export interface PublicProfile {
  id: string;
  username: string;
  displayName: string | null;
  profileVisibility: ProfileVisibility;
  relation: FollowRelation;
  /** true si el visitante es quien bloqueó al dueño del perfil (acción de desbloquear disponible). */
  blockedByMe: boolean;
  accessible: boolean;
}

export async function getOwnProfile(userId: string): Promise<OwnProfile> {
  const [user] = await db
    .select({
      id: appUser.id,
      username: appUser.username,
      displayName: appUser.displayName,
      email: appUser.email,
      profileVisibility: appUser.profileVisibility,
      defaultAudience: appUser.defaultAudience,
    })
    .from(appUser)
    .where(eq(appUser.id, userId))
    .limit(1);
  if (!user) throw new ApiError("USER_NOT_FOUND", 404, "Usuario no encontrado");
  return serializeOwnProfile(user);
}

export async function updateProfileVisibility(
  userId: string,
  visibility: ProfileVisibility,
): Promise<OwnProfile> {
  if (!PROFILE_VISIBILITIES.includes(visibility)) {
    throw new ApiError(
      "VALIDATION_ERROR",
      400,
      "La visibilidad de perfil no es válida",
    );
  }
  const [user] = await db
    .update(appUser)
    .set({ profileVisibility: visibility })
    .where(eq(appUser.id, userId))
    .returning({
      id: appUser.id,
      username: appUser.username,
      displayName: appUser.displayName,
      email: appUser.email,
      profileVisibility: appUser.profileVisibility,
      defaultAudience: appUser.defaultAudience,
    });
  if (!user) throw new ApiError("USER_NOT_FOUND", 404, "Usuario no encontrado");
  return serializeOwnProfile(user);
}

// `cache()` comparte la resolución (cuenta, relación y bloqueo) dentro de una misma petición: el perfil la pide una vez por
// sección. La clave son los dos argumentos, así que nunca se mezcla lo que ve un visitante con lo que ve otro (ni la vista
// anónima de «cómo te ven»), y nada sobrevive a la petición. Fuera de un render de servidor (route handlers, scripts) React no
// memoiza: cada llamada lee el bloqueo y el seguimiento vigentes. El objeto es compartido: quien lo recibe no debe mutarlo.
export const getProfileByUsername = cache(async function getProfileByUsername(
  username: string,
  viewerId: string | null,
): Promise<Readonly<PublicProfile>> {
  const [user] = await db
    .select({
      id: appUser.id,
      username: appUser.username,
      displayName: appUser.displayName,
      profileVisibility: appUser.profileVisibility,
    })
    .from(appUser)
    .where(and(eq(appUser.username, username), activeUserCondition()))
    .limit(1);
  if (!user) throw new ApiError("USER_NOT_FOUND", 404, "Usuario no encontrado");

  const visibility = user.profileVisibility as ProfileVisibility;
  const relation = await getRelationBetween(viewerId, user.id);
  const blockedByMe = viewerId ? await isBlocking(viewerId, user.id) : false;
  const accessible =
    visibility === "public" || relation === "self" || relation === "following";

  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    profileVisibility: visibility,
    relation,
    blockedByMe,
    accessible,
  };
});

export async function searchUsers(
  query: string,
  viewerId: string | null,
  page = 1,
  pageSize = 20,
) {
  const q = query.trim();
  if (!q)
    throw new ApiError(
      "VALIDATION_ERROR",
      400,
      "El término de búsqueda es obligatorio",
    );
  if (page < 1 || pageSize < 1 || pageSize > 50) {
    throw new ApiError("VALIDATION_ERROR", 400, "La paginación no es válida");
  }

  const rows = await db
    .select({
      id: appUser.id,
      username: appUser.username,
      displayName: appUser.displayName,
      profileVisibility: appUser.profileVisibility,
      avatarImageId: appUser.avatarImageId,
    })
    .from(appUser)
    .where(
      and(
        or(
          ilike(appUser.username, `%${q}%`),
          ilike(appUser.displayName, `%${q}%`),
        ),
        activeUserCondition(),
      ),
    )
    .orderBy(appUser.username)
    .limit(pageSize + 1)
    .offset((page - 1) * pageSize);

  const slice = rows.slice(0, pageSize);
  const relations = await relationsFor(
    viewerId,
    slice.map((row) => row.id),
  );

  const ids = slice.map((row) => row.id);
  const [avatarUrls, followers, inCommon] = await Promise.all([
    resolveImageUrls(slice.map((row) => row.avatarImageId)),
    followerCounts(slice.filter((row) => row.profileVisibility === "public").map((row) => row.id)),
    viewerId ? countFollowedFollowersOf(viewerId, ids) : Promise.resolve(new Map<string, number>()),
  ]);
  return {
    users: slice.map((row) => ({
      id: row.id,
      username: row.username,
      displayName: row.displayName,
      profileVisibility: row.profileVisibility as ProfileVisibility,
      relation: (relations.get(row.id) ?? "none") as FollowRelation,
      avatarUrl: row.avatarImageId ? (avatarUrls.get(row.avatarImageId) ?? null) : null,
      // Para reconocer a alguien en la lista (openspec: refine-search-results-phase3): seguidores solo de perfiles
      // públicos y, con sesión, cuántas de las personas que sigues lo siguen (la cifra, nunca quiénes).
      followersCount: row.profileVisibility === "public" ? (followers.get(row.id) ?? 0) : null,
      inCommon: inCommon.get(row.id) ?? 0,
    })),
    page,
    pageSize,
    hasNext: rows.length > pageSize,
  };
}

/** Seguidores aceptados de cuentas activas, en una consulta. */
async function followerCounts(ids: string[]): Promise<Map<string, number>> {
  if (ids.length === 0) return new Map();
  const rows = await db.execute<{ id: string; n: number }>(sql`
    SELECT f.followed_id AS id, count(*)::int AS n
    FROM user_follow f JOIN app_user u ON u.id = f.follower_id AND u.deactivated_at IS NULL
    WHERE f.status = 'accepted' AND f.followed_id IN (${sql.join(
      ids.map((id) => sql`${id}::uuid`),
      sql`, `,
    )})
    GROUP BY f.followed_id`);
  return new Map(rows.map((row) => [row.id, Number(row.n)]));
}

function serializeOwnProfile(user: {
  id: string;
  username: string;
  displayName: string | null;
  email: string;
  profileVisibility: string;
  defaultAudience: string | null;
}): OwnProfile {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    profileVisibility: user.profileVisibility as ProfileVisibility,
    defaultAudience: user.defaultAudience as Audience | null,
  };
}
