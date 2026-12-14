// Tier lists y Tops de la comunidad (openspec: split-play-hub-phase1, spec community-tier-lists): lo que lista la pestaña de Listas. Usa la
// visibilidad del descubrimiento de listas y solo incluye los que tienen algo para ver: una tier list con un ítem ubicado en un nivel, o
// un Top con un puesto ocupado. La bandeja de una tier list no se publica, así que no cuenta.

import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { appUser, recording, releaseGroup, userFollow, userList, userListItem } from "@/db/schema";
import { LISTING_PAGE_SIZE } from "@/lib/listing";
import { scheduleCoverMirrorsForUrls } from "@/services/catalog/cover-mirror";
import { publicListBaseConditions } from "@/services/lists/discovery";
import { LIST_ITEM_SONG_COVER } from "@/services/lists/lists";
import { resolveImageUrls } from "@/services/storage/avatar-urls";
import { tierPreviewOf, tierPreviewsFor, type ArtistTierListSummary } from "./artist-tier-lists";

/** La destacada sale de las actualizadas en estos días (design D5). */
export const FEATURED_TIER_WINDOW_DAYS = 30;
/** Primeros puestos en la tarjeta de un Top: tantas filas como niveles en la de una tier list. */
const TOP_PREVIEW_ITEMS = 3;
/** Niveles y carátulas por nivel de la destacada, que tiene más lugar. */
const FEATURED_TIERS = 5;
const FEATURED_ITEMS_PER_TIER = 8;

export const RANKING_FORMATS = ["tier", "top"] as const;
export type RankingFormat = (typeof RANKING_FORMATS)[number];
export const RANKING_ENTITY_TYPES = ["release-group", "recording"] as const;
export type RankingEntityType = (typeof RANKING_ENTITY_TYPES)[number];

export interface CommunityTop extends Omit<ArtistTierListSummary, "placedCount" | "preview"> {
  itemCount: number;
  /** Los primeros puestos, en orden. */
  items: { id: string; title: string; coverThumbUrl: string | null }[];
}

export type CommunityRanking = ({ kind: "tier" } & ArtistTierListSummary) | ({ kind: "top" } & CommunityTop);

export interface RankingFilters {
  format?: RankingFormat;
  entityType?: RankingEntityType;
  /** Solo de cuentas que sigue quien mira; sin sesión se ignora. */
  following?: boolean;
  /** Sin las de quien mira (Inicio). */
  excludeOwn?: boolean;
  /** La destacada, para no repetirla en el listado. */
  excludeId?: string;
}

/** Tiene algo que mostrar: en una tier list, ubicado en un nivel. */
const hasContent = sql`exists (
  select 1 from ${userListItem}
  where ${userListItem.listId} = ${userList.id} and (${userList.kind} = 'top' or ${userListItem.tier} is not null)
)`;

function conditions(readerId: string | null, filters: RankingFilters): (SQL | undefined)[] {
  return [
    ...publicListBaseConditions(readerId, filters.format ?? RANKING_FORMATS),
    hasContent,
    filters.entityType ? eq(userList.entityType, filters.entityType) : undefined,
    filters.excludeId ? sql`${userList.id} <> ${filters.excludeId}` : undefined,
    filters.excludeOwn && readerId ? sql`${userList.ownerId} <> ${readerId}` : undefined,
    filters.following && readerId
      ? inArray(
          userList.ownerId,
          db.select({ id: userFollow.followedId }).from(userFollow).where(and(eq(userFollow.followerId, readerId), eq(userFollow.status, "accepted"))),
        )
      : undefined,
  ];
}

const COLUMNS = {
  id: userList.id,
  kind: userList.kind,
  title: userList.title,
  entityType: userList.entityType,
  updatedAt: userList.updatedAt,
  tierLabels: userList.tierLabels,
  username: appUser.username,
  displayName: appUser.displayName,
  avatarImageId: appUser.avatarImageId,
};

type Row = {
  id: string;
  kind: string;
  title: string;
  entityType: string;
  updatedAt: Date;
  tierLabels: string[] | null;
  username: string;
  displayName: string | null;
  avatarImageId: string | null;
};

export async function countCommunityRankings(readerId: string | null, filters: RankingFilters = {}): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(userList)
    .innerJoin(appUser, eq(userList.ownerId, appUser.id))
    .where(and(...conditions(readerId, filters)));
  return row?.n ?? 0;
}

