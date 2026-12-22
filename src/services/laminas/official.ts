// Torneos oficiales (openspec: add-official-tournaments). Un cuadro de la cuenta curadora (`@exploracion`) es el origen de un torneo
// oficial: lo arma un admin (`editorial.publish`), nace privado y se publica o retira con su propia acción, que deja rastro en
// `editorial_action`. Un cuadro oficial no se juega desde su página: se juega con "Arma la tuya", así que no tiene elecciones ni campeón.
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { tournament, userList } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { requirePermissionForUser, userHasPermission } from "@/services/auth/authorization";
import { createBracket, getOwnedBracket, type BracketDetail } from "@/services/laminas/brackets";
import { findCuratorAccountId, requireCuratorAccountId } from "@/services/laminas/official-account";
import { recordEditorialAction } from "@/services/lists/editorial";

type CreateParams = Parameters<typeof createBracket>[1];

/**
 * Quién es el dueño a efectos de las rutas de un cuadro: quien llama, salvo que el cuadro sea de la cuenta curadora y quien llama pueda
 * publicar contenido oficial; entonces actúa en nombre de la cuenta. Sin permiso (o en un cuadro ajeno) devuelve a quien llama y lo
 * demás responde 404 como siempre.
 */
export async function actingBracketOwner(actorId: string, id: string): Promise<string> {
  const [row] = await db
    .select({ ownerId: userList.ownerId })
    .from(userList)
    .where(and(eq(userList.id, id), eq(userList.kind, "bracket")))
    .limit(1);
  if (!row || row.ownerId === actorId) return actorId;
  if ((await findCuratorAccountId()) !== row.ownerId) return actorId;
  return (await userHasPermission(actorId, "editorial.publish")) ? row.ownerId : actorId;
}

/**
 * Arma un torneo oficial: un cuadro de la cuenta curadora, sin publicar. La siembra es el orden elegido: la cuenta no tiene notas y no
 * se leen las del admin. Las fuentes son datos públicos del catálogo (el buscador y la discografía de un artista).
 */
export async function createOfficialBracket(actorId: string, params: CreateParams): Promise<BracketDetail> {
  await requirePermissionForUser(actorId, "editorial.publish");
  const created = await createBracket(await requireCuratorAccountId(), params);
  await recordEditorialAction(created.id, actorId, "create");
  return created;
}

async function setOfficialAudience(actorId: string, id: string, audience: "public" | "private"): Promise<BracketDetail> {
  await requirePermissionForUser(actorId, "editorial.publish");
  const curatorId = await requireCuratorAccountId();
  const [changed] = await db
    .update(userList)
    .set({ audience })
    .where(and(eq(userList.id, id), eq(userList.ownerId, curatorId), eq(userList.kind, "bracket"), eq(userList.moderationStatus, "visible")))
    .returning({ id: userList.id });
  if (!changed) throw new ApiError("LAMINA_NOT_FOUND", 404, "El torneo oficial no existe");
  await recordEditorialAction(id, actorId, audience === "public" ? "publish" : "withdraw");
  return getOwnedBracket(id, curatorId);
}

/** Lo hace público: la página del torneo existe, se lista y cualquiera lo juega con "Arma la tuya". */
export const publishOfficialBracket = (actorId: string, id: string) => setOfficialAudience(actorId, id, "public");

/** Lo retira sin tocar los cuadros de quienes ya lo jugaron. */
export const withdrawOfficialBracket = (actorId: string, id: string) => setOfficialAudience(actorId, id, "private");

export type OfficialBracketState = "draft" | "published" | "withdrawn";

export interface OfficialBracketSummary {
  id: string;
  title: string;
  entityType: "artist" | "release-group" | "recording";
  size: number;
  state: OfficialBracketState;
  plays: number;
  createdAt: string;
  author: { username: string; displayName: string | null } | null;
}

/** Los torneos oficiales para `/admin`: sin publicar, publicados y retirados. */
export async function listOfficialBrackets(): Promise<OfficialBracketSummary[]> {
  const curatorId = await findCuratorAccountId();
  if (!curatorId) return [];
  const rows = await db
    .select({
      id: userList.id,
      title: userList.title,
      entityType: userList.entityType,
      size: tournament.size,
      audience: userList.audience,
      plays: tournament.plays,
      createdAt: userList.createdAt,
      everPublished: sql<boolean>`EXISTS (SELECT 1 FROM editorial_action a WHERE a.list_id = "user_list"."id" AND a.action = 'publish')`,
      authorUsername: sql<string | null>`(SELECT u.username FROM editorial_action a JOIN app_user u ON u.id = a.actor_id WHERE a.list_id = "user_list"."id" AND a.action = 'create' LIMIT 1)`,
      authorDisplayName: sql<string | null>`(SELECT u.display_name FROM editorial_action a JOIN app_user u ON u.id = a.actor_id WHERE a.list_id = "user_list"."id" AND a.action = 'create' LIMIT 1)`,
    })
    .from(userList)
    .innerJoin(tournament, eq(tournament.id, userList.tournamentId))
    .where(and(eq(userList.ownerId, curatorId), eq(userList.kind, "bracket")))
    .orderBy(desc(userList.createdAt));
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    entityType: row.entityType as OfficialBracketSummary["entityType"],
    size: row.size,
    state: row.audience === "public" ? "published" : row.everPublished ? "withdrawn" : "draft",
    plays: row.plays,
    createdAt: row.createdAt.toISOString(),
    author: row.authorUsername ? { username: row.authorUsername, displayName: row.authorDisplayName } : null,
  }));
}
