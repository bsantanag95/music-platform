// Tier list (openspec: add-tier-list-lamina-phase1, docs/05-features/sharing.md §4.3): discos repartidos en siete niveles, S a F,
// sobre user_list / user_list_item con kind = 'tier' (migración 0086), como el Top N. El nivel es un dato del ítem: 0 = S … 5 = E y
// NULL = bandeja "Sin escuchar / sin valorar", que solo ve el dueño. Este servicio es el único que escribe `user_list_item.tier`.
//
// Puede nacer de las valoraciones de una discografía (cada disco en el tramo de su nota de la escala de la casa), pero es una foto:
// nunca escribe valoraciones (D8) y no se mueve si después cambian.

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { appUser, artist, artistFollow, membership, rating, recording, releaseGroup, tierCustomItem, userList, userListItem } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { DEFAULT_TIER_LABELS, TIER_COUNT, TIER_LABEL_MAX, TIER_LIST_MAX_ITEMS, tierForScore } from "@/lib/laminas/tiers";
import { INSTRUMENTS, type Instrument } from "@/lib/musicians";
import { compareByYear } from "@/services/catalog/artist-discography-view";
import { resolveArtistPortraitCovers } from "@/services/catalog/artist-portrait-covers";
import { bandMusicians, musicianBands, suggestMusicians } from "@/services/catalog/musicians";
import { resolveImageUrls } from "@/services/storage/avatar-urls";
import { findOrIngestOwnDiscography, readArtistDiscography } from "@/services/catalog/ingest-discography";
import { isMainDisc } from "@/services/laminas/discography";
import {
  findVisibleLamina,
  notFound,
  ownerScores,
  type LaminaRow,
  type LaminaScore,
} from "@/services/laminas/laminas";
import { customItemImageOfListItem, deleteImagesQuietly } from "@/services/laminas/tier-item-images";
import { listItems, normalizeTitle, type UserListItemEntry } from "@/services/lists/lists";
import { applyItemPlacements } from "@/services/lists/reorder";
import type { Audience } from "@/services/social/types";

/**
 * Discos o canciones (0086), artistas y elementos propios (0126, add-tier-list-kinds). Una tier list de músicos es de artistas con
 * instrumento (`TierListDetail.instrument`), como un torneo de músicos (ADR 0090).
 */
export type TierListEntityType = "release-group" | "recording" | "artist" | "custom";

/** Lo propio de un elemento de una tier list personalizada. `target.title` es su nombre y `target.coverThumbUrl`, su imagen. */
export interface TierCustomItemView {
  /** Texto solo para la imagen para compartir; `null` = automático (el nombre). */
  imageTitle: string | null;
  /** Ocultado por la moderación: solo lo ve el dueño, con aviso. */
  hidden: boolean;
  /** Imagen retirada por la moderación: el elemento queda como ficha de texto. */
  imageHidden: boolean;
  /** Si tiene una imagen subida, aunque esté retirada: el editor ofrece quitarla. */
  hasImage: boolean;
}

export type TierListItem = UserListItemEntry & {
  score: LaminaScore | null;
  custom: TierCustomItemView | null;
  /** En una tier list de músicos, hasta dos bandas donde toca el instrumento. */
  bands: string[];
};

export interface TierListDetail {
  id: string;
  kind: "tier";
  title: string;
  entityType: TierListEntityType;
  /** Tier list de músicos: el instrumento; `null` en cualquier otra. */
  instrument: Instrument | null;
  audience: Audience;
  updatedAt: string;
  showScores: boolean;
  /** Títulos en la imagen para compartir (add-tier-list-titles). */
  showTitles: boolean;
  /** Las siete etiquetas, de S a F. */
  labels: string[];
  /** Siete niveles, de S a F, cada uno en su orden. */
  tiers: TierListItem[][];
  /** Bandeja "Sin escuchar / sin valorar": solo para el dueño; vacía para cualquier otra persona. */
  tray: TierListItem[];
}

/**
 * De dónde sale una tier list: la discografía de un artista (discos), las pistas de un disco (canciones) o lo elegido en la vista previa de
 * tus valoraciones o de una lista (`picked`, de los dos tipos). Lo elegido se ubica por la nota que lee el servidor, nunca por la del pedido.
 */
