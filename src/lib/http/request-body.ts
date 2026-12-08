import { ApiError } from "@/lib/api/errors";

/**
 * Tope del cuerpo JSON de un route handler (docs/06-operations/security.md). A diferencia de las Server Actions, los route
 * handlers de Next no limitan el cuerpo: `request.json()` lo lee entero en memoria, también en endpoints sin sesión como
 * el login. 128 KB sobra para el texto más largo que se acepta (una reseña de 10 000 caracteres) y para las listas de ids.
 */
export const JSON_BODY_MAX_BYTES = 128 * 1024;

function payloadTooLarge(maxBytes: number): ApiError {
  return new ApiError("PAYLOAD_TOO_LARGE", 413, `El cuerpo de la solicitud supera el máximo de ${Math.floor(maxBytes / 1024)} KB`);
}

/**
 * Lee el cuerpo como bytes cortando en cuanto supera `maxBytes`, sin fiarse de `Content-Length` (una subida *chunked*
 * no lo manda). Lanza `PAYLOAD_TOO_LARGE` (413).
 */
export async function readBodyBytes(request: Request, maxBytes: number): Promise<Uint8Array<ArrayBuffer>> {
  const declared = Number(request.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) throw payloadTooLarge(maxBytes);
  if (!request.body) return new Uint8Array(new ArrayBuffer(0));

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw payloadTooLarge(maxBytes);
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

/**
 * Un cuerpo JSON tiene que declararse como tal (`application/json` o `*+json`). Un formulario de otro sitio solo puede
 * mandar `text/plain`, `multipart/form-data` o `application/x-www-form-urlencoded` sin pedir permiso (CORS), así que
 * exigir JSON corta el CSRF de login aunque el navegador no mande `Origin`. Lanza `UNSUPPORTED_MEDIA_TYPE` (415).
 */
export function assertJsonContentType(request: Request): void {
  const type = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() ?? "";
  if (type === "application/json" || /^application\/[a-z0-9.-]+\+json$/.test(type)) return;
  throw new ApiError("UNSUPPORTED_MEDIA_TYPE", 415, "El cuerpo tiene que ser JSON (Content-Type: application/json)");
}

/** Texto del cuerpo con el tope de `readBodyBytes`. */
export async function readBodyText(request: Request, maxBytes = JSON_BODY_MAX_BYTES): Promise<string> {
  return new TextDecoder().decode(await readBodyBytes(request, maxBytes));
}

/**
 * Reemplazo de `request.json().catch(() => null)` con tope de tamaño: `null` si el cuerpo está vacío o no es JSON (el
 * llamador lo rechaza al validar), `PAYLOAD_TOO_LARGE` si es demasiado grande y `UNSUPPORTED_MEDIA_TYPE` si no se
 * declara JSON. Una regla de ESLint impide `request.json()`
 * en los route handlers.
 */
export async function readJsonBody(request: Request, maxBytes = JSON_BODY_MAX_BYTES): Promise<unknown> {
  const text = await readBodyText(request, maxBytes);
  if (!text) return null;
  assertJsonContentType(request);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}
