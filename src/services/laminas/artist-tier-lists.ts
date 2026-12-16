// Tier lists de un artista (openspec: add-artist-community-tiers, spec artist-tier-lists, design D3–D4): las tier lists de la gente
// cuyos ítems ubicados son todos de ese artista (crédito principal), con la misma visibilidad que el descubrimiento de listas. La
// pertenencia se deriva de los ítems en cada consulta: no se guarda el artista en la tier list, así que cubre igual las armadas desde la
// discografía, desde un disco, desde una lista o a mano, y deja de contar si después se suma otro artista.

import { and, desc, eq, inArray, ne, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { appUser, credit, recording, releaseGroup, userList, userListItem, type UserListRow } from "@/db/schema";
import { DEFAULT_TIER_LABELS } from "@/lib/laminas/tiers";
import { scheduleCoverMirrorsForUrls } from "@/services/catalog/cover-mirror";
import { assertPagination, publicListBaseConditions } from "@/services/lists/discovery";
import { LIST_ITEM_SONG_COVER } from "@/services/lists/lists";
import { resolveImageUrls } from "@/services/storage/avatar-urls";
import type { TierListEntityType } from "./tiers";

/** Tier lists de otras personas en la sección Comunidad del artista. */
export const ARTIST_TIER_SHELF_SIZE = 3;
/** Tier lists por página en `/artist/<id>/tier-lists`. */
export const ARTIST_TIER_PAGE_SIZE = 24;
/** Niveles con ítems que muestra la vista previa de cada tarjeta, y carátulas por nivel. */
const PREVIEW_TIERS = 3;
const PREVIEW_ITEMS_PER_TIER = 4;

export interface ArtistTierListPreviewTier {
  /** 0 = S … 6 = F: da el color. */
  tier: number;
  /** Etiqueta que eligió el dueño para ese nivel. */
  label: string;
  items: { id: string; title: string; coverThumbUrl: string | null }[];
}

export interface ArtistTierListSummary {
  id: string;
  title: string;
  entityType: TierListEntityType;
  updatedAt: string;
  owner: { username: string; displayName: string | null; avatarUrl: string | null };
  /** Ítems ubicados en un nivel (la bandeja no se publica). */
  placedCount: number;
  preview: ArtistTierListPreviewTier[];
}

/** El ítem tiene a ese artista como crédito principal, sobre el disco o la canción. */
function creditedTo(artistId: string | SQL): SQL {
  return sql`exists (
    select 1 from ${credit}
    where ${credit.artistId} = ${artistId}
      and ${credit.role} = 'primary'
      and (${credit.releaseGroupId} = ${userListItem.releaseGroupId} or ${credit.recordingId} = ${userListItem.recordingId})
  )`;
}

/**
 * La tier list es de ese artista: al menos un ítem del artista y ninguno de otro. Para las ajenas solo cuentan los ítems ubicados (la
 * bandeja no se publica); para la propia cuenta también la bandeja, porque recién armada desde una discografía sin notas está toda ahí.
 *
 * «Al menos un ítem del artista» se resuelve partiendo del artista (sus créditos → los ítems → las tier lists candidatas) y no revisando
 * cada tier list del sitio: con 10 000 tier lists y un artista con 100, el conteo bajó de ~550 a ~19 ms y la página de ~310 a ~27 ms
 * (EXPLAIN ANALYZE en la BD de scratch, design de add-artist-community-tiers, tarea 3.5). El `not exists` corre solo sobre las candidatas.
 * El costo crece con las tier lists del artista, no con las del sitio. Límite conocido: un artista con miles (3 334 de 10 000 en la medición)
 * tarda ~400 ms en el conteo y en la página, porque se filtran todas antes de ordenar; si llega a pasar, materializar la pertenencia.
 */
export function tierListOfArtistCondition(artistId: string | SQL, { includeTray }: { includeTray: boolean }): SQL {
  const counted = includeTray ? sql`true` : sql`${userListItem.tier} is not null`;
  const placedOnly = includeTray ? sql`true` : sql`i.tier is not null`;
  return sql`${userList.id} in (
      select i.list_id from ${userListItem} i join ${credit} c on c.release_group_id = i.release_group_id
      where c.artist_id = ${artistId} and c.role = 'primary' and ${placedOnly}
      union
      select i.list_id from ${userListItem} i join ${credit} c on c.recording_id = i.recording_id
      where c.artist_id = ${artistId} and c.role = 'primary' and ${placedOnly}
    )
    and not exists (
      select 1 from ${userListItem}
      where ${userListItem.listId} = ${userList.id} and ${counted} and not ${creditedTo(artistId)}
    )`;
}

function visibleConditions(artistId: string, readerId: string | null): (SQL | undefined)[] {
  return [...publicListBaseConditions(readerId, "tier"), tierListOfArtistCondition(artistId, { includeTray: false })];
}

/** Cantidad de tier lists del artista visibles para quien mira. */
export async function countArtistTierLists(artistId: string, readerId: string | null): Promise<number> {
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(userList)
    .innerJoin(appUser, eq(userList.ownerId, appUser.id))
    .where(and(...visibleConditions(artistId, readerId)));
  return row?.n ?? 0;
}

/** Una página de tier lists del artista, de la actualizada más recientemente a la más antigua. */
export async function listArtistTierLists(
  artistId: string,
  readerId: string | null,
  page = 1,
  pageSize = ARTIST_TIER_SHELF_SIZE,
  /** Deja fuera las de esta persona (la sección Comunidad muestra la propia en su bloque, redesign-artist-community-board). */
  excludeOwnerId: string | null = null,
): Promise<ArtistTierListSummary[]> {
  assertPagination(page, pageSize);
  const rows = await db
    .select({
      id: userList.id,
      title: userList.title,
      entityType: userList.entityType,
      updatedAt: userList.updatedAt,
      tierLabels: userList.tierLabels,
      username: appUser.username,
      displayName: appUser.displayName,
      avatarImageId: appUser.avatarImageId,
    })
    .from(userList)
    .innerJoin(appUser, eq(userList.ownerId, appUser.id))
    .where(and(...visibleConditions(artistId, readerId), excludeOwnerId ? ne(userList.ownerId, excludeOwnerId) : undefined))
    .orderBy(desc(userList.updatedAt), desc(userList.id))
    .limit(pageSize)
    .offset((page - 1) * pageSize);
  if (rows.length === 0) return [];

  const ids = rows.map((row) => row.id);
  const [previews, avatars] = await Promise.all([tierPreviewsFor(ids), resolveImageUrls(rows.map((row) => row.avatarImageId))]);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    entityType: row.entityType as TierListEntityType,
    updatedAt: row.updatedAt.toISOString(),
    owner: {
      username: row.username,
      displayName: row.displayName,
      avatarUrl: row.avatarImageId ? (avatars.get(row.avatarImageId) ?? null) : null,
    },
    ...tierPreviewOf(row.tierLabels, previews.get(row.id)),
  }));
}

