// Imágenes de los elementos propios de las tier lists personalizadas (add-tier-list-kinds): el borrado en cascada de la base no toca el
// storage, así que quien borra una lista, un ítem o una cuenta lee antes sus imágenes y las borra después. Una que falla queda huérfana y la
// barre `scripts/sweep-orphan-images.ts`.

import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { tierCustomItem, userListItem } from "@/db/schema";
import { log } from "@/lib/log";
import { imageService } from "@/services/storage";

/** Borra imágenes del storage sin hacer fallar la operación: una que falla queda huérfana y la barre el script. */
export async function deleteImagesQuietly(imageIds: readonly (string | null)[]): Promise<void> {
  for (const imageId of imageIds) {
    if (!imageId) continue;
    await imageService.deleteImage(imageId).catch((error) => {
      log.error("[tier-item] no se pudo borrar la imagen del storage: queda huérfana", { error, imageId });
    });
  }
}

/** Las imágenes de los elementos propios de esas tier lists, antes de borrarlas (el borrado en cascada no toca el storage). */
export async function customItemImagesOfLists(listIds: readonly string[]): Promise<string[]> {
  if (listIds.length === 0) return [];
  const rows = await db
    .select({ imageId: tierCustomItem.imageId })
    .from(userListItem)
    .innerJoin(tierCustomItem, eq(tierCustomItem.id, userListItem.customItemId))
    .where(inArray(userListItem.listId, [...listIds]));
  return rows.flatMap((row) => (row.imageId ? [row.imageId] : []));
}

/** Las imágenes de todos los elementos propios de una cuenta, antes de borrarla. */
export async function customItemImagesOfOwner(ownerId: string): Promise<string[]> {
  const rows = await db.select({ imageId: tierCustomItem.imageId }).from(tierCustomItem).where(eq(tierCustomItem.ownerId, ownerId));
  return rows.flatMap((row) => (row.imageId ? [row.imageId] : []));
}

/** La imagen de un ítem de la lista, si es un elemento propio con imagen: para borrarla del storage al quitarlo. */
export async function customItemImageOfListItem(itemId: string): Promise<string | null> {
  const [row] = await db
    .select({ imageId: tierCustomItem.imageId })
    .from(userListItem)
    .innerJoin(tierCustomItem, eq(tierCustomItem.id, userListItem.customItemId))
    .where(eq(userListItem.id, itemId))
    .limit(1);
  return row?.imageId ?? null;
}