export type TierListSource =
  | { type: "discography"; artistId: string }
  | { type: "album"; releaseGroupId: string }
  | { type: "picked"; targetIds: string[] }
  // "Arma la tuya" desde la tier list de otra persona (add-tier-list-lamina-phase3): el servidor la vuelve a leer con las reglas de su página pública.
  | { type: "lamina"; id: string; copyLabels: boolean }
  // Artistas y músicos (add-tier-list-kinds): los integrantes de una banda (en músicos, solo los del instrumento), los seguidos del dueño
  // (solo artistas) o las sugerencias del instrumento (solo músicos).
  | { type: "members"; artistId: string }
  | { type: "followed" }
  | { type: "instrument" }
  // Vacía: una personalizada siempre; artistas o músicos que se eligen después en el editor.
  | { type: "empty" };

/** Qué arma una tier list: el tipo de elemento y, en músicos, el instrumento. */
export interface TierListKind {
  entityType: TierListEntityType;
  instrument: Instrument | null;
}

async function requireOwnedTier(id: string, ownerId: string): Promise<LaminaRow> {
  const [row] = await db
    .select()
    .from(userList)
    .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "tier")))
    .limit(1);
  if (!row) throw notFound();
  return row;
}

async function itemTiers(listId: string): Promise<Map<string, number | null>> {
  const rows = await db.select({ id: userListItem.id, tier: userListItem.tier }).from(userListItem).where(eq(userListItem.listId, listId));
  return new Map(rows.map((row) => [row.id, row.tier]));
}

function kindOf(row: LaminaRow): TierListKind {
  return { entityType: row.entityType as TierListEntityType, instrument: (row.tierInstrument as Instrument | null) ?? null };
}

/** Columna de la nota según el tipo: discos, canciones o artistas. Los músicos y los elementos propios no tienen nota. */
function scoreColumn(entityType: TierListEntityType) {
  if (entityType === "recording") return rating.recordingId;
  if (entityType === "artist") return rating.artistId;
  return rating.releaseGroupId;
}

/** Si el tipo se ubica por la nota del dueño: discos, canciones y artistas; nunca músicos (ADR 0090) ni elementos propios. */
function ranksByScore(kind: TierListKind): boolean {
  return kind.entityType !== "custom" && kind.instrument === null;
}

async function tierScores(row: LaminaRow, items: UserListItemEntry[]): Promise<Map<string, LaminaScore>> {
  const kind = kindOf(row);
  if (!ranksByScore(kind)) return new Map();
  if (kind.entityType !== "artist") return ownerScores(row, items);
  const ids = items.map((item) => item.target.id);
  if (ids.length === 0) return new Map();
  const rows = await db
    .select({ targetId: rating.artistId, stars: rating.stars, detailedScore: rating.detailedScore })
    .from(rating)
    .where(and(eq(rating.userId, row.ownerId), inArray(rating.artistId, ids)));
  return new Map(rows.flatMap((r) => (r.targetId ? [[r.targetId, { stars: r.stars, detailedScore: r.detailedScore }] as const] : [])));
}

/**
 * Los ítems de la tier list con lo que cada tipo necesita: la carátula que representa a un artista (la imagen de una tier list de artistas: una
 * carátula del catálogo, con la misma atribución que los discos, y no la foto, que pide crédito por autor), y en una personalizada el nombre, el
 * texto para la imagen y la imagen subida (retirada por la moderación, no se resuelve).
 */
async function tierItems(row: LaminaRow): Promise<{ items: UserListItemEntry[]; custom: Map<string, TierCustomItemView> }> {
  const items = await listItems(row.id);
  const custom = new Map<string, TierCustomItemView>();
  const kind = kindOf(row);
  if (kind.entityType === "artist") {
    const covers = await resolveArtistPortraitCovers(items.map((item) => item.target.id));
    return {
      items: items.map((item) => ({ ...item, target: { ...item.target, coverThumbUrl: covers.get(item.target.id)?.thumbUrl ?? null } })),
      custom,
    };
  }
  if (kind.entityType !== "custom") return { items, custom };
  const rows = await db
    .select({
      itemId: userListItem.id,
      id: tierCustomItem.id,
      name: tierCustomItem.name,
      imageTitle: tierCustomItem.imageTitle,
      imageId: tierCustomItem.imageId,
      hiddenAt: tierCustomItem.hiddenAt,
      imageHiddenAt: tierCustomItem.imageHiddenAt,
    })
    .from(userListItem)
    .innerJoin(tierCustomItem, eq(tierCustomItem.id, userListItem.customItemId))
    .where(eq(userListItem.listId, row.id));
  const byItem = new Map(rows.map((r) => [r.itemId, r]));
  const urls = await resolveImageUrls(rows.filter((r) => !r.imageHiddenAt).map((r) => r.imageId));
  const enriched = items.flatMap((item) => {
    const own = byItem.get(item.id);
    if (!own) return [];
    custom.set(item.id, { imageTitle: own.imageTitle, hidden: own.hiddenAt !== null, imageHidden: own.imageHiddenAt !== null, hasImage: own.imageId !== null });
    const coverThumbUrl = own.imageId && !own.imageHiddenAt ? (urls.get(own.imageId) ?? null) : null;
    return [{ ...item, target: { id: own.id, title: own.name, artistName: null, coverThumbUrl } }];
  });
  return { items: enriched, custom };
}