/** Cuántos ubicó y sus primeros niveles con ítems, con las etiquetas de esa tier list. */
export function tierPreviewOf(
  tierLabels: string[] | null,
  placed: { count: number; tiers: Map<number, PreviewItems> } | undefined,
  maxTiers = PREVIEW_TIERS,
): Pick<ArtistTierListSummary, "placedCount" | "preview"> {
  const labels = tierLabels ?? [...DEFAULT_TIER_LABELS];
  return {
    placedCount: placed?.count ?? 0,
    preview: [...(placed?.tiers.entries() ?? [])]
      .sort(([a], [b]) => a - b)
      .slice(0, maxTiers)
      .map(([tier, items]) => ({ tier, label: labels[tier] ?? DEFAULT_TIER_LABELS[tier]!, items })),
  };
}

type PreviewItems = ArtistTierListPreviewTier["items"];

/** Ítems ubicados y las primeras carátulas de cada nivel, para todas las tier lists de la página en una sola consulta. */
export async function tierPreviewsFor(ids: string[], itemsPerTier = PREVIEW_ITEMS_PER_TIER): Promise<Map<string, { count: number; tiers: Map<number, PreviewItems> }>> {
  const cover = sql<string | null>`coalesce(${releaseGroup.coverThumbUrl}, ${LIST_ITEM_SONG_COVER})`;
  const title = sql<string>`coalesce(${releaseGroup.title}, ${recording.title}, '')`;
  const rows = await db
    .select({
      listId: userListItem.listId,
      itemId: userListItem.id,
      tier: userListItem.tier,
      title,
      cover,
      rn: sql<number>`row_number() over (partition by ${userListItem.listId}, ${userListItem.tier} order by ${userListItem.position})`,
    })
    .from(userListItem)
    .leftJoin(releaseGroup, eq(userListItem.releaseGroupId, releaseGroup.id))
    .leftJoin(recording, eq(userListItem.recordingId, recording.id))
    .where(and(inArray(userListItem.listId, ids), sql`${userListItem.tier} is not null`));

  const result = new Map<string, { count: number; tiers: Map<number, PreviewItems> }>();
  const covers: (string | null)[] = [];
  // En el orden del nivel: la ventana numera por posición, pero la consulta no garantiza el orden de las filas.
  for (const row of [...rows].sort((a, b) => Number(a.rn) - Number(b.rn))) {
    if (row.tier === null) continue;
    const entry = result.get(row.listId) ?? { count: 0, tiers: new Map<number, PreviewItems>() };
    result.set(row.listId, entry);
    entry.count += 1;
    if (Number(row.rn) > itemsPerTier) continue;
    const items = entry.tiers.get(row.tier) ?? [];
    entry.tiers.set(row.tier, items);
    items.push({ id: row.itemId, title: row.title, coverThumbUrl: row.cover });
    covers.push(row.cover);
  }
  // Carátulas que siguen siendo un hotlink a Cover Art Archive: se espejan al terminar la respuesta, como en el resto de las listas.
  scheduleCoverMirrorsForUrls(covers);
  return result;
}

