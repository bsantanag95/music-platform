import { and, asc, eq, inArray, isNull, notInArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { withEntityLock, type Tx } from "@/db/entity-sync";
import { isUniqueViolation } from "@/db/errors";
import {
  artistLink,
  catalogCurationAction,
  credit,
  release,
  releaseEdition,
  releaseGroup,
  watchLink,
  watchLinkClickDaily,
} from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { releaseGroupHasVideo, isVideoFormat } from "@/lib/video-formats";
import {
  WATCH_MB_RELATION_TYPES,
  WATCH_OFFER_KINDS,
  dedupeWatchMatches,
  defaultOfferKind,
  isConcertVideo,
  officialHostOf,
  watchProviderFor,
  type WatchLinkSource,
  type WatchOfferKind,
  type WatchProvider,
  type WatchProviderMatch,
} from "@/lib/watch-links";
import { requirePermissionForUser } from "@/services/auth/authorization";
import type { MBReleaseBrowseByGroupItem } from "../musicbrainz/types";

// Videos de concierto y "Dónde verlo" (openspec: add-concert-videos-phase1, capabilities `concert-videos` y `watch-links`,
// ADR 0080). Aquí viven la marca de video de un disco al sincronizar sus ediciones, los enlaces que salen de las relaciones
// de URL de MusicBrainz, la lectura para la página, el conteo de clics y la gestión de quien cura.

// ---------------------------------------------------------------------------------------------------------------------
// Sincronización con las ediciones (dentro de la transacción de `writeReleaseEditions`)
// ---------------------------------------------------------------------------------------------------------------------

/** Hosts de los enlaces oficiales de los artistas principales del disco. */
export async function officialHostsOfReleaseGroup(tx: Tx | typeof db, releaseGroupId: string): Promise<string[]> {
  const rows = await tx
    .select({ url: artistLink.url })
    .from(credit)
    .innerJoin(artistLink, eq(artistLink.artistId, credit.artistId))
    .where(and(eq(credit.releaseGroupId, releaseGroupId), eq(credit.role, "primary"), eq(artistLink.kind, "official")));
  return [...new Set(rows.map((row) => officialHostOf(row.url)).filter((host): host is string => host !== null))];
}

/** Hosts oficiales de varios discos, en una sola consulta (la cola de curación). */
export async function officialHostsByReleaseGroup(releaseGroupIds: readonly string[]): Promise<Map<string, string[]>> {
  const byRg = new Map<string, string[]>();
  if (releaseGroupIds.length === 0) return byRg;
  const rows = await db
    .select({ releaseGroupId: credit.releaseGroupId, url: artistLink.url })
    .from(credit)
    .innerJoin(artistLink, eq(artistLink.artistId, credit.artistId))
    .where(
      and(inArray(credit.releaseGroupId, [...releaseGroupIds]), eq(credit.role, "primary"), eq(artistLink.kind, "official")),
    );
  for (const { releaseGroupId, url } of rows) {
    const host = officialHostOf(url);
    if (!releaseGroupId || !host) continue;
    const hosts = byRg.get(releaseGroupId) ?? [];
    if (!hosts.includes(host)) hosts.push(host);
    byRg.set(releaseGroupId, hosts);
  }
  return byRg;
}

interface VideoEdition {
  item: MBReleaseBrowseByGroupItem;
  formats: string[];
}

/**
 * Candidatos de enlace de un disco: las relaciones de URL de streaming y compra de sus ediciones oficiales (o la
 * representativa) con un medio de video, filtradas por la lista cerrada de proveedores y sin repetir el mismo producto.
 * Pura. Devuelve, por enlace, la edición de la que salió.
 */
export function musicbrainzWatchCandidates(
  items: readonly MBReleaseBrowseByGroupItem[],
  representativeMbid: string | null,
  officialHosts: readonly string[],
): { match: WatchProviderMatch; editionMbid: string }[] {
  const editions: VideoEdition[] = items
    .map((item) => ({ item, formats: (item.media ?? []).map((m) => m.format ?? "").filter(Boolean) }))
    .filter(
      ({ item, formats }) =>
        (item.status === "Official" || item.id === representativeMbid) && formats.some(isVideoFormat),
    );

  const found: { match: WatchProviderMatch; editionMbid: string }[] = [];
  for (const { item } of editions) {
    for (const relation of item.relations ?? []) {
      if (relation["target-type"] !== "url" || !relation.url) continue;
      if (!(WATCH_MB_RELATION_TYPES as readonly string[]).includes(relation.type ?? "")) continue;
      const match = watchProviderFor(relation.url.resource, officialHosts);
      if (match) found.push({ match, editionMbid: item.id });
    }
  }
  const kept = new Set(dedupeWatchMatches(found.map((f) => f.match)).map((m) => m.url));
  const seen = new Set<string>();
  return found.filter(({ match }) => {
    if (!kept.has(match.url) || seen.has(match.url)) return false;
    seen.add(match.url);
    return true;
  });
}

/**
 * Marca el disco como video (o no) según sus ediciones y reemplaza sus enlaces de origen MusicBrainz. Corre dentro de la
 * transacción que acaba de guardar las ediciones. Sin ediciones no toca nada: lo desconocido sigue desconocido. Los
 * enlaces ocultos por quien cura y los de quien cura o de la comunidad no se tocan.
 */
export async function writeVideoData(
  tx: Tx,
  releaseGroupId: string,
  items: readonly MBReleaseBrowseByGroupItem[],
): Promise<void> {
  if (items.length === 0) return;

  const [representative] = await tx
    .select({ mbid: release.mbid })
    .from(release)
    .where(and(eq(release.releaseGroupId, releaseGroupId), eq(release.isRepresentative, true)))
    .limit(1);
  const representativeMbid = representative?.mbid ?? null;

  const hasVideo = releaseGroupHasVideo(
    items.map((item) => ({
      mbid: item.id,
      status: item.status ?? null,
      formats: (item.media ?? []).map((m) => m.format ?? "").filter(Boolean),
    })),
    representativeMbid,
  );
  await tx.update(releaseGroup).set({ hasVideo }).where(eq(releaseGroup.id, releaseGroupId));

  const candidates = hasVideo
    ? musicbrainzWatchCandidates(items, representativeMbid, await officialHostsOfReleaseGroup(tx, releaseGroupId))
    : [];
  const urls = candidates.map((c) => c.match.url);

  // Lo que MusicBrainz ya no declara se retira; lo oculto se conserva para que no reaparezca.
  const stale = and(
    eq(watchLink.releaseGroupId, releaseGroupId),
    eq(watchLink.source, "musicbrainz"),
    isNull(watchLink.hiddenAt),
    urls.length > 0 ? notInArray(watchLink.url, urls) : undefined,
  );
  await tx.delete(watchLink).where(stale);
  if (candidates.length === 0) return;

  const editionRows = await tx
    .select({ id: releaseEdition.id, mbid: releaseEdition.mbid })
    .from(releaseEdition)
    .where(
      and(eq(releaseEdition.releaseGroupId, releaseGroupId), inArray(releaseEdition.mbid, [...new Set(candidates.map((c) => c.editionMbid))])),
    );
  const editionIdByMbid = new Map(editionRows.map((row) => [row.mbid, row.id]));
  await tx
    .insert(watchLink)
    .values(
      candidates.map(({ match, editionMbid }) => ({
        releaseGroupId,
        provider: match.provider,
        offerKind: defaultOfferKind(match.provider),
        url: match.url,
        source: "musicbrainz" as const,
        releaseEditionId: editionIdByMbid.get(editionMbid) ?? null,
      })),
    )
    .onConflictDoNothing({ target: [watchLink.releaseGroupId, watchLink.url] });
}

// ---------------------------------------------------------------------------------------------------------------------
// Lectura
// ---------------------------------------------------------------------------------------------------------------------

export interface WatchLinkView {
  id: string;
  provider: WatchProvider;
  offerKind: WatchOfferKind;
  source: WatchLinkSource;
  /** Solo para quien cura (la página nunca expone la URL: los clics pasan por la redirección propia). */
  url: string | null;
  hidden: boolean;
}

export interface WatchLinkGroup {
  offerKind: WatchOfferKind;
  links: WatchLinkView[];
}

/** Agrupa por tipo de oferta en el orden fijo; los grupos vacíos no aparecen. Pura. */
export function groupWatchLinks(links: readonly WatchLinkView[]): WatchLinkGroup[] {
  return WATCH_OFFER_KINDS.map((offerKind) => ({
    offerKind,
    links: links.filter((link) => link.offerKind === offerKind),
  })).filter((group) => group.links.length > 0);
}

/** Enlaces visibles de un disco (con los ocultos y la URL solo para quien cura), en una consulta. */
export async function getWatchLinks(releaseGroupId: string, { forCurator = false } = {}): Promise<WatchLinkView[]> {
  const rows = await db
    .select()
    .from(watchLink)
    .where(and(eq(watchLink.releaseGroupId, releaseGroupId), forCurator ? undefined : isNull(watchLink.hiddenAt)))
    .orderBy(asc(watchLink.createdAt), asc(watchLink.id));
  return rows.map((row) => ({
    id: row.id,
    provider: row.provider,
    offerKind: row.offerKind,
    source: row.source,
    url: forCurator ? row.url : null,
    hidden: row.hiddenAt !== null,
  }));
}

/** La URL de un enlace visible, para la redirección. Nulo si no existe o está oculto. */
export async function findVisibleWatchLinkUrl(id: string): Promise<string | null> {
  const [row] = await db
    .select({ url: watchLink.url })
    .from(watchLink)
    .where(and(eq(watchLink.id, id), isNull(watchLink.hiddenAt)))
    .limit(1);
  return row?.url ?? null;
}

/** Suma un clic al total del enlace en el día (UTC). No guarda nada de quien lo hizo. */
export async function countWatchClick(id: string, now: Date = new Date()): Promise<void> {
  const day = now.toISOString().slice(0, 10);
  await db
    .insert(watchLinkClickDaily)
    .values({ watchLinkId: id, day, clicks: 1 })
    .onConflictDoUpdate({
      target: [watchLinkClickDaily.watchLinkId, watchLinkClickDaily.day],
      set: { clicks: sql`${watchLinkClickDaily.clicks} + 1` },
    });
}

// ---------------------------------------------------------------------------------------------------------------------
// Gestión por quien cura
// ---------------------------------------------------------------------------------------------------------------------

export const WATCH_LINK_ERRORS = {
  provider: () => new ApiError("WATCH_LINK_PROVIDER_NOT_ALLOWED", 400, "Ese enlace no es de un proveedor permitido"),
  notVideo: () => new ApiError("WATCH_LINK_NOT_VIDEO", 409, "El disco no es un video de concierto"),
  duplicate: () => new ApiError("WATCH_LINK_DUPLICATE", 409, "Ese enlace ya está en el disco"),
};

/** El disco existe y es un video de concierto; devuelve los hosts oficiales de su artista. */
export async function assertWatchTarget(tx: Tx | typeof db, releaseGroupId: string): Promise<string[]> {
  const [rg] = await tx
    .select({ hasVideo: releaseGroup.hasVideo, secondaryTypes: releaseGroup.secondaryTypes })
    .from(releaseGroup)
    .where(eq(releaseGroup.id, releaseGroupId))
    .limit(1);
  if (!rg) throw new ApiError("ALBUM_NOT_FOUND", 404, "El álbum no existe");
  if (!isConcertVideo(rg)) throw WATCH_LINK_ERRORS.notVideo();
  return officialHostsOfReleaseGroup(tx, releaseGroupId);
}

/** Valida un enlace contra la lista cerrada de proveedores del disco. */
export function matchWatchUrl(url: string, officialHosts: readonly string[]): WatchProviderMatch {
  const match = watchProviderFor(url, officialHosts);
  if (!match) throw WATCH_LINK_ERRORS.provider();
  return match;
}

/**
 * Inserta (o recupera, si estaba oculto) un enlace dentro de una transacción ya abierta. Un enlace visible igual es un
 * duplicado. Lo usan quien cura y la publicación de una sugerencia.
 */
export async function insertWatchLink(
  tx: Tx,
  input: {
    releaseGroupId: string;
    match: WatchProviderMatch;
    offerKind: WatchOfferKind | null;
    source: Exclude<WatchLinkSource, "musicbrainz">;
    actorId: string;
  },
): Promise<string> {
  const { releaseGroupId, match, actorId, source } = input;
  const offerKind = input.offerKind ?? defaultOfferKind(match.provider);
  const [existing] = await tx
    .select({ id: watchLink.id, hiddenAt: watchLink.hiddenAt })
    .from(watchLink)
    .where(and(eq(watchLink.releaseGroupId, releaseGroupId), eq(watchLink.url, match.url)))
    .limit(1);
  if (existing && existing.hiddenAt === null) throw WATCH_LINK_ERRORS.duplicate();
  if (existing) {
    await tx
      .update(watchLink)
      .set({ hiddenAt: null, offerKind, provider: match.provider, source, createdBy: actorId })
      .where(eq(watchLink.id, existing.id));
    return existing.id;
  }
  try {
    const [row] = await tx
      .insert(watchLink)
      .values({ releaseGroupId, provider: match.provider, offerKind, url: match.url, source, createdBy: actorId })
      .returning({ id: watchLink.id });
    return row!.id;
  } catch (error) {
    if (isUniqueViolation(error)) throw WATCH_LINK_ERRORS.duplicate();
    throw error;
  }
}

export const watchLinkLockKey = (releaseGroupId: string) => `watch-links:${releaseGroupId}`;

/** Agrega un enlace a un video de concierto. Exige `catalog.curate`; queda en el registro de curación. */
export async function addWatchLink(
  actorId: string,
  releaseGroupId: string,
  input: { url: string; offerKind?: WatchOfferKind | null },
): Promise<{ id: string }> {
  await requirePermissionForUser(actorId, "catalog.curate");
  return withEntityLock(watchLinkLockKey(releaseGroupId), async (tx) => {
    const officialHosts = await assertWatchTarget(tx, releaseGroupId);
    const match = matchWatchUrl(input.url, officialHosts);
    const id = await insertWatchLink(tx, {
      releaseGroupId,
      match,
      offerKind: input.offerKind ?? null,
      source: "curator",
      actorId,
    });
    await tx.insert(catalogCurationAction).values({
      actorId,
      action: "add_watch_link",
      releaseGroupId,
      summary: { provider: match.provider, url: match.url },
    });
    return { id };
  });
}

/**
 * Quita un enlace del disco: uno de MusicBrainz se oculta (para que la sincronización no lo traiga de vuelta) y uno de
 * quien cura o de la comunidad se borra. Exige `catalog.curate`.
 */
export async function removeWatchLink(actorId: string, releaseGroupId: string, linkId: string): Promise<void> {
  await requirePermissionForUser(actorId, "catalog.curate");
  await withEntityLock(watchLinkLockKey(releaseGroupId), async (tx) => {
    const [link] = await tx
      .select()
      .from(watchLink)
      .where(and(eq(watchLink.id, linkId), eq(watchLink.releaseGroupId, releaseGroupId)))
      .for("update");
    if (!link) throw new ApiError("WATCH_LINK_NOT_FOUND", 404, "El enlace no existe");
    const hide = link.source === "musicbrainz";
    if (hide) {
      if (link.hiddenAt) return;
      await tx.update(watchLink).set({ hiddenAt: new Date() }).where(eq(watchLink.id, linkId));
    } else {
      await tx.delete(watchLink).where(eq(watchLink.id, linkId));
    }
    await tx.insert(catalogCurationAction).values({
      actorId,
      action: hide ? "hide_watch_link" : "remove_watch_link",
      releaseGroupId,
      summary: { provider: link.provider, url: link.url, source: link.source },
    });
  });
}
