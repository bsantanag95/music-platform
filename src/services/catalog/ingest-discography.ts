import { jitteredTtl } from "@/lib/ttl-jitter";
import { and, eq, inArray, isNotNull, isNull, notInArray, sql } from "drizzle-orm";
import { scheduleBackground } from "@/lib/background";
import { db } from "@/db";
import {
  artist,
  membership,
  releaseGroup,
  credit,
  type ReleaseGroupRow,
  type ArtistRow,
} from "@/db/schema";
import { hasStaleAlbumGenres, syncAlbumGenreSeeds } from "../genres/album-seeds";
import { musicbrainz, RELEASE_BROWSE_PAGE_SIZE } from "../musicbrainz/client";
import { wikidataIdOf } from "../musicbrainz/artist-profile-mappers";
import { mapReleaseGroupCategory } from "../musicbrainz/mappers";
import { upsertArtistStubs } from "./ingest-artist";
import { scheduleArtistVideosSync, videoSyncIsStale } from "./artist-videos";
import { canonicalDateValues } from "./ingest-release-group";
import { singleFlight, withEntityLock, type Tx } from "@/db/entity-sync";
import type { MBArtistCreditItem, MBReleaseGroup, MBReleaseGroupBrowseResponse } from "../musicbrainz/types";
import { log } from "@/lib/log";

// Discografía de un artista (openspec: fix-artist-discography-ingestion, capability
// `artist-discography`): browse paginado sin bootlegs, tipos crudos de MusicBrainz,
// marca de release-groups fuera de la discografía y resincronización semanal.

/** Tope de páginas del browse (2.000 release-groups) para acotar un artista anómalo. */
export const DISCOGRAPHY_MAX_PAGES = 20;
/** Páginas que la primera visita trae de forma síncrona; el resto va en segundo plano. */
export const DISCOGRAPHY_INITIAL_PAGES = 3;
/** Antigüedad a partir de la cual una discografía verificada se vuelve a sincronizar. */
export const DISCOGRAPHY_REFRESH_MS = 7 * 24 * 60 * 60 * 1000;
/**
 * Antigüedad del último recorrido completo a partir de la cual la resincronización recorre todas
 * las páginas sin verificación barata (openspec: refresh-discography-on-new-releases).
 */
export const DISCOGRAPHY_FULL_WALK_MS = 30 * 24 * 60 * 60 * 1000;

/** Release-group de la discografía con el rol del crédito del artista. */
export type DiscographyRow = ReleaseGroupRow & { creditRole: "primary" | "featured" };

/**
 * Trae y cachea todos los release-groups donde el artista aparece
 * acreditado (como principal o como feat.), junto con sus créditos.
 *
 * Si `target.discographySyncedAt` ya está seteado, se devuelve directo
 * desde la base local sin esperar a MusicBrainz; si además la discografía
 * no está completa o tiene más de 7 días, se resincroniza en segundo plano.
 * Los release-groups fuera de la discografía nunca se devuelven.
 */
export async function findOrIngestDiscography(target: ArtistRow): Promise<DiscographyRow[]> {
  const direct = await findOrIngestOwnDiscography(target);

  if (target.type !== "person") return direct;

  const groupRows = await db
    .select({ group: artist })
    .from(membership)
    .innerJoin(artist, eq(artist.id, membership.groupId))
    .where(and(eq(membership.personId, target.id), eq(artist.type, "group")));

  const combined = new Map(direct.map((row) => [row.id, row]));
  for (const { group } of groupRows) {
    for (const row of await findOrIngestOwnDiscography(group)) combined.set(row.id, row);
  }
  return [...combined.values()];
}

