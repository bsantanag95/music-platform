import { NextResponse } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { STORAGE_LIMITS } from "@/lib/config/storage";
import { readBodyBytes } from "@/lib/http/request-body";
import { isValidUuid } from "@/lib/validation";
import { withErrorHandling } from "@/lib/with-error-handling";
import { requireUser } from "@/services/auth/authorization";
import { consumeAuthAttempt } from "@/services/auth/rate-limit";
import { removeTierCustomItemImage, setTierCustomItemImage } from "@/services/laminas/tier-custom-items";
import { imageService, StorageConfigError, StorageError } from "@/services/storage";

type Params = { params: Promise<{ id: string; customId: string }> };

// Imagen de un elemento propio (openspec: add-tier-list-kinds, D3): la misma tubería del avatar (formato por magic bytes, tope de 10 MB y de
// dimensiones, sin metadatos), recortada a una miniatura cuadrada de 256 px. Una tier list llega a 50 elementos: el tope deja armarla en una
// sesión sin abrir la puerta a llenar el storage.
const TIER_ITEM_UPLOAD_WINDOW_MS = 10 * 60 * 1000;
const TIER_ITEM_UPLOAD_MAX = 60;
const MULTIPART_OVERHEAD_BYTES = 64 * 1024;

function mapStorageError(err: unknown): never {
  if (err instanceof StorageConfigError) throw new ApiError("INTERNAL_ERROR", 500, "Error interno del servidor");
  if (err instanceof StorageError) {
    switch (err.code) {
      case "UNSUPPORTED_FORMAT":
        throw new ApiError("IMAGE_UNSUPPORTED_FORMAT", 400, err.message);
      case "FILE_TOO_LARGE":
        throw new ApiError("IMAGE_TOO_LARGE", 413, err.message);
      case "DIMENSIONS_EXCEEDED":
        throw new ApiError("IMAGE_DIMENSIONS_EXCEEDED", 400, err.message);
      case "DIMENSIONS_INSUFFICIENT":
        throw new ApiError("IMAGE_DIMENSIONS_INSUFFICIENT", 400, err.message);
      default:
        throw new ApiError("INTERNAL_ERROR", 500, "Error interno del servidor");
    }
  }
  throw err;
}

async function readIds(params: Params["params"]): Promise<{ id: string; customId: string }> {
  const { id, customId } = await params;
  if (!isValidUuid(id) || !isValidUuid(customId)) throw new ApiError("LAMINA_NOT_FOUND", 404, "La Lámina no existe");
  return { id, customId };
}

export const PUT = withErrorHandling(async (request: Request, { params }: Params) => {
  const { id, customId } = await readIds(params);
  const user = await requireUser();
  if (!(await consumeAuthAttempt([`tier-item-image:user:${user.id}`], { max: TIER_ITEM_UPLOAD_MAX, windowMs: TIER_ITEM_UPLOAD_WINDOW_MS }))) {
    throw new ApiError("RATE_LIMITED", 429, "Demasiadas imágenes subidas. Espera unos minutos");
  }

  let body: Uint8Array<ArrayBuffer>;
  try {
    body = await readBodyBytes(request, STORAGE_LIMITS.maxByteSize + MULTIPART_OVERHEAD_BYTES);
  } catch (err) {
    if (err instanceof ApiError && err.code === "PAYLOAD_TOO_LARGE") throw new ApiError("IMAGE_TOO_LARGE", 413, "El archivo excede el tamaño máximo de 10 MB");
    throw err;
  }
  const formData = await new Response(body, { headers: { "content-type": request.headers.get("content-type") ?? "" } }).formData().catch(() => null);
  const file = formData?.get("file");
  if (!file || !(file instanceof File)) throw new ApiError("VALIDATION_ERROR", 400, "El campo «file» es obligatorio");
  if (file.size > STORAGE_LIMITS.maxByteSize) throw new ApiError("IMAGE_TOO_LARGE", 413, "El archivo excede el tamaño máximo de 10 MB");

  let imageId: string;
  try {
    imageId = (await imageService.upload({ buffer: Buffer.from(await file.arrayBuffer()), kind: "tier-item" })).id;
  } catch (err) {
    mapStorageError(err);
  }
  return NextResponse.json({ tierList: await setTierCustomItemImage(id, user.id, customId, imageId!) });
});

export const DELETE = withErrorHandling(async (_request: Request, { params }: Params) => {
  const { id, customId } = await readIds(params);
  const user = await requireUser();
  return NextResponse.json({ tierList: await removeTierCustomItemImage(id, user.id, customId) });
});
