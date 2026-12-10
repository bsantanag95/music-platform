// Cuadro personal de eliminación directa (openspec: add-tournaments-phase1, tramo B; spec bracket-laminas; ADR 0082): una Lámina de
// autor sobre user_list / user_list_item con kind = 'bracket' (migración 0113), como el Top N y la tier list. La posición del ítem es
// su siembra (1 = favorito) y `lamina_format` el tamaño (b4 … b64). Las elecciones van en `bracket_pick`, una por cruce; las reglas
// (siembra estándar, qué cruce está listo, qué se borra al cambiar una elección) son las funciones puras de `src/lib/brackets/seed.ts`,
// que el cliente usa para jugar y este servicio para validar con la lista bloqueada.
//
// Elegir nunca escribe valoraciones ni vota en duelos. Nace "Solo yo": sus fuentes pueden traer favoritos, listas o notas privadas.

import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { appUser, artist, bracketPick, rating, release, track, userList, userListItem } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import {
  BRACKET_MAX_SIZE,
  BRACKET_MIN_SIZE,
  applyPick,
  bracketFormat,
  bracketSizeOf,
  fittingBracketSize,
  livePicks,
  type BracketFormat,
  type BracketPick,
  type BracketSize,
} from "@/lib/brackets/seed";
import { compareByYear } from "@/services/catalog/artist-discography-view";
import { findOrIngestOwnDiscography, readArtistDiscography } from "@/services/catalog/ingest-discography";
import { isMainDisc } from "@/services/laminas/discography";
import { findVisibleLamina, notFound, type LaminaRow, type LaminaScore } from "@/services/laminas/laminas";
import { listItems, normalizeTitle, resolveListTarget, type UserListItemEntry } from "@/services/lists/lists";
import { applyItemPlacements } from "@/services/lists/reorder";
import type { Audience } from "@/services/social/types";

export type BracketEntityType = "artist" | "release-group" | "recording";

export type BracketItem = UserListItemEntry & { seed: number; score: LaminaScore | null };

export interface BracketDetail {
  id: string;
  kind: "bracket";
  title: string;
  entityType: BracketEntityType;
  size: BracketSize;
  audience: Audience;
  updatedAt: string;
  /** Participantes en orden de siembra. La nota del dueño solo la ve el dueño (para "Resolver por mis notas"). */
  items: BracketItem[];
  /** Elecciones vigentes: `winner` es el id del ítem. */
  picks: BracketPick[];
}

/**
 * De dónde sale un cuadro: los discos principales de un artista, o lo elegido en la vista previa de tus valoraciones, favoritos o una lista,
 * o con el buscador (`picked`, de cualquier tipo). Con más participantes que el tamaño se quedan los mejor valorados por el dueño.
 */
export type BracketSource = { type: "discography"; artistId: string } | { type: "picked"; targetIds: string[] };

function invalid(message: string): ApiError {
  return new ApiError("VALIDATION_ERROR", 400, message);
}

const RATING_COLUMN = {
  artist: rating.artistId,
  "release-group": rating.releaseGroupId,
  recording: rating.recordingId,
} as const;

const ITEM_COLUMN = {
  artist: "artistId",
  "release-group": "releaseGroupId",
  recording: "recordingId",
} as const;

/** Notas vigentes del dueño por id del objetivo. */
async function scoresOf(ownerId: string, entityType: BracketEntityType, targetIds: readonly string[]): Promise<Map<string, LaminaScore>> {
  if (targetIds.length === 0) return new Map();
  const column = RATING_COLUMN[entityType];
  const rows = await db
    .select({ targetId: column, stars: rating.stars, detailedScore: rating.detailedScore })
    .from(rating)
    .where(and(eq(rating.userId, ownerId), inArray(column, [...targetIds])));
  return new Map(rows.flatMap((row) => (row.targetId ? [[row.targetId, { stars: row.stars, detailedScore: row.detailedScore }] as const] : [])));
}

const scoreValue = (score: LaminaScore | undefined) => (score ? Number(score.stars) * 1000 + (score.detailedScore ?? 0) : -1);

/** Ordena por la nota del dueño (la siembra propuesta), conservando el orden recibido entre iguales, y recorta al tamaño. */
export function proposeSeeds(targetIds: readonly string[], scores: ReadonlyMap<string, LaminaScore>, size: number): string[] {
  return targetIds
    .map((id, index) => ({ id, index, value: scoreValue(scores.get(id)) }))
    .sort((a, b) => b.value - a.value || a.index - b.index)
    .slice(0, size)
    .map((entry) => entry.id);
}

async function discographyTargets(artistId: string): Promise<string[]> {
  const [row] = await db.select().from(artist).where(eq(artist.id, artistId)).limit(1);
  if (!row) throw invalid("El artista no existe");
  // Si ya está sincronizada se lee tal cual: armar un cuadro no dispara una resincronización.
  const rows = row.discographySyncedAt ? await readArtistDiscography(artistId) : await findOrIngestOwnDiscography(row);
  return rows
    .filter(isMainDisc)
    .map((disc) => ({ id: disc.id, title: disc.title, year: disc.firstReleaseYear }))
    .sort(compareByYear)
    .map((disc) => disc.id);
}

