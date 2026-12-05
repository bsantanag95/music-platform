import { eq } from "drizzle-orm";
import { db } from "@/db";
import { artist, artistGenreSeed, artistLocalizedText, type ArtistLocalizedTextRow, type ArtistRow } from "@/db/schema";
import { replaceArtistGenreSeeds } from "../genres/seeds";
import { wikimedia, type WikiLanguage } from "../wikimedia/client";
import {
  composePlaceLabel,
  countryIdOf,
  decidePhoto,
  genreIdsOf,
  labelOf,
  photoFileOf,
  placeIdOf,
  summaryOf,
  type AcceptedPhoto,
  type WikipediaSummary,
} from "../wikimedia/mappers";
import type { WDEntity } from "../wikimedia/types";
import { isStale } from "./artist-profile";
import { singleFlight, withEntityLock } from "@/db/entity-sync";

// Enriquecimiento del perfil de artista desde Wikidata, Wikipedia y Commons (openspec:
// enrich-artist-profile, capability `artist-wikimedia-enrichment`, ADR 0021). Se llega a
// Wikidata solo desde `artist.wikidata_id`, que sale de la relación `wikidata` de
// MusicBrainz. Cada paso (textos, lugar, foto, géneros) decide por separado: un fallo en uno
// conserva lo guardado antes para ese dato y no descarta los demás. Los géneros (P136) son las
// semillas del artista (openspec: add-genre-taxonomy, ADR 0023) y salen de la misma entidad.
//
// Una foto elegida por quien cura (`photo_origin = 'curated'`, openspec: add-artist-photo-suggestions, ADR 0070) manda
// sobre la imagen de Wikidata: la actualización solo reverifica su archivo, también sin entidad de Wikidata, y si deja
// de ser libre o de existir la quita y el artista vuelve a regirse por la imagen de Wikidata.

const LANGUAGES: WikiLanguage[] = ["es", "en"];

type TextPatch = Partial<Pick<ArtistLocalizedTextRow, "description" | "summary" | "summaryTitle" | "summaryUrl" | "placeLabel">>;

/** Cambios de la foto: `undefined` = conservar la guardada; `null` = quitarla. */
type PhotoChange = AcceptedPhoto | null | undefined;

export interface WikimediaEnrichment {
  texts: Record<WikiLanguage, TextPatch>;
  photo: PhotoChange;
  /** La foto elegida dejó de servir: el origen vuelve a `wikidata`. */
  dropsCurated: boolean;
  /**
   * QIDs de los géneros (P136) de la entidad, en su orden (openspec: add-genre-taxonomy);
   * `undefined` = conservar las semillas guardadas (la entidad no se pudo leer).
   */
  genres: string[] | undefined;
  /** Pasos que fallaron (sus datos se conservan). */
  failures: string[];
}

export type WikimediaSyncResult =
  | { status: "skipped" }
  | { status: "no-wikidata" }
  | ({ status: "enriched" } & WikimediaEnrichment);

async function tryStep<T>(name: string, failures: string[], step: () => Promise<T>): Promise<T | undefined> {
  try {
    return await step();
  } catch (error) {
    failures.push(name);
    console.warn(`[wikimedia] paso "${name}" falló`, error instanceof Error ? error.message : error);
    return undefined;
  }
}

async function fetchSummaries(entity: WDEntity, failures: string[]): Promise<Record<WikiLanguage, WikipediaSummary | null | undefined>> {
  const result = {} as Record<WikiLanguage, WikipediaSummary | null | undefined>;
  for (const lang of LANGUAGES) {
    const title = entity.sitelinks?.[`${lang}wiki`]?.title;
    // Sin artículo en ese idioma: no hay resumen (la lectura usa el del otro idioma).
    result[lang] = title
      ? await tryStep(`resumen ${lang}`, failures, async () => summaryOf(await wikimedia.getIntroExtract(lang, title)))
      : null;
  }
  return result;
}

async function fetchPlaceLabels(entity: WDEntity, artistType: string, failures: string[]) {
  const placeId = placeIdOf(entity, artistType);
  if (!placeId) return { es: null, en: null };
  return tryStep("lugar", failures, async () => {
    const place = (await wikimedia.getEntities([placeId], ["labels", "claims"])).entities?.[placeId];
    const countryId = countryIdOf(place);
    const country = countryId ? (await wikimedia.getEntities([countryId], ["labels"])).entities?.[countryId] : undefined;
    return {
      es: composePlaceLabel(labelOf(place, "es") ?? labelOf(place, "en"), labelOf(country, "es") ?? labelOf(country, "en")),
      en: composePlaceLabel(labelOf(place, "en") ?? labelOf(place, "es"), labelOf(country, "en") ?? labelOf(country, "es")),
    };
  });
}