/** Solo la discografía propia del artista (sin la de sus grupos): la usa la página de artista. */
export async function findOrIngestOwnDiscography(target: ArtistRow): Promise<DiscographyRow[]> {
  if (target.discographySyncedAt) {
    if (needsDiscographyRefresh(target)) scheduleDiscographySync(target.id);
    else scheduleAlbumGenreSync(target.id);
    // Videos de concierto (add-concert-videos-phase1): una búsqueda por artista cada 30 días, sin esperarla.
    if (target.mbid && videoSyncIsStale(target.videosSyncedAt)) scheduleArtistVideosSync(target.id);
    return readArtistDiscography(target.id);
  }

  if (!target.mbid) return [];

  const result = await syncArtistDiscography(target.id, { mode: "initial" });
  if (result.status === "partial") scheduleDiscographySync(target.id);
  else scheduleAlbumGenreSync(target.id);
  return readArtistDiscography(target.id);
}

/** Discografía guardada de un artista, sin los release-groups fuera de la discografía. */
export async function readArtistDiscography(artistId: string): Promise<DiscographyRow[]> {
  const rows = await db
    .select({ releaseGroup, role: credit.role })
    .from(credit)
    .innerJoin(releaseGroup, eq(releaseGroup.id, credit.releaseGroupId))
    .where(and(eq(credit.artistId, artistId), isNull(releaseGroup.discographyUnlistedAt)));

  // Un artista acreditado dos veces en el mismo release-group cuenta una vez; manda el
  // crédito principal.
  const byId = new Map<string, DiscographyRow>();
  for (const { releaseGroup: row, role } of rows) {
    const creditRole = role === "primary" ? "primary" : "featured";
    const existing = byId.get(row.id);
    if (!existing || (existing.creditRole === "featured" && creditRole === "primary")) {
      byId.set(row.id, { ...row, creditRole });
    }
  }
  return [...byId.values()];
}

type DiscographyFreshness = Pick<
  ArtistRow,
  "discographyCompleteAt" | "discographyCheckedAt" | "discographyRefreshRequestedAt" | "discographyMbTotal"
> & {
  /** Con el id, el TTL lleva jitter determinista por artista (`@/lib/ttl-jitter`). */
  id?: string;
};

/** Última vez que la discografía se dio por vigente: recorrido completo o verificación barata. */
function lastVerifiedAt(target: Pick<DiscographyFreshness, "discographyCompleteAt" | "discographyCheckedAt">): Date | null {
  const { discographyCompleteAt: complete, discographyCheckedAt: checked } = target;
  if (!complete || !checked) return complete ?? checked;
  return checked > complete ? checked : complete;
}

/** El calendario de lanzamientos pidió una resincronización después de la última verificación. */
function hasPendingRefreshRequest(target: DiscographyFreshness): boolean {
  const requested = target.discographyRefreshRequestedAt;
  if (!requested) return false;
  const verified = lastVerifiedAt(target);
  return verified === null || requested > verified;
}

/**
 * La discografía nunca se recorrió entera, su última verificación tiene más de 7 días o hay una
 * solicitud de resincronización posterior a esa verificación.
 */
export function needsDiscographyRefresh(target: DiscographyFreshness, now = Date.now()): boolean {
  const verified = lastVerifiedAt(target);
  if (target.discographyCompleteAt === null || verified === null) return true;
  return now - verified.getTime() > jitteredTtl(DISCOGRAPHY_REFRESH_MS, target.id) || hasPendingRefreshRequest(target);
}

/**
 * La resincronización debe recorrer todas las páginas, sin verificación barata: no se conoce el total
 * anterior, hay una solicitud pendiente o el último recorrido completo tiene más de 30 días.
 */
export function needsFullWalk(target: DiscographyFreshness, now = Date.now()): boolean {
  return (
    target.discographyMbTotal === null ||
    target.discographyCompleteAt === null ||
    hasPendingRefreshRequest(target) ||
    now - target.discographyCompleteAt.getTime() > jitteredTtl(DISCOGRAPHY_FULL_WALK_MS, target.id)
  );
}

/**
 * Programa una sincronización completa después de responder y, al terminar, la de los géneros
 * semilla de sus álbumes (openspec: add-genre-taxonomy). Fuera de una request de Next
 * (scripts) `after()` no está disponible: se omite y la próxima visita la vuelve a programar.
 */
