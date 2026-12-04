import { eq } from "drizzle-orm";
import { db } from "@/db";
import { artist } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import { parseCommonsFileUrl } from "@/lib/commons-file-url";
import { PHOTO_SUGGESTION_MIN_SIDE } from "@/lib/catalog-reports";
import { VARIOUS_ARTISTS_MBID } from "@/services/catalog/artist-upsert";
import { wikimedia, WikimediaConfigError } from "@/services/wikimedia/client";
import { decideSuggestedPhoto, type AcceptedPhoto } from "@/services/wikimedia/mappers";

// De dónde puede salir una foto sugerida (openspec: add-artist-photo-suggestions, capability `artist-photo-suggestions`,
// ADR 0069): qué artista la admite y qué archivo de Commons sirve. Lo usan la vista previa, el envío y la publicación.
// Las consultas son de primer plano (una persona espera): si Commons no responde, `503` sin escribir nada (ADR 0065).

export type PhotoTarget = Pick<typeof artist.$inferSelect, "id" | "mbid" | "photoFile" | "photoBlockedAt">;

/** El artista admite sugerencias: viene de MusicBrainz, no es "Various Artists" y su foto no se retiró a pedido. */
export function assertAcceptsPhoto(target: PhotoTarget | undefined): asserts target is PhotoTarget {
  if (!target) throw new ApiError("ARTIST_NOT_FOUND", 404, "El artista no existe");
  if (!target.mbid || target.mbid === VARIOUS_ARTISTS_MBID) {
    throw new ApiError("ARTIST_PHOTO_UNSUPPORTED", 409, "Este artista no admite fotos sugeridas");
  }
  if (target.photoBlockedAt) {
    throw new ApiError("ARTIST_PHOTO_BLOCKED", 409, "La foto de este artista se retiró a pedido");
  }
}

export async function loadPhotoTarget(artistId: string): Promise<PhotoTarget> {
  const [target] = await db
    .select({ id: artist.id, mbid: artist.mbid, photoFile: artist.photoFile, photoBlockedAt: artist.photoBlockedAt })
    .from(artist)
    .where(eq(artist.id, artistId))
    .limit(1);
  assertAcceptsPhoto(target);
  return target;
}

/** El nombre del archivo del enlace pegado. El enlace nunca se visita. */
export function fileNameOfLink(link: string): string {
  const name = parseCommonsFileUrl(link);
  if (!name) throw new ApiError("PHOTO_LINK_INVALID", 400, "El enlace no es de un archivo de Wikimedia Commons");
  return name;
}

/** Los datos del archivo si Commons lo tiene, es libre y sirve como foto; si no, el motivo como error. */
export async function verifyCommonsPhoto(fileName: string): Promise<AcceptedPhoto> {
  let response;
  try {
    response = await wikimedia.getImageInfo(fileName);
  } catch (error) {
    if (error instanceof WikimediaConfigError) throw error;
    console.warn("[wikimedia] no se pudo verificar una foto sugerida", error instanceof Error ? error.message : error);
    throw new ApiError("PHOTO_SOURCE_UNAVAILABLE", 503, "Wikimedia Commons no respondió");
  }
  const decision = decideSuggestedPhoto(fileName, response);
  switch (decision.status) {
    case "accepted":
      return decision.photo;
    case "missing":
      throw new ApiError("PHOTO_FILE_NOT_FOUND", 400, "El archivo no existe en Wikimedia Commons");
    case "rejected":
      throw new ApiError("PHOTO_LICENSE_NOT_FREE", 400, "La licencia del archivo no es libre o no se declara");
    case "unsupported_format":
      throw new ApiError("PHOTO_FORMAT_UNSUPPORTED", 400, "El archivo no es una imagen JPEG, PNG o WebP");
    case "too_small":
      throw new ApiError("PHOTO_TOO_SMALL", 400, `La imagen mide menos de ${PHOTO_SUGGESTION_MIN_SIDE} px por lado`);
  }
}

/**
 * Verifica el enlace pegado para un artista: admite fotos, el enlace es de Commons, el archivo sirve y no es el que ya
 * muestra.
 */
export async function checkPhotoSuggestion(artistId: string, link: string): Promise<AcceptedPhoto> {
  const target = await loadPhotoTarget(artistId);
  const photo = await verifyCommonsPhoto(fileNameOfLink(link));
  if (target.photoFile?.replace(/_/g, " ") === photo.file) {
    throw new ApiError("PHOTO_ALREADY_SET", 409, "El artista ya muestra esa foto");
  }
  return photo;
}
