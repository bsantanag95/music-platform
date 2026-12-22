import { cache } from "react";
import { LISTING_PAGE_SIZE } from "@/lib/listing";
import { getProfileByUsername } from "@/services/social/profiles";
import { audiencesForProfile } from "@/services/social/visibility";
import { countMyGames, listMyGames, type GameTab, type GameVisibility, type MyGame, type MyGameCounts } from "./my-games";

// Los juegos de un perfil (openspec: redesign-profile-tournaments, spec profile-tournaments): lo que la persona creó y quien mira puede ver,
// con las mismas fuentes y el mismo estado que «Mis juegos». Sin tier lists ni Tops. Nada si quien mira no puede ver el perfil.

export const PROFILE_GAME_TABS = ["brackets", "live", "leagues", "duels"] as const satisfies readonly GameTab[];
export type ProfileGameTab = (typeof PROFILE_GAME_TABS)[number];

/** Juegos en la sección del perfil. */
export const PROFILE_GAMES_SHOWN = 6;

interface ProfileScope {
  ownerId: string;
  /** `undefined` para la dueña: ve también lo oculto y sus cuadros «Solo yo». */
  visibility: GameVisibility | undefined;
}

/** A quién pertenecen los juegos y qué se ve. `null` si quien mira no puede ver nada del perfil. */
const scopeOf = cache(async (username: string, viewerId: string | null): Promise<ProfileScope | null> => {
  const profile = await getProfileByUsername(username, viewerId);
  const audiences = audiencesForProfile(profile);
  if (audiences.length === 0) return null;
  return { ownerId: profile.id, visibility: profile.relation === "self" ? undefined : { audiences } };
});

export async function countProfileGames(username: string, viewerId: string | null): Promise<MyGameCounts | null> {
  const scope = await scopeOf(username, viewerId);
  return scope ? countMyGames(scope.ownerId, scope.visibility, PROFILE_GAME_TABS) : null;
}

export async function listProfileGames(
  username: string,
  viewerId: string | null,
  { tab, limit = LISTING_PAGE_SIZE, offset = 0 }: { tab?: ProfileGameTab; limit?: number; offset?: number } = {},
): Promise<MyGame[]> {
  const scope = await scopeOf(username, viewerId);
  if (!scope) return [];
  return listMyGames(scope.ownerId, { tab, limit, offset, visibility: scope.visibility, tabs: PROFILE_GAME_TABS, faces: true });
}

export function totalOf(counts: MyGameCounts | null): number {
  return counts ? PROFILE_GAME_TABS.reduce((sum, tab) => sum + counts[tab], 0) : 0;
}