/** Las canciones de los discos principales de un artista, en el orden de sus discos y de sus pistas, sin repetir. */
async function discographySongs(artistId: string): Promise<string[]> {
  const discs = await discographyTargets(artistId);
  if (discs.length === 0) return [];
  const rows = await db
    .select({ releaseGroupId: release.releaseGroupId, recordingId: track.recordingId })
    .from(release)
    .innerJoin(track, eq(track.releaseId, release.id))
    .where(and(eq(release.isRepresentative, true), inArray(release.releaseGroupId, discs)))
    .orderBy(asc(track.discNumber), asc(track.position));
  const order = new Map(discs.map((id, index) => [id, index]));
  const sorted = rows.map((row, index) => ({ row, index })).sort((a, b) => order.get(a.row.releaseGroupId)! - order.get(b.row.releaseGroupId)! || a.index - b.index);
  return [...new Set(sorted.map(({ row }) => row.recordingId))];
}

async function assertTargets(entityType: BracketEntityType, targetIds: readonly string[]): Promise<void> {
  for (const targetId of targetIds) {
    await resolveListTarget(entityType, targetId).catch(() => {
      throw invalid("Algún participante no existe o no es del tipo del cuadro");
    });
  }
}

async function requireOwnedBracket(id: string, ownerId: string): Promise<LaminaRow> {
  const [row] = await db
    .select()
    .from(userList)
    .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "bracket")))
    .limit(1);
  if (!row) throw notFound();
  return row;
}

async function readPicks(listId: string): Promise<BracketPick[]> {
  const rows = await db
    .select({ round: bracketPick.round, slot: bracketPick.slot, winner: bracketPick.winnerItemId })
    .from(bracketPick)
    .where(eq(bracketPick.listId, listId))
    .orderBy(asc(bracketPick.round), asc(bracketPick.slot));
  return rows;
}

async function buildBracketDetail(row: LaminaRow, { forOwner }: { forOwner: boolean }): Promise<BracketDetail> {
  const entityType = row.entityType as BracketEntityType;
  const [items, picks] = await Promise.all([listItems(row.id), readPicks(row.id)]);
  const scores = forOwner ? await scoresOf(row.ownerId, entityType, items.map((item) => item.target.id)) : new Map<string, LaminaScore>();
  const ids = items.map((item) => item.id);
  return {
    id: row.id,
    kind: "bracket",
    title: row.title,
    entityType,
    size: bracketSizeOf(row.laminaFormat as BracketFormat),
    audience: row.audience as Audience,
    updatedAt: row.updatedAt.toISOString(),
    items: items.map((item, index) => ({ ...item, seed: index + 1, score: scores.get(item.target.id) ?? null })),
    // Solo las que llegan a su cruce: una fila vieja que ya no vale no se muestra.
    picks: livePicks(ids, picks),
  };
}

export async function createBracket(
  ownerId: string,
  params: { title: string; entityType: BracketEntityType; size: BracketSize; source: BracketSource },
): Promise<BracketDetail> {
  const { entityType, source } = params;
  if (source.type === "discography" && entityType === "artist") throw invalid("La discografía arma cuadros de discos o de canciones");
  const targetIds = [
    ...new Set(
      source.type === "picked"
        ? source.targetIds
        : entityType === "recording"
          ? await discographySongs(source.artistId)
          : await discographyTargets(source.artistId),
    ),
  ];
  if (source.type === "picked") await assertTargets(entityType, targetIds);
  const size = fittingBracketSize(targetIds.length, params.size);
  if (!size) throw invalid(`Un cuadro necesita al menos ${BRACKET_MIN_SIZE} participantes`);
  const scores = await scoresOf(ownerId, entityType, targetIds);
  const seeds = proposeSeeds(targetIds, scores, size);

  const created = await db.transaction(async (tx) => {
    const [row] = await tx
      .insert(userList)
      .values({
        ownerId,
        entityType,
        title: normalizeTitle(params.title),
        // Nace privado siempre: una fuente puede traer favoritos, listas o notas privadas.
        audience: "private",
        kind: "bracket",
        laminaFormat: bracketFormat(size),
        theme: "personal_ranking",
      })
      .returning();
    if (!row) throw new ApiError("INTERNAL_ERROR", 500, "No se pudo crear el cuadro");
    await tx.insert(userListItem).values(seeds.map((targetId, index) => ({ listId: row.id, position: index + 1, [ITEM_COLUMN[entityType]]: targetId })));
    return row;
  });
  return buildBracketDetail(created, { forOwner: true });
}

export async function getOwnedBracket(id: string, ownerId: string): Promise<BracketDetail> {
  return buildBracketDetail(await requireOwnedBracket(id, ownerId), { forOwner: true });
}

