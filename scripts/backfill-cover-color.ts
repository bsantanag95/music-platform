import { and, eq, exists, isNotNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { collectionEntry, releaseGroup } from "@/db/schema";
import { refreshCoverColor } from "@/services/catalog/cover-color";

/**
 * Calcula el color de las carátulas de los álbumes que están en alguna colección física (openspec:
 * redesign-collection-vitrina-phase3, migración 0118), para que la vista Lomos no empiece en gris. Lo demás se calcula solo al
 * listar una colección o al espejar la carátula. Idempotente: solo toca lo que falta o salió de una carátula anterior.
 *
 * Uso:
 *   npx tsx --env-file=.env scripts/backfill-cover-color.ts [--dry-run]
 *
 * `--dry-run` cuenta lo pendiente sin descargar ni guardar nada.
 */
const args = process.argv.slice(2);
const unknown = args.find((arg) => arg !== "--dry-run");
if (unknown) {
  console.error(`Argumento desconocido: ${unknown}`);
  process.exit(1);
}

async function main() {
  const rows = await db
    .select({ id: releaseGroup.id, title: releaseGroup.title, cover: releaseGroup.coverThumbUrl })
    .from(releaseGroup)
    .where(
      and(
        isNotNull(releaseGroup.coverThumbUrl),
        sql`${releaseGroup.coverColorSource} IS DISTINCT FROM ${releaseGroup.coverThumbUrl}`,
        exists(db.select({ one: sql`1` }).from(collectionEntry).where(eq(collectionEntry.releaseGroupId, releaseGroup.id))),
      ),
    );
  if (args.includes("--dry-run")) {
    console.log(`[dry-run] ${rows.length} carátulas sin color al día.`);
    return;
  }
  const totals = { saved: 0, unreadable: 0, unavailable: 0 };
  for (const row of rows) {
    const result = await refreshCoverColor(row.id, row.cover!);
    totals[result] += 1;
    if (result !== "saved") console.log(`${row.title}: ${result === "unavailable" ? "no se pudo descargar" : "imagen ilegible"}`);
  }
  console.log(
    `${rows.length} carátulas: ${totals.saved} con color, ${totals.unreadable} ilegibles, ${totals.unavailable} sin descargar (se reintentan).`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