async function buildTierDetail(row: LaminaRow, { forOwner }: { forOwner: boolean }): Promise<TierListDetail> {
  const kind = kindOf(row);
  const [{ items, custom }, tierOf] = await Promise.all([tierItems(row), itemTiers(row.id)]);
  // El dueño ve sus notas, discretas, para orientarse; los demás, solo si las encendió. Los músicos y los elementos propios no tienen nota.
  const scores = forOwner || row.laminaShowScores ? await tierScores(row, items) : new Map<string, LaminaScore>();
  const bands = kind.instrument ? await musicianBands(kind.instrument, items.map((item) => item.target.id)) : new Map<string, string[]>();
  const tiers: TierListItem[][] = Array.from({ length: TIER_COUNT }, () => []);
  const tray: TierListItem[] = [];
  for (const item of items) {
    const own = custom.get(item.id) ?? null;
    // Un elemento ocultado por la moderación solo lo ve su dueño (con aviso), nunca la página pública ni la imagen.
    if (own?.hidden && !forOwner) continue;
    const entry: TierListItem = { ...item, score: scores.get(item.target.id) ?? null, custom: own, bands: bands.get(item.target.id) ?? [] };
    const tier = tierOf.get(item.id) ?? null;
    if (tier === null) {
      if (forOwner) tray.push(entry);
    } else {
      tiers[tier]!.push(entry);
    }
  }
  return {
    id: row.id,
    kind: "tier",
    title: row.title,
    entityType: kind.entityType,
    instrument: kind.instrument,
    audience: row.audience as Audience,
    updatedAt: row.updatedAt.toISOString(),
    showScores: row.laminaShowScores,
    showTitles: row.laminaShowTitles,
    labels: row.tierLabels ?? [...DEFAULT_TIER_LABELS],
    tiers,
    tray,
  };
}

/** Normaliza y valida las siete etiquetas; la base repite la regla con `fn_tier_labels_valid`. */
export function normalizeTierLabels(labels: readonly string[]): string[] {
  if (labels.length !== TIER_COUNT) throw new ApiError("VALIDATION_ERROR", 400, "Una tier list tiene siete niveles");
  return labels.map((label) => {
    const trimmed = label.trim();
    if (trimmed.length === 0 || [...trimmed].length > TIER_LABEL_MAX) {
      throw new ApiError("VALIDATION_ERROR", 400, `Cada nivel lleva entre 1 y ${TIER_LABEL_MAX} caracteres`);
    }
    return trimmed;
  });
}

interface Placement {
  targetId: string;
  tier: number | null;
}

function invalid(message: string): ApiError {
  return new ApiError("VALIDATION_ERROR", 400, message);
}

/**
 * La regla de ubicación de toda la tier list: cada objetivo en el nivel del tramo de la nota vigente de su dueño, o en la bandeja sin nota. Conserva el
 * orden recibido.
 */
export async function placeTargets(ownerId: string, entityType: TierListEntityType, targetIds: readonly string[], instrument: Instrument | null = null): Promise<Placement[]> {
  if (targetIds.length === 0) return [];
  // Músicos: la nota de artista no dice cómo toca cada uno (ADR 0090); todos empiezan en la bandeja.
  if (!ranksByScore({ entityType, instrument })) return targetIds.map((targetId) => ({ targetId, tier: null }));
  const column = scoreColumn(entityType);
  const rows = await db
    .select({ id: column, stars: rating.stars, detailedScore: rating.detailedScore })
    .from(rating)
    .where(and(eq(rating.userId, ownerId), inArray(column, [...targetIds])));
  const tierOf = new Map(
    rows.flatMap((row) => (row.id ? [[row.id, tierForScore({ stars: Number(row.stars), detailedScore: row.detailedScore })] as const] : [])),
  );
  return targetIds.map((targetId) => ({ targetId, tier: tierOf.get(targetId) ?? null }));
}