/** Lectura ajena de un cuadro, con las reglas de la página pública de las Láminas (audiencia, moderación). */
export async function getUserBracket(username: string, id: string, viewerId: string | null): Promise<BracketDetail> {
  const { row, forOwner } = await findVisibleLamina(username, id, viewerId);
  if (row.kind !== "bracket") throw notFound();
  return buildBracketDetail(row, { forOwner });
}

/** Dueño de un cuadro por su id, sin mirar quién lo ve: la lectura que sigue aplica las reglas de visibilidad. */
export async function bracketOwnerUsername(id: string): Promise<string | null> {
  const [row] = await db
    .select({ username: appUser.username })
    .from(userList)
    .innerJoin(appUser, eq(appUser.id, userList.ownerId))
    .where(and(eq(userList.id, id), eq(userList.kind, "bracket")))
    .limit(1);
  return row?.username ?? null;
}

export async function updateBracket(id: string, ownerId: string, changes: { title?: string; audience?: Audience }): Promise<BracketDetail> {
  await requireOwnedBracket(id, ownerId);
  await db
    .update(userList)
    .set({
      ...(changes.title !== undefined ? { title: normalizeTitle(changes.title) } : {}),
      ...(changes.audience ? { audience: changes.audience } : {}),
    })
    .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "bracket")));
  return getOwnedBracket(id, ownerId);
}

async function lockBracket(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], id: string, ownerId: string): Promise<LaminaRow> {
  const [row] = await tx
    .select()
    .from(userList)
    .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "bracket")))
    .for("update")
    .limit(1);
  if (!row) throw notFound();
  return row;
}

/**
 * Reordena la siembra: `itemIds` trae exactamente los participantes en el orden nuevo. Si el orden cambia, el cuadro vuelve a la
 * primera ronda (las elecciones se borran; la interfaz lo avisa antes de guardar).
 */
export async function setBracketSeeds(id: string, ownerId: string, itemIds: string[]): Promise<BracketDetail> {
  await db.transaction(async (tx) => {
    const row = await lockBracket(tx, id, ownerId);
    const current = await tx
      .select({ id: userListItem.id })
      .from(userListItem)
      .where(eq(userListItem.listId, id))
      .orderBy(asc(userListItem.position), asc(userListItem.id));
    const known = new Set(current.map((item) => item.id));
    if (itemIds.length !== known.size || new Set(itemIds).size !== known.size || itemIds.some((item) => !known.has(item))) {
      throw invalid("La siembra no coincide con los participantes del cuadro");
    }
    if (itemIds.every((itemId, index) => current[index]?.id === itemId)) return;
    await applyItemPlacements(
      tx,
      id,
      itemIds.map((itemId, index) => ({ itemId, position: index + 1 })),
    );
    await tx.delete(bracketPick).where(eq(bracketPick.listId, id));
    // Toca `updated_at` por el trigger.
    await tx.update(userList).set({ title: row.title }).where(eq(userList.id, id));
  });
  return getOwnedBracket(id, ownerId);
}

/**
 * Guarda elecciones en orden, en una transacción con el cuadro bloqueado: cada una debe llegar a su cruce con las anteriores
 * aplicadas (si no, `VALIDATION_ERROR` y no se guarda nada). Cambiar una elección borra las posteriores que dependían de ella.
 */
export async function setBracketPicks(id: string, ownerId: string, picks: BracketPick[]): Promise<BracketDetail> {
  if (picks.length === 0 || picks.length > BRACKET_MAX_SIZE - 1) throw invalid("Las elecciones no son válidas");
  await db.transaction(async (tx) => {
    const row = await lockBracket(tx, id, ownerId);
    const items = (
      await tx
        .select({ id: userListItem.id })
        .from(userListItem)
        .where(eq(userListItem.listId, id))
        .orderBy(asc(userListItem.position), asc(userListItem.id))
    ).map((item) => item.id);
    if (items.length !== bracketSizeOf(row.laminaFormat as BracketFormat)) throw invalid("El cuadro no está completo");
    const stored = await tx
      .select({ round: bracketPick.round, slot: bracketPick.slot, winner: bracketPick.winnerItemId })
      .from(bracketPick)
      .where(eq(bracketPick.listId, id));
    let current = livePicks(items, stored);
    for (const pick of picks) {
      const result = applyPick(items, current, pick);
      if (!result) throw invalid("El ganador no llega a ese cruce");
      current = result.picks;
    }
    await tx.delete(bracketPick).where(eq(bracketPick.listId, id));
    await tx.insert(bracketPick).values(current.map((pick) => ({ listId: id, round: pick.round, slot: pick.slot, winnerItemId: pick.winner })));
    await tx.update(userList).set({ title: row.title }).where(eq(userList.id, id));
  });
  return getOwnedBracket(id, ownerId);
}

/** Borra todas las elecciones: el cuadro vuelve a la primera ronda. */
export async function resetBracketPicks(id: string, ownerId: string): Promise<BracketDetail> {
  await requireOwnedBracket(id, ownerId);
  await db.delete(bracketPick).where(eq(bracketPick.listId, id));
  return getOwnedBracket(id, ownerId);
}