/**
 * La tier list propia más reciente de ese artista, con cualquier audiencia, para «Ver la tuya» en lugar de crear otra. Cuenta la bandeja:
 * una armada desde la discografía sin notas todavía no tiene nada ubicado.
 */
export async function findOwnArtistTierList(artistId: string, ownerId: string): Promise<{ id: string } | null> {
  const [row] = await db
    .select({ id: userList.id })
    .from(userList)
    .where(and(eq(userList.ownerId, ownerId), eq(userList.kind, "tier"), tierListOfArtistCondition(artistId, { includeTray: true })))
    .orderBy(desc(userList.updatedAt), desc(userList.id))
    .limit(1);
  return row ?? null;
}

export interface OwnArtistTierList {
  id: string;
  audience: UserListRow["audience"];
  /** Ítems ubicados en un nivel: 0 si sigue toda en la bandeja. */
  placedCount: number;
  preview: ArtistTierListPreviewTier[];
}

/** La tier list propia de ese artista con lo que muestra la sección Comunidad: quién la ve, cuántos ubicó y sus primeros niveles. */
export async function getOwnArtistTierList(artistId: string, ownerId: string): Promise<OwnArtistTierList | null> {
  const own = await findOwnArtistTierList(artistId, ownerId);
  if (!own) return null;
  const [[row], previews] = await Promise.all([
    db.select({ audience: userList.audience, tierLabels: userList.tierLabels }).from(userList).where(eq(userList.id, own.id)),
    tierPreviewsFor([own.id]),
  ]);
  if (!row) return null;
  return { id: own.id, audience: row.audience, ...tierPreviewOf(row.tierLabels, previews.get(own.id)) };
}