/** Los actualizados más recientemente primero. */
export async function listCommunityRankings(
  readerId: string | null,
  filters: RankingFilters = {},
  { limit = LISTING_PAGE_SIZE, offset = 0 }: { limit?: number; offset?: number } = {},
): Promise<CommunityRanking[]> {
  const rows = await db
    .select(COLUMNS)
    .from(userList)
    .innerJoin(appUser, eq(userList.ownerId, appUser.id))
    .where(and(...conditions(readerId, filters)))
    .orderBy(desc(userList.updatedAt), desc(userList.id))
    .limit(limit)
    .offset(offset);
  return withPreviews(rows);
}

/** La tier list destacada: de las actualizadas en los últimos 30 días, la que ubicó más ítems. `null` si no hay ninguna. */
export async function getFeaturedTierList(readerId: string | null): Promise<Extract<CommunityRanking, { kind: "tier" }> | null> {
  const placed = sql`(select count(*) from ${userListItem} where ${userListItem.listId} = ${userList.id} and ${userListItem.tier} is not null)`;
  const rows = await db
    .select(COLUMNS)
    .from(userList)
    .innerJoin(appUser, eq(userList.ownerId, appUser.id))
    .where(
      and(...conditions(readerId, { format: "tier" }), sql`${userList.updatedAt} > now() - make_interval(days => ${FEATURED_TIER_WINDOW_DAYS})`),
    )
    .orderBy(sql`${placed} desc`, desc(userList.updatedAt), desc(userList.id))
    .limit(1);
  const [featured] = await withPreviews(rows, { tiers: FEATURED_TIERS, itemsPerTier: FEATURED_ITEMS_PER_TIER });
  return featured?.kind === "tier" ? featured : null;
}

/** Vistas previas y avatares por lote: como mucho tres consultas, sin importar cuántas tarjetas haya. */
async function withPreviews(rows: Row[], size: { tiers?: number; itemsPerTier?: number } = {}): Promise<CommunityRanking[]> {
  if (rows.length === 0) return [];
  const idsOf = (kind: RankingFormat) => rows.filter((row) => row.kind === kind).map((row) => row.id);
  const [tiers, tops, avatars] = await Promise.all([
    idsOf("tier").length > 0 ? tierPreviewsFor(idsOf("tier"), size.itemsPerTier) : new Map(),
    topPreviewsFor(idsOf("top")),
    resolveImageUrls(rows.map((row) => row.avatarImageId)),
  ]);
  return rows.map((row) => {
    const base = {
      id: row.id,
      title: row.title,
      entityType: row.entityType as RankingEntityType,
      updatedAt: row.updatedAt.toISOString(),
      owner: {
        username: row.username,
        displayName: row.displayName,
        avatarUrl: row.avatarImageId ? (avatars.get(row.avatarImageId) ?? null) : null,
      },
    };
    return row.kind === "tier"
      ? { kind: "tier", ...base, ...tierPreviewOf(row.tierLabels, tiers.get(row.id), size.tiers) }
      : { kind: "top", ...base, ...(tops.get(row.id) ?? { itemCount: 0, items: [] }) };
  });
}

/** Cuántos puestos tiene cada Top y los primeros, con su carátula. */
async function topPreviewsFor(ids: string[]): Promise<Map<string, Pick<CommunityTop, "itemCount" | "items">>> {
  const result = new Map<string, Pick<CommunityTop, "itemCount" | "items">>();
  if (ids.length === 0) return result;
  const rows = await db
    .select({
      listId: userListItem.listId,
      id: userListItem.id,
      title: sql<string>`coalesce(${releaseGroup.title}, ${recording.title}, '')`,
      coverThumbUrl: sql<string | null>`coalesce(${releaseGroup.coverThumbUrl}, ${LIST_ITEM_SONG_COVER})`,
    })
    .from(userListItem)
    .leftJoin(releaseGroup, eq(userListItem.releaseGroupId, releaseGroup.id))
    .leftJoin(recording, eq(userListItem.recordingId, recording.id))
    .where(inArray(userListItem.listId, ids))
    .orderBy(asc(userListItem.listId), asc(userListItem.position));
  for (const { listId, ...item } of rows) {
    const entry = result.get(listId) ?? { itemCount: 0, items: [] };
    result.set(listId, entry);
    entry.itemCount += 1;
    if (entry.items.length < TOP_PREVIEW_ITEMS) entry.items.push(item);
  }
  // Carátulas que siguen siendo un hotlink a Cover Art Archive: se espejan al terminar la respuesta, como en el resto de las listas.
  scheduleCoverMirrorsForUrls([...result.values()].flatMap((entry) => entry.items.map((item) => item.coverThumbUrl)));
  return result;
}
