// Elementos propios de una tier list personalizada (openspec: add-tier-list-kinds, migración 0126): nombre, texto opcional para la imagen para
// compartir e imagen subida. Cada uno es de una sola tier list (quitarlo de la lista lo borra, trigger `trg_user_list_item_drop_custom`). La
// imagen vive en `image` (ImageKind 'tier-item'), como el avatar: se asocia primero y la anterior se borra después, así un fallo del storage
// deja una imagen huérfana (la barre `scripts/sweep-orphan-images.ts`), nunca un elemento sin la imagen que se acaba de subir.

import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tierCustomItem, userList, userListItem } from "@/db/schema";
import { TIER_ITEM_IMAGE_TITLE_MAX, TIER_ITEM_NAME_MAX, TIER_LIST_MAX_ITEMS } from "@/lib/laminas/tiers";
import { notFound } from "@/services/laminas/laminas";
import { getOwnedTierList, requireOwnedTier, tierValidationError, type TierListDetail } from "@/services/laminas/tiers";
import { deleteImagesQuietly } from "@/services/laminas/tier-item-images";

function normalizeName(name: string): string {
  const trimmed = name.trim();
  if (trimmed.length === 0 || [...trimmed].length > TIER_ITEM_NAME_MAX) {
    throw tierValidationError(`El nombre lleva entre 1 y ${TIER_ITEM_NAME_MAX} caracteres`);
  }
  return trimmed;
}

/** `null` o vacío = automático (el nombre). */
function normalizeImageTitle(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  if (trimmed.length === 0) return null;
  if ([...trimmed].length > TIER_ITEM_IMAGE_TITLE_MAX) throw tierValidationError(`El título para la imagen lleva hasta ${TIER_ITEM_IMAGE_TITLE_MAX} caracteres`);
  return trimmed;
}

async function requireCustomTier(id: string, ownerId: string) {
  const row = await requireOwnedTier(id, ownerId);
  if (row.entityType !== "custom") throw tierValidationError("Solo una tier list personalizada tiene elementos propios");
  return row;
}

/** El elemento propio de esa tier list y de ese dueño; si no, `LAMINA_NOT_FOUND`, sin revelar si existe en otra. */
async function requireOwnItem(id: string, ownerId: string, customId: string) {
  const [row] = await db
    .select({ id: tierCustomItem.id, imageId: tierCustomItem.imageId })
    .from(tierCustomItem)
    .innerJoin(userListItem, eq(userListItem.customItemId, tierCustomItem.id))
    .where(and(eq(tierCustomItem.id, customId), eq(tierCustomItem.ownerId, ownerId), eq(userListItem.listId, id)))
    .limit(1);
  if (!row) throw notFound();
  return row;
}

/** Toca `updated_at` de la lista por su trigger: versiona la imagen para compartir y ordena el listado. */
async function touchList(id: string): Promise<void> {
  const [row] = await db.select({ title: userList.title }).from(userList).where(eq(userList.id, id)).limit(1);
  if (row) await db.update(userList).set({ title: row.title }).where(eq(userList.id, id));
}

/** Añade un elemento al final de la bandeja. El tope se cuenta con la lista bloqueada (la base lo repite con un trigger). */
export async function addTierCustomItem(
  id: string,
  ownerId: string,
  input: { name: string; imageTitle?: string | null },
): Promise<TierListDetail> {
  await requireCustomTier(id, ownerId);
  const name = normalizeName(input.name);
  const imageTitle = normalizeImageTitle(input.imageTitle);
  await db.transaction(async (tx) => {
    const [locked] = await tx
      .select({ id: userList.id, title: userList.title })
      .from(userList)
      .where(and(eq(userList.id, id), eq(userList.ownerId, ownerId), eq(userList.kind, "tier")))
      .for("update")
      .limit(1);
    if (!locked) throw notFound();
    const current = await tx.select({ position: userListItem.position }).from(userListItem).where(eq(userListItem.listId, id));
    if (current.length >= TIER_LIST_MAX_ITEMS) throw tierValidationError(`Una tier list lleva hasta ${TIER_LIST_MAX_ITEMS} ítems`);
    const last = current.reduce((max, item) => Math.max(max, item.position), 0);
    const [own] = await tx.insert(tierCustomItem).values({ ownerId, name, imageTitle }).returning({ id: tierCustomItem.id });
    await tx.insert(userListItem).values({ listId: id, position: last + 1, tier: null, customItemId: own!.id });
    await tx.update(userList).set({ title: locked.title }).where(eq(userList.id, id));
  });
  return getOwnedTierList(id, ownerId);
}

/** Cambia el nombre o el texto para la imagen (`null` vuelve a automático). No levanta una ocultación de la moderación. */
export async function updateTierCustomItem(
  id: string,
  ownerId: string,
  customId: string,
  changes: { name?: string; imageTitle?: string | null },
): Promise<TierListDetail> {
  await requireCustomTier(id, ownerId);
  await requireOwnItem(id, ownerId, customId);
  const name = changes.name !== undefined ? normalizeName(changes.name) : undefined;
  const imageTitle = changes.imageTitle !== undefined ? normalizeImageTitle(changes.imageTitle) : undefined;
  await db
    .update(tierCustomItem)
    .set({ ...(name !== undefined ? { name } : {}), ...(imageTitle !== undefined ? { imageTitle } : {}) })
    .where(eq(tierCustomItem.id, customId));
  await touchList(id);
  return getOwnedTierList(id, ownerId);
}

/**
 * Asocia una imagen ya subida (`imageService.upload` con kind 'tier-item') y borra la anterior. Si el elemento no es del dueño, borra la recién
 * subida para no dejarla huérfana. Una imagen retirada por la moderación sigue retirada: la nueva tampoco se muestra hasta que la restauren.
 */
export async function setTierCustomItemImage(id: string, ownerId: string, customId: string, imageId: string): Promise<TierListDetail> {
  let previous: string | null;
  try {
    await requireCustomTier(id, ownerId);
    previous = (await requireOwnItem(id, ownerId, customId)).imageId;
  } catch (error) {
    await deleteImagesQuietly([imageId]);
    throw error;
  }
  await db.update(tierCustomItem).set({ imageId }).where(eq(tierCustomItem.id, customId));
  if (previous && previous !== imageId) await deleteImagesQuietly([previous]);
  await touchList(id);
  return getOwnedTierList(id, ownerId);
}

/** Quita la imagen: el elemento vuelve a ser ficha de texto. Sin imagen, no hace nada. */
export async function removeTierCustomItemImage(id: string, ownerId: string, customId: string): Promise<TierListDetail> {
  await requireCustomTier(id, ownerId);
  const own = await requireOwnItem(id, ownerId, customId);
  if (own.imageId) {
    await db.update(tierCustomItem).set({ imageId: null }).where(eq(tierCustomItem.id, customId));
    await deleteImagesQuietly([own.imageId]);
    await touchList(id);
  }
  return getOwnedTierList(id, ownerId);
}