/** Que los objetivos existan y sean del tipo; un id de otro tipo no existe en esa tabla. Un músico es una persona (o un artista aún sin tipo). */
async function assertTargetsExist(kind: TierListKind, targetIds: readonly string[]): Promise<void> {
  if (targetIds.length === 0) return;
  if (kind.entityType === "custom") throw invalid("Los elementos propios se crean en el editor");
  if (kind.entityType === "artist") {
    const found = await db.select({ id: artist.id, type: artist.type }).from(artist).where(inArray(artist.id, [...targetIds]));
    if (found.length !== new Set(targetIds).size) throw invalid("Algún ítem no existe o no es del tipo de la tier list");
    if (kind.instrument && found.some((row) => row.type !== "person" && row.type !== "unknown")) {
      throw invalid("Una tier list de músicos solo admite personas, no grupos");
    }
    return;
  }
  const table = kind.entityType === "recording" ? recording : releaseGroup;
  const found = await db.select({ id: table.id }).from(table).where(inArray(table.id, [...targetIds]));
  if (found.length !== new Set(targetIds).size) throw invalid("Algún ítem no existe o no es del tipo de la tier list");
}

/**
 * Discos de la sección principal del artista, por año, cada uno en el nivel del tramo de la nota del dueño y los sin valorar
 * en la bandeja. Con más de `TIER_LIST_MAX_ITEMS`, primero los valorados.
 */
export async function placementsFromDiscography(ownerId: string, artistId: string): Promise<Placement[]> {
  const [target] = await db.select().from(artist).where(eq(artist.id, artistId)).limit(1);
  if (!target) throw invalid("El artista no existe");
  // Si ya está sincronizada se lee tal cual: armar una tier list no dispara una resincronización.
  const rows = target.discographySyncedAt ? await readArtistDiscography(artistId) : await findOrIngestOwnDiscography(target);
  const discs = rows
    .filter(isMainDisc)
    .map((row) => ({ id: row.id, title: row.title, year: row.firstReleaseYear }))
    .sort(compareByYear);
  if (discs.length === 0) throw invalid("El artista no tiene discos para armar la tier list");

  const placements = await placeTargets(ownerId, "release-group", discs.map((disc) => disc.id));
  if (placements.length <= TIER_LIST_MAX_ITEMS) return placements;
  const kept = new Set(
    [...placements.filter((p) => p.tier !== null), ...placements.filter((p) => p.tier === null)]
      .slice(0, TIER_LIST_MAX_ITEMS)
      .map((p) => p.targetId),
  );
  return placements.filter((p) => kept.has(p.targetId));
}

/**
 * Las pistas de la edición representativa de un disco, en orden (medio y posición), sin repetir una grabación, hasta `TIER_LIST_MAX_ITEMS`, ubicadas
 * por la nota del dueño.
 */
export async function placementsFromAlbum(ownerId: string, releaseGroupId: string): Promise<Placement[]> {
  const rows = await db.execute<{ recording_id: string }>(sql`
    SELECT t.recording_id
    FROM release rel
    JOIN track t ON t.release_id = rel.id
    WHERE rel.is_representative AND rel.release_group_id = ${releaseGroupId}::uuid
    ORDER BY t.disc_number, t.position`);
  const ids = [...new Set(rows.map((row) => row.recording_id))].slice(0, TIER_LIST_MAX_ITEMS);
  if (ids.length === 0) throw invalid("El disco no tiene canciones para armar la tier list");
  return placeTargets(ownerId, "recording", ids);
}

/** Lo elegido en la vista previa: validado, sin repetir y ubicado por la nota que lee el servidor. */
async function placementsFromPicked(ownerId: string, kind: TierListKind, targetIds: readonly string[]): Promise<Placement[]> {
  const ids = [...new Set(targetIds)];
  if (ids.length === 0 || ids.length > TIER_LIST_MAX_ITEMS) throw invalid(`Una tier list lleva de 1 a ${TIER_LIST_MAX_ITEMS} ítems`);
  await assertTargetsExist(kind, ids);
  return placeTargets(ownerId, kind.entityType, ids, kind.instrument);
}