function scheduleDiscographySync(artistId: string): void {
  try {
    scheduleBackground("discography", () => runDiscographySync(artistId));
  } catch {
    log.warn(`[discography] sincronización de ${artistId} omitida: fuera de una request`);
  }
}

/**
 * Sincronización completa de la discografía de un artista y, al terminar, la de los géneros semilla de
 * sus álbumes. Nunca lanza: un fallo se registra y el artista queda pendiente. Exportada para que otras
 * superficies (openspec: add-genre-artist-discovery) completen varias discografías una tras otra dentro
 * de un solo `after()`.
 */
export async function runDiscographySync(artistId: string): Promise<void> {
  try {
    await syncArtistDiscography(artistId, { mode: "full" });
  } catch (error) {
    log.error(`[discography] no se pudo sincronizar la discografía de ${artistId}`, { error });
  }
  await runAlbumGenreSync(artistId);
}

/** Géneros semilla de los álbumes vencidos del artista, en segundo plano (Wikidata P136). */
function scheduleAlbumGenreSync(artistId: string): void {
  try {
    scheduleBackground("album-genres", () => runAlbumGenreSync(artistId));
  } catch {
    // Fuera de una request (scripts): el backfill de semillas cubre ese caso.
  }
}

async function runAlbumGenreSync(artistId: string): Promise<void> {
  try {
    if (await hasStaleAlbumGenres(artistId)) await syncAlbumGenreSeeds(artistId);
  } catch (error) {
    log.error(`[genres] no se pudieron sincronizar los géneros de los álbumes de ${artistId}`, { error });
  }
}

export interface DiscographyPages {
  releaseGroups: MBReleaseGroup[];
  total: number;
  /** Se recorrieron todas las páginas que informa MusicBrainz. */
  complete: boolean;
  /** Se cortó por el tope de seguridad, no por el límite pedido. */
  truncated: boolean;
}

/**
 * Recorre el browse de release-groups (sin bootlegs) hasta el total o hasta `maxPages`. Con
 * `firstPage` (ya pedida por la verificación barata) continúa desde la segunda sin repetirla.
 */
export async function fetchDiscographyPages(
  artistMbid: string,
  maxPages = DISCOGRAPHY_MAX_PAGES,
  firstPage?: MBReleaseGroupBrowseResponse,
): Promise<DiscographyPages> {
  const releaseGroups: MBReleaseGroup[] = [];
  let total = 0;
  let pages = 0;
  do {
    const page =
      pages === 0 && firstPage
        ? firstPage
        : await musicbrainz.browseReleaseGroupsByArtist(artistMbid, pages * RELEASE_BROWSE_PAGE_SIZE);
    total = page["release-group-count"];
    releaseGroups.push(...page["release-groups"]);
    pages += 1;
    if (page["release-groups"].length === 0) break;
  } while (releaseGroups.length < total && pages < maxPages);

  const complete = releaseGroups.length >= total;
  const truncated = !complete && pages >= DISCOGRAPHY_MAX_PAGES;
  if (truncated) {
    log.warn(`[discography] ${artistMbid}: tope de ${DISCOGRAPHY_MAX_PAGES} páginas (${releaseGroups.length} de ${total})`);
  }
  return { releaseGroups, total, complete, truncated };
}

/**
 * Upsert de los release-groups del browse con sus tipos crudos, sus créditos y la entidad de
 * Wikidata que declara MusicBrainz (NULL si dejó de declararla; openspec: add-genre-taxonomy).
 */
