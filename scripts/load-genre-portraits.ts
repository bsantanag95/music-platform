import { eq } from "drizzle-orm";
import { db } from "@/db";
import { artist } from "@/db/schema";
import { refreshArtistProfile } from "@/services/catalog/artist-profile-sync";
import { upsertArtistFromMb } from "@/services/catalog/ingest-artist";
import { PORTRAIT_PICKS } from "@/services/discovery/portrait-picks";
import { musicbrainz } from "@/services/musicbrainz/client";

/**
 * Trae a la base los artistas elegidos para representar a cada género en `/explore` (openspec: redesign-explore-genre-portraits, D8): crea
 * los que faltan por su MBID y completa su ficha, sus géneros y su foto, como la visita a su página. No carga discografías. Sin
 * correrlo, la sección usa a los artistas que ya están en la base.
 *
 * Uso:
 *   tsx --env-file=.env scripts/load-genre-portraits.ts [--dry-run] [--force]
 *
 * `--dry-run` solo mira la base e informa quién falta o no tiene foto, sin escribir ni consultar nada fuera.
 * `--force` vuelve a pedir la ficha y la foto de quien no tiene foto aunque se haya buscado hace menos de 30 días.
 * Es repetible: quien ya tiene foto se salta, y un fallo de red queda pendiente para la próxima corrida.
 * Requiere DATABASE_URL, MUSICBRAINZ_USER_AGENT y WIKIMEDIA_USER_AGENT en el entorno.
 */

type State = "con foto" | "retirada" | "sin foto" | "falta";

async function readArtist(mbid: string) {
  const [row] = await db.select().from(artist).where(eq(artist.mbid, mbid)).limit(1);
  const usable = row?.photoUrl && row.photoAuthor && row.photoLicense && row.photoSourceUrl;
  const state: State = !row ? "falta" : row.photoBlockedAt ? "retirada" : usable ? "con foto" : "sin foto";
  return { id: row?.id ?? null, state };
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const force = process.argv.includes("--force");
  const pending: string[] = [];
  const tally = new Map<string, number>();

  for (const [family, picks] of Object.entries(PORTRAIT_PICKS)) {
    for (const { mbid, name } of picks) {
      const before = await readArtist(mbid);
      let { state } = before;
      let note = "";
      if (!dryRun && (state === "falta" || state === "sin foto")) {
        try {
          let id = before.id;
          if (!id) {
            const detail = await musicbrainz.getArtist(mbid);
            // Fusionado en MusicBrainz: guardarlo con el id nuevo no lo encontraría la lista, que tiene el viejo.
            if (detail.id !== mbid) throw new Error(`MusicBrainz lo fusionó en ${detail.id}: actualizar portrait-picks.ts`);
            id = (await upsertArtistFromMb(detail.id, detail.name, detail.type, detail.disambiguation ?? null)).id;
          }
          const result = await refreshArtistProfile(id, { force });
          note = ` (ficha ${result.facts}, wikimedia ${result.wikimedia})`;
        } catch (error) {
          note = ` (falló: ${error instanceof Error ? error.message : String(error)})`;
        }
        state = (await readArtist(mbid)).state;
      }
      tally.set(state, (tally.get(state) ?? 0) + 1);
      if (state !== "con foto") pending.push(`${family}: ${name} — ${state}${note}`);
      console.log(`${family.padEnd(13)} ${name}: ${before.state}${state === before.state ? "" : ` → ${state}`}${note}`);
    }
  }

  console.log(`\n${dryRun ? "[DRY-RUN] " : ""}${[...tally].map(([state, n]) => `${state}: ${n}`).join(" · ")}`);
  if (pending.length > 0) console.log(`Sin foto utilizable:\n  ${pending.join("\n  ")}`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Error fatal:", error);
    process.exit(1);
  });