/**
 * Los integrantes de una banda (del catálogo propio: la pestaña Integrantes los carga al visitarla), en el orden del catálogo, hasta el tope. En
 * músicos, solo los que tocan el instrumento (integrantes o músicos de apoyo). Una banda sin integrantes cargados arma una tier list vacía.
 */
async function placementsFromMembers(ownerId: string, kind: TierListKind, bandId: string): Promise<Placement[]> {
  const [band] = await db.select({ id: artist.id }).from(artist).where(eq(artist.id, bandId)).limit(1);
  if (!band) throw invalid("El artista no existe");
  const ids = kind.instrument
    ? await bandMusicians(kind.instrument, bandId)
    : (
        await db
          .selectDistinct({ id: membership.personId, name: artist.name })
          .from(membership)
          .innerJoin(artist, eq(artist.id, membership.personId))
          .where(eq(membership.groupId, bandId))
          .orderBy(artist.name)
      ).map((row) => row.id);
  return placeTargets(ownerId, kind.entityType, ids.slice(0, TIER_LIST_MAX_ITEMS), kind.instrument);
}

/** Los artistas que sigue el dueño, los más recientes primero, hasta el tope. */
async function placementsFromFollowed(ownerId: string): Promise<Placement[]> {
  const rows = await db
    .select({ id: artistFollow.artistId })
    .from(artistFollow)
    .where(eq(artistFollow.userId, ownerId))
    .orderBy(desc(artistFollow.createdAt))
    .limit(TIER_LIST_MAX_ITEMS);
  return placeTargets(ownerId, "artist", rows.map((row) => row.id));
}

/** Las sugerencias del instrumento (las mismas de los torneos de músicos), primera página: todas a la bandeja. */
async function placementsFromInstrument(instrument: Instrument): Promise<Placement[]> {
  const { musicians } = await suggestMusicians(instrument, 1);
  return musicians.map((musician) => ({ targetId: musician.id, tier: null }));
}

/** Dueño de una tier list por su id, sin mirar quién la ve: la lectura que sigue aplica las reglas de visibilidad. */
async function tierOwner(id: string): Promise<{ id: string; username: string } | null> {
  const [row] = await db
    .select({ id: appUser.id, username: appUser.username })
    .from(userList)
    .innerJoin(appUser, eq(appUser.id, userList.ownerId))
    .where(and(eq(userList.id, id), eq(userList.kind, "tier")))
    .limit(1);
  return row ?? null;
}

/**
 * Lo que "Arma la tuya" toma de una tier list ajena: lo que su página pública muestra en niveles (nunca la bandeja), en orden, y sus etiquetas. Una
 * propia, que no se puede ver o que no es una tier list responde `LAMINA_NOT_FOUND`, sin revelar cuál de esos casos es.
 */
async function readInspiringTierList(viewerId: string, id: string): Promise<TierListDetail> {
  const owner = await tierOwner(id);
  if (!owner || owner.id === viewerId) throw notFound();
  return getUserTierList(owner.username, id, viewerId);
}

async function placementsFromLamina(ownerId: string, kind: TierListKind, id: string): Promise<Placement[]> {
  const inspiring = await readInspiringTierList(ownerId, id);
  if (inspiring.entityType !== kind.entityType || inspiring.instrument !== kind.instrument) throw invalid("La tier list es de otro tipo");
  // Una personalizada se copia aparte (sus elementos son nuevos, de quien la arma): `copyCustomItems`.
  if (kind.entityType === "custom") return [];
  const targetIds = [...new Set(inspiring.tiers.flat().map((item) => item.target.id))].slice(0, TIER_LIST_MAX_ITEMS);
  if (targetIds.length === 0) throw invalid("La tier list no tiene ítems en sus niveles");
  // Por la nota de quien la arma: nunca las notas, el orden dentro de un nivel ni la bandeja de la otra persona.
  return placeTargets(ownerId, kind.entityType, targetIds, kind.instrument);
}