async function saveDiscographyReleaseGroups(tx: Tx, groups: MBReleaseGroup[]): Promise<void> {
  for (const rg of groups) {
    const category = mapReleaseGroupCategory(rg["primary-type"], rg["secondary-types"]);
    const canonicalDate = canonicalDateValues({ firstReleaseDate: rg["first-release-date"] });
    const types = { primaryType: rg["primary-type"] ?? null, secondaryTypes: rg["secondary-types"] ?? [] };
    const wikidataId = wikidataIdOf(rg);

    const inserted = await tx
      .insert(releaseGroup)
      // La fecha canónica solo se escribe al crear el stub: un release_group
      // ya enriquecido conserva la que resolvió `findOrIngestTracklist`.
      .values({ mbid: rg.id, title: rg.title, category, ...types, ...canonicalDate, wikidataId })
      .onConflictDoUpdate({
        target: releaseGroup.mbid,
        set: {
          title: rg.title,
          category,
          ...types,
          wikidataId,
          // Una entidad nueva o distinta invalida las semillas: se vuelven a pedir.
          genresSyncedAt: sql`CASE WHEN ${releaseGroup.wikidataId} IS DISTINCT FROM excluded.wikidata_id
            THEN NULL ELSE ${releaseGroup.genresSyncedAt} END`,
        },
      })
      .returning({ id: releaseGroup.id });

    const row = inserted[0];
    if (row && rg["artist-credit"]?.length) {
      await ingestCredits(rg["artist-credit"], { releaseGroupId: row.id }, tx);
    }
  }
}

/**
 * Solo la entidad de Wikidata de los release-groups ya guardados de un artista, desde el mismo
 * browse (backfill de semillas, openspec: add-genre-taxonomy): no crea release-groups, no toca
 * créditos ni marcas. Un cambio de entidad reinicia la vigencia de sus géneros.
 */
export async function refreshReleaseGroupWikidataIds(
  artistMbid: string,
  { dryRun = false }: { dryRun?: boolean } = {},
): Promise<{ checked: number; changed: number }> {
  const { releaseGroups } = await fetchDiscographyPages(artistMbid);
  let changed = 0;
  for (const rg of releaseGroups) {
    const wikidataId = wikidataIdOf(rg);
    const differs = and(eq(releaseGroup.mbid, rg.id), sql`${releaseGroup.wikidataId} IS DISTINCT FROM ${wikidataId}`);
    const rows = dryRun
      ? await db.select({ id: releaseGroup.id }).from(releaseGroup).where(differs)
      : await db.update(releaseGroup).set({ wikidataId, genresSyncedAt: null }).where(differs).returning({ id: releaseGroup.id });
    changed += rows.length;
  }
  return { checked: releaseGroups.length, changed };
}

export type DiscographySyncResult =
  | { status: "skipped" }
  /** Se guardaron las páginas iniciales; faltan otras (la sincronización completa sigue en segundo plano). */
  | { status: "partial"; saved: number; total: number }
  /** Verificación barata: el total de MusicBrainz no cambió; solo se pidió y guardó la primera página. */
  | { status: "verified"; saved: number; total: number }
  | { status: "complete"; saved: number; total: number; unlisted: number; relisted: number; truncated: boolean };

export interface DiscographySyncOptions {
  /**
   * `initial`: primera visita, hasta 3 páginas y solo si nunca se sincronizó.
   * `full`: todas las páginas, solo si la discografía está incompleta o vencida (con verificación
   * barata si corresponde).
   */
  mode: "initial" | "full";
  /** Recorre MusicBrainz y calcula el resultado sin escribir (backfill en simulación). */
  dryRun?: boolean;
  /** Recorre todas las páginas sin verificación barata (backfill). */
  forceFullWalk?: boolean;
  /**
   * Ignora si la discografía está al día (backfill `--fill-total`): corre aunque
   * `needsDiscographyRefresh` diga que no hace falta, para llenar `discography_mb_total` de un
   * artista ya completo. Nunca la usan las visitas de la app.
   */
  ignoreFreshness?: boolean;
}

