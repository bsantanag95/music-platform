// Fuentes de participantes tomadas de las listas oficiales (openspec: add-tournament-entrant-sources, D2 y D3): las listas editoriales
// publicadas del tipo pedido y los ids de una, en su orden. Incluye las colecciones de Explorar (también son listas oficiales), que es
// por donde entran los criterios por género o década que ya generan las plantillas.

import { and, asc, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { userList, userListItem } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import type { BracketEntityType } from "@/services/laminas/brackets";

export const LIST_SOURCE_MIN = 4;
/** Listas que se ofrecen: decenas en la práctica. */
export const LIST_SOURCES_MAX = 200;

const COLUMN = {
  artist: userListItem.artistId,
  "release-group": userListItem.releaseGroupId,
  recording: userListItem.recordingId,
} as const;

/** Una lista oficial publicada, visible y del tipo pedido (subconsulta común a la lista y a sus ítems). */
function officialPublished(entityType: BracketEntityType) {
  return and(
    eq(userList.isOfficial, true),
    eq(userList.audience, "public"),
    eq(userList.moderationStatus, "visible"),
    eq(userList.kind, "standard"),
    eq(userList.entityType, entityType),
    isNull(userList.officialWithdrawnAt),
  );
}

export interface ListSource {
  id: string;
  title: string;
  /** Ítems de la lista. */
  count: number;
}

/** Las listas oficiales publicadas del tipo con 4 o más ítems, las más recientes primero. */
export async function listOfficialListSources(entityType: BracketEntityType): Promise<ListSource[]> {
  const column = COLUMN[entityType];
  return db
    .select({ id: userList.id, title: userList.title, count: sql<number>`count(${column})::int` })
    .from(userList)
    .innerJoin(userListItem, eq(userListItem.listId, userList.id))
    .where(officialPublished(entityType))
    .groupBy(userList.id)
    .having(sql`count(${column}) >= ${LIST_SOURCE_MIN}`)
    .orderBy(desc(userList.officialPublishedAt), asc(userList.id))
    .limit(LIST_SOURCES_MAX);
}

/** Ids de los ítems de una lista oficial, en su orden; `LIST_NOT_FOUND` si no es una lista oficial publicada de ese tipo. */
export async function officialListEntrantIds(entityType: BracketEntityType, listId: string): Promise<string[]> {
  const [list] = await db.select({ id: userList.id }).from(userList).where(and(eq(userList.id, listId), officialPublished(entityType))).limit(1);
  if (!list) throw new ApiError("LIST_NOT_FOUND", 404, "La lista no existe");
  const column = COLUMN[entityType];
  const rows = await db.select({ id: column }).from(userListItem).where(eq(userListItem.listId, listId)).orderBy(asc(userListItem.position));
  return [...new Set(rows.flatMap((row) => (row.id ? [row.id] : [])))];
}