/** El archivo de Commons como foto: `undefined` si Commons no respondió; `null` si no existe o no es libre. */
function checkFile(step: string, file: string, failures: string[]): Promise<PhotoChange> {
  return tryStep(step, failures, async () => {
    const decision = decidePhoto(file, await wikimedia.getImageInfo(file));
    return decision.status === "accepted" ? decision.photo : null;
  });
}

type CurrentPhoto = Pick<ArtistRow, "photoBlockedAt" | "photoOrigin" | "photoFile">;
type PhotoResult = Pick<WikimediaEnrichment, "photo" | "dropsCurated">;

/** `automaticFile`: la imagen de Wikidata; `null` si no hay y `undefined` si no se pudo leer la entidad. */
async function fetchPhoto(automaticFile: string | null | undefined, current: CurrentPhoto, failures: string[]): Promise<PhotoResult> {
  // Retiro a pedido: mientras esté marcado, no se asigna ninguna foto.
  if (current.photoBlockedAt !== null) return { photo: null, dropsCurated: false };
  // Sin la entidad no se sabe cuál es la imagen: se conserva lo guardado.
  const automatic = async (): Promise<PhotoChange> =>
    typeof automaticFile === "string" ? checkFile("foto", automaticFile, failures) : automaticFile;
  if (current.photoOrigin !== "curated" || !current.photoFile) return { photo: await automatic(), dropsCurated: false };

  const chosen = await checkFile("foto elegida", current.photoFile, failures);
  if (chosen !== null) return { photo: chosen, dropsCurated: false };
  // La elegida ya no sirve: se quita aunque no se pueda leer la automática.
  return { photo: (await automatic()) ?? null, dropsCurated: true };
}

