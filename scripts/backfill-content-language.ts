import { backfillContentLanguage } from "@/services/content-language-backfill";

/**
 * Detecta el idioma de las reseñas y los comentarios que no lo tienen (openspec: add-content-language, migración 0134). Repetible. No cambia la
 * fecha de edición de las reseñas ni un idioma elegido por su autor, y solo informa de conteos, nunca de textos.
 *
 * Uso:
 *   npx tsx --env-file=.env scripts/backfill-content-language.ts [--dry-run]
 *
 * Cada lote de reseñas bloquea la tabla un instante para desactivar su trigger de fecha: correrlo con poca actividad.
 */
async function main() {
  const args = process.argv.slice(2);
  const unknown = args.find((arg) => arg !== "--dry-run");
  if (unknown) {
    console.error(`Argumento desconocido: ${unknown}`);
    process.exit(1);
  }
  const dryRun = args.includes("--dry-run");
  for (const table of ["comment", "review"] as const) {
    const { scanned, byLanguage } = await backfillContentLanguage(table, { dryRun });
    const counts = Object.entries(byLanguage).sort((a, b) => b[1] - a[1]);
    const total = counts.reduce((sum, [, count]) => sum + count, 0);
    console.log(
      `${dryRun ? "[dry-run] " : ""}${table}: ${scanned} sin idioma, ${total} detectados` +
        (counts.length ? ` (${counts.map(([code, count]) => `${code} ${count}`).join(", ")})` : ""),
    );
  }
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
