import { and, eq, lt, notExists, sql } from "drizzle-orm";
import { db } from "@/db";
import { image, tierCustomItem } from "@/db/schema";
import { safeErrorMessage } from "@/db/errors";
import { imageService } from "@/services/storage/image-service";

/**
 * Barrido de imágenes huérfanas de elementos propios de tier lists (openspec: add-tier-list-kinds, ADR 0094).
 *
 * Uso:
 *   npx tsx --env-file=.env scripts/sweep-orphan-images.ts            # solo cuenta y lista
 *   npx tsx --env-file=.env scripts/sweep-orphan-images.ts --apply    # además las borra (storage y fila)
 *
 * Una imagen `tier-item` queda huérfana cuando su elemento ya no la referencia y el borrado posterior falló (el storage no respondió) o no
 * llegó a correr: reemplazarla, quitarla, quitar el elemento, borrar la tier list o la cuenta la asocian o la sueltan primero y la borran
 * después, para no dejar nunca un elemento apuntando a una imagen inexistente. Solo cuenta las de más de una hora: una recién subida todavía
 * se está asociando. No toca avatares ni ningún otro tipo.
 */
const GRACE_MINUTES = 60;

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  const cutoff = new Date(Date.now() - GRACE_MINUTES * 60_000).toISOString();
  const orphans = await db
    .select({ id: image.id, storageKey: image.storageKey, createdAt: image.createdAt })
    .from(image)
    .where(
      and(
        eq(image.kind, "tier-item"),
        lt(image.createdAt, sql`${cutoff}::timestamptz`),
        notExists(db.select({ id: tierCustomItem.id }).from(tierCustomItem).where(eq(tierCustomItem.imageId, image.id))),
      ),
    );

  console.log(`${orphans.length} imagen(es) tier-item sin elemento, de más de ${GRACE_MINUTES} min.`);
  for (const orphan of orphans) console.log(`  ${orphan.id}  ${orphan.storageKey}  ${orphan.createdAt.toISOString()}`);
  if (!apply) {
    if (orphans.length > 0) console.log("Sin --apply no se borra nada.");
    return;
  }

  let failed = 0;
  for (const orphan of orphans) {
    try {
      await imageService.deleteImage(orphan.id);
    } catch (error) {
      failed++;
      console.error(`  ✗ ${orphan.id}: ${safeErrorMessage(error)}`);
    }
  }
  console.log(`Borradas ${orphans.length - failed}; fallaron ${failed} (quedan para el próximo barrido).`);
  if (failed > 0) process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    console.error(safeErrorMessage(error));
    process.exitCode = 1;
  })
  .finally(() => process.exit());