/**
 * Sincroniza la discografía de un artista. Las páginas se piden a MusicBrainz FUERA de toda transacción y se
 * guardan en una transacción corta con el candado por artista, que relee el artista y no escribe si otro proceso
 * ya la sincronizó mientras tanto (ADR 0063). Dos visitas simultáneas en el proceso comparten la misma ejecución.
 * Solo una sincronización que recorrió todas las páginas marca y desmarca los
 * release-groups fuera de la discografía y fija `discography_complete_at`.
 *
 * En `mode: "full"`, si la discografía ocupa más de una página y MusicBrainz informa el mismo
 * total que en el último recorrido completo, se guarda solo la primera página y la discografía
 * queda verificada (openspec: refresh-discography-on-new-releases). El total no dice qué discos
 * cambiaron (el orden del browse no está documentado), así que el atajo no marca nada.
 */
export function syncArtistDiscography(artistId: string, options: DiscographySyncOptions): Promise<DiscographySyncResult> {
  const { mode, dryRun = false, forceFullWalk = false, ignoreFreshness = false } = options;
  const key = `discography:${artistId}:${mode}:${dryRun}:${forceFullWalk}:${ignoreFreshness}`;
  return singleFlight(key, () => syncDiscographyOnce(artistId, { mode, dryRun, forceFullWalk, ignoreFreshness }));
}

/** ¿Hay algo que sincronizar? La misma condición antes de pedir y al releer bajo el candado. */
function discographyPending(current: ArtistRow, mode: DiscographySyncOptions["mode"], ignoreFreshness: boolean): boolean {
  if (!current.mbid) return false;
  if (mode === "initial") return current.discographySyncedAt === null;
  return ignoreFreshness || needsDiscographyRefresh(current);
}

async function syncDiscographyOnce(
  artistId: string,
  { mode, dryRun, forceFullWalk, ignoreFreshness }: Required<DiscographySyncOptions>,
): Promise<DiscographySyncResult> {
  const [before] = await db.select().from(artist).where(eq(artist.id, artistId)).limit(1);
  if (!before?.mbid || !discographyPending(before, mode, ignoreFreshness)) return { status: "skipped" };
  const mbid = before.mbid;

  /** Escribe bajo el candado solo si el artista sigue pendiente (y con el mismo mbid). */
  const writeIfPending = (write: (tx: Tx) => Promise<void>): Promise<boolean> =>
    withEntityLock(`discography:${artistId}`, async (tx) => {
      const [current] = await tx.select().from(artist).where(eq(artist.id, artistId)).limit(1);
      if (!current || current.mbid !== mbid || !discographyPending(current, mode, ignoreFreshness)) return false;
      await write(tx);
      return true;
    });

  let firstPage: MBReleaseGroupBrowseResponse | undefined;
  if (mode === "full" && !forceFullWalk && !needsFullWalk(before)) {
    firstPage = await musicbrainz.browseReleaseGroupsByArtist(mbid, 0);
    const total = firstPage["release-group-count"];
    if (total > RELEASE_BROWSE_PAGE_SIZE && total === before.discographyMbTotal) {
      const groups = firstPage["release-groups"];
      if (!dryRun) {
        const written = await writeIfPending(async (tx) => {
          await saveDiscographyReleaseGroups(tx, groups);
          await tx.update(artist).set({ discographyCheckedAt: new Date() }).where(eq(artist.id, artistId));
        });
        if (!written) return { status: "skipped" };
      }
      return { status: "verified", saved: groups.length, total };
    }
  }

  const pages = await fetchDiscographyPages(
    mbid,
    mode === "initial" ? DISCOGRAPHY_INITIAL_PAGES : DISCOGRAPHY_MAX_PAGES,
    firstPage,
  );
  const saved = pages.releaseGroups.length;

  if (!pages.complete && !pages.truncated) {
    if (!dryRun) {
      const written = await writeIfPending(async (tx) => {
        await saveDiscographyReleaseGroups(tx, pages.releaseGroups);
        await tx.update(artist).set({ discographySyncedAt: new Date() }).where(eq(artist.id, artistId));
      });
      if (!written) return { status: "skipped" };
    }
    return { status: "partial", saved, total: pages.total };
  }

  // Con el tope alcanzado no se sabe qué hay más allá: no se marca nada.
  let marks = { unlisted: 0, relisted: 0 };
  if (dryRun) {
    if (!pages.truncated) marks = await countUnlistedChanges(db, artistId, pages.releaseGroups);
  } else {
    const written = await writeIfPending(async (tx) => {
      const now = new Date();
      await saveDiscographyReleaseGroups(tx, pages.releaseGroups);
      if (!pages.truncated) marks = await applyUnlistedMarks(tx, artistId, pages.releaseGroups, now);
      await tx
        .update(artist)
        .set({
          discographySyncedAt: now,
          discographyCompleteAt: now,
          discographyCheckedAt: now,
          // Con el tope alcanzado el total no se recorrió: sin base para el atajo.
          discographyMbTotal: pages.truncated ? null : pages.total,
        })
        .where(eq(artist.id, artistId));
    });
    if (!written) return { status: "skipped" };
  }
  return { status: "complete", saved, total: pages.total, ...marks, truncated: pages.truncated };
}

