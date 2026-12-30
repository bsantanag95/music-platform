import { and, asc, eq, gt, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { comment, review } from "@/db/schema";
import { detectContentLanguage } from "./content-language";

// Relleno del idioma de lo publicado antes de guardarlo (openspec: add-content-language, D8). Repetible: solo mira filas sin idioma, y las que
// siguen siendo dudosas se quedan igual. Lo llama `scripts/backfill-content-language.ts`.

const BATCH_SIZE = 200;

export interface LanguageBackfillReport {
  /** Textos sin idioma revisados. */
  scanned: number;
  /** Cuántos recibieron (o recibirían) cada idioma; los demás siguen sin idioma. */
  byLanguage: Record<string, number>;
}

/** Con `dryRun` solo cuenta. `batchSize` existe para probar el paso de un lote al siguiente. */
export async function backfillContentLanguage(
  table: "comment" | "review",
  { dryRun, batchSize = BATCH_SIZE }: { dryRun: boolean; batchSize?: number },
): Promise<LanguageBackfillReport> {
  const target = table === "comment" ? comment : review;
  const report: LanguageBackfillReport = { scanned: 0, byLanguage: {} };
  let after: string | null = null;
  for (;;) {
    const rows: { id: string; body: string }[] = await db
      .select({ id: target.id, body: target.body })
      .from(target)
      .where(and(isNull(target.language), after ? gt(target.id, after) : undefined))
      .orderBy(asc(target.id))
      .limit(batchSize);
    if (rows.length === 0) return report;
    after = rows[rows.length - 1]!.id;
    report.scanned += rows.length;

    const found: { id: string; body: string; language: string }[] = [];
    for (const row of rows) {
      const language = await detectContentLanguage(row.body);
      if (!language) continue;
      found.push({ ...row, language });
      report.byLanguage[language] = (report.byLanguage[language] ?? 0) + 1;
    }
    if (dryRun || found.length === 0) continue;

    await db.transaction(async (tx) => {
      // `trg_review_touch` cambiaría `updated_at`, y la actividad, el feed y el perfil ordenan por esa fecha. Mismo recurso que las migraciones
      // 0111 y 0114; si algo falla, la transacción deshace también esto.
      if (table === "review") await tx.execute(sql`ALTER TABLE review DISABLE TRIGGER trg_review_touch`);
      for (const { id, body, language } of found) {
        // Si alguien lo editó mientras tanto, manda lo que guardó la edición.
        await tx.update(target).set({ language }).where(and(eq(target.id, id), isNull(target.language), eq(target.body, body)));
      }
      if (table === "review") await tx.execute(sql`ALTER TABLE review ENABLE TRIGGER trg_review_touch`);
    });
  }
}
