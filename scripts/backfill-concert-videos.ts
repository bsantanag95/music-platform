import { and, asc, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { artist } from "@/db/schema";
import { syncArtistVideos } from "@/services/catalog/artist-videos";

/**
 * Marca los videos de concierto de los artistas ya ingeridos (openspec: add-concert-videos-phase1, ADR 0080). La ficha de un
 * artista lo hace sola en segundo plano en su próxima visita (vigencia de 30 días); el script lo hace en lote para los que
 * tienen la discografía sincronizada y nunca se buscó su video (`artist.videos_synced_at` en `NULL`).
 *
 * Uso:
 *   npx tsx --env-file=.env scripts/backfill-concert-videos.ts [--limit N]
 *
 * `--limit N` procesa como máximo N artistas (por antigüedad). Solo marca como video los discos que ya existen; no crea
 * discos. El cliente de MusicBrainz respeta el rate limit (≥1,1 s entre requests).
 */
function parseLimit(args: string[]): number | undefined {
  const index = args.indexOf("--limit");
  if (index === -1) return undefined;
  const value = Number(args[index + 1]);
  if (!Number.isInteger(value) || value < 1) {
    console.error("--limit necesita un entero positivo");
    process.exit(1);
  }
  return value;
}

async function main() {
  const limit = parseLimit(process.argv.slice(2));
  const query = db
    .select({ id: artist.id, name: artist.name })
    .from(artist)
    .where(and(isNotNull(artist.mbid), isNotNull(artist.discographySyncedAt), isNull(artist.videosSyncedAt)))
    .orderBy(asc(artist.createdAt));
  const pending = limit ? await query.limit(limit) : await query;
  console.log(`${pending.length} artista(s) sin búsqueda de videos\n`);

  let failed = 0;
  for (let i = 0; i < pending.length; i++) {
    const { id, name } = pending[i]!;
    try {
      await syncArtistVideos(id, { force: true });
      console.log(`[${i + 1}/${pending.length}] ${name}`);
    } catch (error) {
      failed++;
      console.error(`[${i + 1}/${pending.length}] ${name} · error: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  console.log(`\nListo. Errores: ${failed}`);
  process.exit(failed > 0 ? 1 : 0);
}

void main();