/** Release-groups acreditados al artista, con MBID (los únicos que MusicBrainz puede devolver). */
function creditedReleaseGroupIds(tx: Pick<Tx, "select">, artistId: string) {
  return tx
    .select({ id: credit.releaseGroupId })
    .from(credit)
    .where(and(eq(credit.artistId, artistId), isNotNull(credit.releaseGroupId)));
}

/**
 * Marca los release-groups acreditados que la sincronización completa no devolvió y
 * desmarca los que volvieron. No borra nada: los datos de usuarios se conservan.
 */
async function applyUnlistedMarks(tx: Tx, artistId: string, groups: MBReleaseGroup[], now: Date) {
  const returned = groups.map((rg) => rg.id);
  const credited = inArray(releaseGroup.id, creditedReleaseGroupIds(tx, artistId));

  const unlisted = await tx
    .update(releaseGroup)
    .set({ discographyUnlistedAt: now })
    .where(
      and(
        credited,
        isNotNull(releaseGroup.mbid),
        isNull(releaseGroup.discographyUnlistedAt),
        returned.length > 0 ? notInArray(releaseGroup.mbid, returned) : undefined,
      ),
    )
    .returning({ id: releaseGroup.id });

  const relisted =
    returned.length === 0
      ? []
      : await tx
          .update(releaseGroup)
          .set({ discographyUnlistedAt: null })
          .where(and(credited, isNotNull(releaseGroup.discographyUnlistedAt), inArray(releaseGroup.mbid, returned)))
          .returning({ id: releaseGroup.id });

  return { unlisted: unlisted.length, relisted: relisted.length };
}

/** Lo que `applyUnlistedMarks` cambiaría, sin escribir (simulación del backfill). */
async function countUnlistedChanges(tx: Pick<Tx, "select">, artistId: string, groups: MBReleaseGroup[]) {
  const returned = new Set(groups.map((rg) => rg.id));
  const rows = await tx
    .select({ mbid: releaseGroup.mbid, unlistedAt: releaseGroup.discographyUnlistedAt })
    .from(releaseGroup)
    .where(and(inArray(releaseGroup.id, creditedReleaseGroupIds(tx, artistId)), isNotNull(releaseGroup.mbid)));
  let unlisted = 0;
  let relisted = 0;
  for (const row of rows) {
    const isReturned = row.mbid !== null && returned.has(row.mbid);
    if (!isReturned && row.unlistedAt === null) unlisted += 1;
    if (isReturned && row.unlistedAt !== null) relisted += 1;
  }
  return { unlisted, relisted };
}

/**
 * Créditos de varios álbumes en lote, como los trae una búsqueda de release-groups (openspec:
 * speed-up-search): solo para los álbumes que todavía no tienen créditos, con los artistas
 * acreditados como stubs en una operación y los créditos en otra. Mismo mapeo que
 * `ingestCredits`. Una búsqueda repetida, con sus álbumes ya acreditados, no escribe nada.
 */