function placementsFor(ownerId: string, kind: TierListKind, source: TierListSource): Promise<Placement[]> {
  const { entityType, instrument } = kind;
  if (entityType === "custom" && source.type !== "empty" && source.type !== "lamina") throw invalid("Una tier list personalizada nace vacía");
  switch (source.type) {
    case "discography":
      if (entityType !== "release-group") throw invalid("Una discografía arma una tier list de discos");
      return placementsFromDiscography(ownerId, source.artistId);
    case "album":
      if (entityType !== "recording") throw invalid("Las canciones de un disco arman una tier list de canciones");
      return placementsFromAlbum(ownerId, source.releaseGroupId);
    case "picked":
      return placementsFromPicked(ownerId, kind, source.targetIds);
    case "lamina":
      return placementsFromLamina(ownerId, kind, source.id);
    case "members":
      if (entityType !== "artist") throw invalid("Los integrantes de una banda arman una tier list de artistas o de músicos");
      return placementsFromMembers(ownerId, kind, source.artistId);
    case "followed":
      if (entityType !== "artist" || instrument) throw invalid("Los artistas que sigues arman una tier list de artistas");
      return placementsFromFollowed(ownerId);
    case "instrument":
      if (!instrument) throw invalid("Las sugerencias por instrumento arman una tier list de músicos");
      return placementsFromInstrument(instrument);
    case "empty":
      return Promise.resolve([]);
  }
}

function targetColumn(entityType: TierListEntityType, targetId: string) {
  if (entityType === "recording") return { recordingId: targetId };
  if (entityType === "artist") return { artistId: targetId };
  if (entityType === "custom") return { customItemId: targetId };
  return { releaseGroupId: targetId };
}

/** El tipo y el instrumento juntos: un instrumento solo en artistas, de la lista cerrada. */
export function validateTierListKind(entityType: TierListEntityType, instrument: string | null | undefined): TierListKind {
  if (instrument === null || instrument === undefined) return { entityType, instrument: null };
  if (entityType !== "artist") throw invalid("Solo una tier list de artistas lleva instrumento");
  if (!(INSTRUMENTS as readonly string[]).includes(instrument)) throw invalid(`El instrumento debe ser ${INSTRUMENTS.join(", ")}`);
  return { entityType, instrument: instrument as Instrument };
}

/** Posiciones en el orden de la lista: S … E y al final la bandeja; dentro de cada uno, el orden recibido. */
function orderedPlacements(placements: readonly Placement[]): Placement[] {
  const rank = (tier: number | null) => (tier === null ? TIER_COUNT : tier);
  return placements.map((p, index) => ({ p, index })).sort((a, b) => rank(a.p.tier) - rank(b.p.tier) || a.index - b.index).map(({ p }) => p);
}

export async function createTierList(
  ownerId: string,
  params: { title: string; entityType: TierListEntityType; instrument?: Instrument | null; source: TierListSource },
): Promise<TierListDetail> {
  const title = normalizeTitle(params.title);
  const kind = validateTierListKind(params.entityType, params.instrument);
  // Fuera de la transacción: puede sincronizar la discografía con MusicBrainz.
  const placements = orderedPlacements(await placementsFor(ownerId, kind, params.source));
  // Una personalizada desde otra: sus nombres y textos, como elementos nuevos de quien la arma (sin imágenes, que son de quien las subió).
  const copied = kind.entityType === "custom" && params.source.type === "lamina" ? await customItemsToCopy(ownerId, params.source.id) : [];
  // Copiar las etiquetas de la otra persona es una elección de quien la arma; sin ella, S a F. Ya leída arriba con las reglas públicas.
  const labels =
    params.source.type === "lamina" && params.source.copyLabels
      ? (await readInspiringTierList(ownerId, params.source.id)).labels
      : [...DEFAULT_TIER_LABELS];
  const created = await db.transaction(async (tx) => {
    // Armada desde una fuente: nace privada, como un Top N desde una fuente. Publicarla es un gesto aparte.
    const [row] = await tx
      .insert(userList)
      .values({
        ownerId,
        entityType: kind.entityType,
        tierInstrument: kind.instrument,
        title,
        audience: "private",
        kind: "tier",
        tierLabels: labels,
        theme: "personal_ranking",
      })
      .returning();
    if (!row) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear la tier list");
    if (copied.length > 0) {
      const own = await tx.insert(tierCustomItem).values(copied.map((item) => ({ ownerId, name: item.name, imageTitle: item.imageTitle }))).returning({ id: tierCustomItem.id });
      await tx.insert(userListItem).values(own.map((item, index) => ({ listId: row.id, position: index + 1, tier: null, customItemId: item.id })));
    } else if (placements.length > 0) {
      await tx
        .insert(userListItem)
        .values(placements.map((p, index) => ({ listId: row.id, position: index + 1, tier: p.tier, ...targetColumn(kind.entityType, p.targetId) })));
    }
    return row;
  });
  return buildTierDetail(created, { forOwner: true });
}