/** Reúne lo que Wikimedia tiene para el artista, sin escribir. */
export async function fetchWikimediaEnrichment(
  current: Pick<ArtistRow, "wikidataId" | "type"> & CurrentPhoto,
): Promise<WikimediaEnrichment | null> {
  const noTexts = { es: {}, en: {} };
  if (!current.wikidataId) {
    if (current.photoOrigin !== "curated") return null;
    // Sin entidad de Wikidata no hay textos ni semillas, pero la foto elegida se reverifica igual.
    const failures: string[] = [];
    const photo = await fetchPhoto(null, current, failures);
    return { texts: noTexts, ...photo, genres: [], failures };
  }
  const qid = current.wikidataId;
  // Sin la entidad no hay nada que decidir: el error se propaga y se conserva todo.
  const entity = (await wikimedia.getEntities([qid], ["claims", "descriptions", "sitelinks"])).entities?.[qid];
  if (!entity || entity.missing !== undefined) {
    const failures = ["entidad"];
    const photo = current.photoOrigin === "curated" ? await fetchPhoto(undefined, current, failures) : { photo: undefined, dropsCurated: false };
    return { texts: noTexts, ...photo, genres: undefined, failures };
  }

  const failures: string[] = [];
  const summaries = await fetchSummaries(entity, failures);
  const places = await fetchPlaceLabels(entity, current.type, failures);
  const photo = await fetchPhoto(photoFileOf(entity), current, failures);

  const texts = {} as Record<WikiLanguage, TextPatch>;
  for (const lang of LANGUAGES) {
    const patch: TextPatch = { description: entity.descriptions?.[lang]?.value ?? null };
    const summary = summaries[lang];
    if (summary !== undefined) {
      patch.summary = summary?.summary ?? null;
      patch.summaryTitle = summary?.title ?? null;
      patch.summaryUrl = summary?.url ?? null;
    }
    if (places !== undefined) patch.placeLabel = places[lang];
    texts[lang] = patch;
  }
  // Los géneros salen de la misma entidad: ninguna request extra.
  return { texts, ...photo, genres: genreIdsOf(entity), failures };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Columnas de la foto y su crédito; `null` las vacía. */
export function photoColumns(photo: AcceptedPhoto | null) {
  return {
    photoUrl: photo?.url ?? null,
    photoFile: photo?.file ?? null,
    photoAuthor: photo?.author ?? null,
    photoLicense: photo?.license ?? null,
    photoLicenseUrl: photo?.licenseUrl ?? null,
    photoSourceUrl: photo?.sourceUrl ?? null,
  };
}

/** Candado de escritura del perfil de un artista: lo comparten la actualización y la curación de su foto. */
export const artistPhotoLockKey = (artistId: string) => `artist-wikimedia:${artistId}`;

async function saveEnrichment(tx: Tx, artistId: string, enrichment: WikimediaEnrichment, now: Date) {
  const { photo, dropsCurated } = enrichment;
  await tx
    .update(artist)
    .set({
      ...(photo === undefined ? {} : photoColumns(photo)),
      ...(dropsCurated ? { photoOrigin: "wikidata" as const } : {}),
      wikimediaSyncedAt: now,
    })
    .where(eq(artist.id, artistId));

  for (const lang of LANGUAGES) {
    const patch = enrichment.texts[lang];
    if (Object.keys(patch).length === 0) continue;
    await tx
      .insert(artistLocalizedText)
      .values({ artistId, locale: lang, ...patch })
      .onConflictDoUpdate({ target: [artistLocalizedText.artistId, artistLocalizedText.locale], set: patch });
  }

  // Géneros en un savepoint: si fallan, conservan las semillas anteriores y no descartan la
  // foto ni los textos ya escritos en esta transacción.
  const { genres } = enrichment;
  if (genres !== undefined) {
    await tryStep("géneros", enrichment.failures, () =>
      tx.transaction((savepoint) => replaceArtistGenreSeeds(savepoint, artistId, genres)),
    );
  }
}

/**
 * Enriquece un artista desde Wikimedia bajo un candado por artista. Se omite si está al día
 * (30 días) salvo `force`. Un artista sin `wikidata_id` queda marcado como sincronizado sin
 * datos de Wikimedia. Si falla la entidad de Wikidata, el error se propaga y no se escribe
 * nada: el artista queda pendiente para la próxima visita.
 */
export async function enrichArtistFromWikimedia(
  artistId: string,
  {
    dryRun = false,
    force = false,
    wikidataId,
  }: {
    dryRun?: boolean;
    force?: boolean;
    /** Solo simulación: el id que la ficha obtuvo sin guardarlo todavía. */
    wikidataId?: string | null;
  } = {},
): Promise<WikimediaSyncResult> {
  const key = `artist-wikimedia:${artistId}:${dryRun}:${force}:${wikidataId === undefined ? "-" : String(wikidataId)}`;
  return singleFlight(key, () => runWikimediaEnrichment(artistId, dryRun, force, wikidataId));
}

/**
 * Las requests a Wikimedia salen fuera de toda transacción y la escritura va en una transacción corta con el
 * candado por artista (ADR 0063). Bajo el candado se relee el artista: si otro proceso lo enriqueció, si cambió su
 * entidad de Wikidata, si se bloqueó o desbloqueó su foto o si quien cura eligió otra (o volvió a la automática)
 * mientras tanto, lo pedido ya no vale y no se escribe.
 */
async function runWikimediaEnrichment(
  artistId: string,
  dryRun: boolean,
  force: boolean,
  wikidataId: string | null | undefined,
): Promise<WikimediaSyncResult> {
  const [before] = await db.select().from(artist).where(eq(artist.id, artistId)).limit(1);
  if (!before?.mbid) return { status: "skipped" };
  if (!force && !isStale(before.wikimediaSyncedAt, Date.now(), before.id)) return { status: "skipped" };

  const source = dryRun && wikidataId !== undefined ? { ...before, wikidataId } : before;
  const enrichment = await fetchWikimediaEnrichment(source);
  if (dryRun) return enrichment ? { status: "enriched", ...enrichment } : { status: "no-wikidata" };

  return withEntityLock(artistPhotoLockKey(artistId), async (tx): Promise<WikimediaSyncResult> => {
    const [current] = await tx.select().from(artist).where(eq(artist.id, artistId)).limit(1);
    if (!current?.mbid || current.wikidataId !== before.wikidataId) return { status: "skipped" };
    if ((current.photoBlockedAt === null) !== (before.photoBlockedAt === null)) return { status: "skipped" };
    if (current.photoOrigin !== before.photoOrigin) return { status: "skipped" };
    if (current.photoOrigin === "curated" && current.photoFile !== before.photoFile) return { status: "skipped" };
    if (!force && !isStale(current.wikimediaSyncedAt, Date.now(), current.id)) return { status: "skipped" };

    const now = new Date();
    if (!enrichment) {
      await tx.update(artist).set({ wikimediaSyncedAt: now }).where(eq(artist.id, artistId));
      // Sin entidad de Wikidata (p. ej. MusicBrainz quitó la relación) no hay semillas.
      await tx.delete(artistGenreSeed).where(eq(artistGenreSeed.artistId, artistId));
      return { status: "no-wikidata" };
    }
    await saveEnrichment(tx, artistId, enrichment, now);
    return { status: "enriched", ...enrichment };
  });
}

/** Quita la foto de un artista, también una elegida, y la bloquea (retiro a pedido); o quita el bloqueo. */
export async function setArtistPhotoBlocked(artistId: string, blocked: boolean): Promise<ArtistRow | null> {
  const rows = await db
    .update(artist)
    .set(
      blocked
        ? { photoBlockedAt: new Date(), photoOrigin: "wikidata", ...photoColumns(null) }
        : // Al desbloquear se fuerza un nuevo enriquecimiento en la próxima visita.
          { photoBlockedAt: null, wikimediaSyncedAt: null },
    )
    .where(eq(artist.id, artistId))
    .returning();
  return rows[0] ?? null;
}