export async function ingestReleaseGroupCreditsBatch(
  items: { releaseGroupId: string; credits: MBArtistCreditItem[] }[],
): Promise<void> {
  const withCredits = items.filter((item) => item.credits.length > 0);
  if (withCredits.length === 0) return;

  const credited = await db
    .selectDistinct({ releaseGroupId: credit.releaseGroupId })
    .from(credit)
    .where(inArray(credit.releaseGroupId, withCredits.map((item) => item.releaseGroupId)));
  const alreadyCredited = new Set(credited.map((row) => row.releaseGroupId));
  const pending = withCredits.filter((item) => !alreadyCredited.has(item.releaseGroupId));
  if (pending.length === 0) return;

  // Stubs de los artistas acreditados: sin tipo confirmado, como `upsertArtistStubs`.
  const names = new Map<string, string>();
  for (const item of pending) {
    for (const entry of item.credits) names.set(entry.artist.id, entry.artist.name);
  }
  await db
    .insert(artist)
    .values([...names].map(([mbid, name]) => ({ mbid, name, type: "unknown" as const })))
    .onConflictDoNothing({ target: artist.mbid });
  const artistRows = await db
    .select({ id: artist.id, mbid: artist.mbid })
    .from(artist)
    .where(inArray(artist.mbid, [...names.keys()]));
  const artistIdByMbid = new Map(artistRows.map((row) => [row.mbid, row.id]));

  const rows = pending.flatMap((item) =>
    item.credits.flatMap((entry, position) => {
      const artistId = artistIdByMbid.get(entry.artist.id);
      if (!artistId) return [];
      return [
        {
          artistId,
          releaseGroupId: item.releaseGroupId,
          recordingId: null,
          position,
          role: position === 0 ? ("primary" as const) : ("featured" as const),
          joinPhrase: entry.joinphrase ?? null,
        },
      ];
    }),
  );
  if (rows.length > 0) await db.insert(credit).values(rows).onConflictDoNothing();
}

/**
 * Crea los créditos de un target (álbum o canción) a partir del array
 * artist-credit de MusicBrainz — mapea 1:1 con el modelo CREDIT
 * (ver ADR 0004): posición 0 = primary, el resto = featured, y el
 * joinphrase de MusicBrainz coincide exactamente con nuestro join_phrase.
 */
export async function ingestCredits(
  mbCredits: MBArtistCreditItem[],
  target: { releaseGroupId?: string; recordingId?: string },
  // Dentro de una transacción, su ejecutor: el cliente global pediría otra conexión del pool (ADR 0063).
  executor: Pick<typeof db, "select" | "insert"> = db,
) {
  await ingestCreditsBatch([{ credits: mbCredits, target }], executor);
}

/**
 * `ingestCredits` para varios targets a la vez (las pistas de una edición): los artistas acreditados como stubs en un
 * lote (`upsertArtistStubs`) y todos los créditos en un solo INSERT — a lo sumo tres consultas, no dos por crédito.
 * Mismo mapeo y misma idempotencia (`ON CONFLICT DO NOTHING` sobre los índices únicos parciales, ADR 0011).
 */
export async function ingestCreditsBatch(
  items: readonly { credits: readonly MBArtistCreditItem[]; target: { releaseGroupId?: string; recordingId?: string } }[],
  executor: Pick<typeof db, "select" | "insert"> = db,
): Promise<void> {
  const stubs = items.flatMap((item) => item.credits.map((entry) => ({ mbid: entry.artist.id, name: entry.artist.name })));
  if (stubs.length === 0) return;
  const artistIdByMbid = await upsertArtistStubs(stubs, executor);

  const rows = items.flatMap(({ credits, target }) =>
    credits.map((entry, position) => ({
      artistId: artistIdByMbid.get(entry.artist.id)!,
      releaseGroupId: target.releaseGroupId ?? null,
      recordingId: target.recordingId ?? null,
      position,
      role: position === 0 ? ("primary" as const) : ("featured" as const),
      joinPhrase: entry.joinphrase ?? null,
    })),
  );
  await executor.insert(credit).values(rows).onConflictDoNothing();
}