export async function getOwnedTierList(id: string, ownerId: string): Promise<TierListDetail> {
  return buildTierDetail(await requireOwnedTier(id, ownerId), { forOwner: true });
}

/** Lectura ajena con las reglas de la página pública; la bandeja nunca sale. */
export async function getUserTierList(username: string, id: string, viewerId: string | null): Promise<TierListDetail> {
  const { row } = await findVisibleLamina(username, id, viewerId);
  if (row.kind !== "tier") throw notFound();
  // Aun para el dueño, la página pública es la vista de los demás: sin bandeja ni notas apagadas.
  return buildTierDetail(row, { forOwner: false });
}

export async function updateTierList(
  id: string,
  ownerId: string,
  changes: { title?: string; audience?: Audience; showScores?: boolean; showTitles?: boolean; tierLabels?: string[] },
): Promise<TierListDetail> {
  const labels = changes.tierLabels ? normalizeTierLabels(changes.tierLabels) : undefined;
  const title = changes.title !== undefined ? normalizeTitle(changes.title) : undefined;
  const updated = await db
    .update(userList)
    .set({
      ...(title !== undefined ? { title } : {}),
      ...(changes.audience ? { audience: changes.audience } : {}),
      ...(changes.showScores !== undefined ? { laminaShowScores: changes.showScores } : {}),
      ...(changes.showTitles !== undefined ? { laminaShowTitles: changes.showTitles } : {}),
      ...(labels ? { tierLabels: labels } : {}),
    })
    .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "tier")))
    .returning({ id: userList.id });
  if (updated.length === 0) throw notFound();
  return getOwnedTierList(id, ownerId);
}

/**
 * Guarda la disposición completa: siete niveles y la bandeja, como ids de ítem. Debe traer exactamente los ítems de la tier list;
 * si no (otra pestaña quitó uno, por ejemplo), `VALIDATION_ERROR` sin cambiar nada. No toca ninguna valoración.
 */
export async function arrangeTierList(
  id: string,
  ownerId: string,
  arrangement: { tiers: string[][]; tray: string[] },
): Promise<TierListDetail> {
  if (arrangement.tiers.length !== TIER_COUNT) throw new ApiError("VALIDATION_ERROR", 400, "Una tier list tiene siete niveles");
  const placed = [...arrangement.tiers.flatMap((ids, tier) => ids.map((itemId) => ({ itemId, tier }))), ...arrangement.tray.map((itemId) => ({ itemId, tier: null }))];

  await db.transaction(async (tx) => {
    const [row] = await tx
      .select({ id: userList.id, title: userList.title })
      .from(userList)
      .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "tier")))
      .for("update")
      .limit(1);
    if (!row) throw notFound();
    const current = await tx.select({ id: userListItem.id }).from(userListItem).where(eq(userListItem.listId, id));
    const known = new Set(current.map((item) => item.id));
    const sent = new Set(placed.map((p) => p.itemId));
    if (placed.length !== known.size || sent.size !== known.size || placed.some((p) => !known.has(p.itemId))) {
      throw new ApiError("VALIDATION_ERROR", 400, "La disposición no coincide con los discos de la tier list");
    }
    await applyItemPlacements(
      tx,
      id,
      placed.map((p, index) => ({ itemId: p.itemId, position: index + 1, tier: p.tier })),
    );
    // Toca `updated_at` por el trigger: versiona la imagen y ordena el listado.
    await tx.update(userList).set({ title: row.title }).where(eq(userList.id, id));
  });
  return getOwnedTierList(id, ownerId);
}

export async function removeTierListItem(id: string, ownerId: string, itemId: string): Promise<TierListDetail> {
  const row = await requireOwnedTier(id, ownerId);
  // Un elemento propio se borra con su ítem (trigger); su imagen, del storage, después.
  const imageId = row.entityType === "custom" ? await customItemImageOfListItem(itemId) : null;
  const removed = await db
    .delete(userListItem)
    .where(and(eq(userListItem.listId, id), eq(userListItem.id, itemId)))
    .returning({ id: userListItem.id });
  if (removed.length > 0) await db.update(userList).set({ title: row.title }).where(eq(userList.id, id));
  if (removed.length > 0 && imageId) await deleteImagesQuietly([imageId]);
  return getOwnedTierList(id, ownerId);
}

/**
 * Agrega a mano al final del nivel de la nota del dueño, o de la bandeja si no la tiene. Idempotente: un repetido no cambia nada. El tope se cuenta
 * con la fila de la lista bloqueada; la validación y la nota se leen antes, con otra conexión (mismo motivo que en `addLaminaItems`).
 */
export async function addTierListItem(id: string, ownerId: string, targetId: string): Promise<TierListDetail> {
  const row = await requireOwnedTier(id, ownerId);
  const kind = kindOf(row);
  const entityType = kind.entityType;
  await assertTargetsExist(kind, [targetId]);
  const [placement] = await placeTargets(ownerId, entityType, [targetId], kind.instrument);

  await db.transaction(async (tx) => {
    const [locked] = await tx
      .select({ id: userList.id, title: userList.title })
      .from(userList)
      .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "tier")))
      .for("update")
      .limit(1);
    if (!locked) throw notFound();
    const column = entityType === "recording" ? userListItem.recordingId : entityType === "artist" ? userListItem.artistId : userListItem.releaseGroupId;
    const current = await tx.select({ target: column, position: userListItem.position }).from(userListItem).where(eq(userListItem.listId, id));
    if (current.some((item) => item.target === targetId)) return;
    if (current.length >= TIER_LIST_MAX_ITEMS) throw invalid(`Una tier list lleva hasta ${TIER_LIST_MAX_ITEMS} ítems`);
    const last = current.reduce((max, item) => Math.max(max, item.position), 0);
    // Al final de todo: dentro de su nivel (o de la bandeja) queda último, porque el orden de cada uno es el de `position`.
    await tx.insert(userListItem).values({ listId: id, position: last + 1, tier: placement!.tier, ...targetColumn(entityType, targetId) });
    await tx.update(userList).set({ title: locked.title }).where(eq(userList.id, id));
  });
  return getOwnedTierList(id, ownerId);
}

export interface TierInspiration {
  id: string;
  title: string;
  entityType: TierListEntityType;
  instrument: Instrument | null;
  /** Ítems en sus niveles: lo que la nueva traerá. */
  itemCount: number;
  labels: string[];
  /** Si renombró algún nivel: solo entonces se ofrece copiarlas. */
  customLabels: boolean;
  ownerUsername: string;
}

/**
 * Resumen de una tier list ajena para el formulario de "Arma la tuya", con las reglas de su página pública. `null` si no existe, no se puede ver o es
 * propia: el formulario queda como siempre y no revela nada. Nunca trae ítems, notas ni bandeja.
 */
export async function getTierInspiration(id: string, viewerId: string): Promise<TierInspiration | null> {
  try {
    const owner = await tierOwner(id);
    const inspiring = await readInspiringTierList(viewerId, id);
    return {
      id,
      title: inspiring.title,
      entityType: inspiring.entityType,
      instrument: inspiring.instrument,
      itemCount: inspiring.tiers.flat().length,
      labels: inspiring.labels,
      customLabels: inspiring.labels.some((label, index) => label !== DEFAULT_TIER_LABELS[index]),
      ownerUsername: owner!.username,
    };
  } catch (error) {
    if (error instanceof ApiError) return null;
    throw error;
  }
}

/**
 * Los elementos visibles en los niveles de una personalizada ajena, en orden, para "Arma la tuya": nombre y texto para la imagen, nunca la imagen ni
 * lo ocultado por la moderación (la lectura pública ya lo omite).
 */
async function customItemsToCopy(viewerId: string, id: string): Promise<{ name: string; imageTitle: string | null }[]> {
  const inspiring = await readInspiringTierList(viewerId, id);
  if (inspiring.entityType !== "custom") throw invalid("La tier list es de otro tipo");
  const items = inspiring.tiers.flat().slice(0, TIER_LIST_MAX_ITEMS);
  if (items.length === 0) throw invalid("La tier list no tiene ítems en sus niveles");
  return items.map((item) => ({ name: item.target.title, imageTitle: item.custom?.imageTitle ?? null }));
}

export { requireOwnedTier, invalid as tierValidationError };
