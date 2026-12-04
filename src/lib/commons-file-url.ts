// De un enlace pegado por una persona al nombre de un archivo de Wikimedia Commons (openspec: add-artist-photo-suggestions,
// capability `artist-photo-suggestions`, ADR 0070). Función pura: el servidor NUNCA visita la dirección; con el nombre
// consulta la API de Commons por el cliente único (`wikimedia.getImageInfo`), así no hay superficie de SSRF.
//
// Se aceptan solo:
//   - la página del archivo: https://commons.wikimedia.org/wiki/File:… (también commons.m.wikimedia.org);
//   - el archivo o su miniatura: https://upload.wikimedia.org/wikipedia/commons/… (Commons sirve también miniaturas
//     desde thumb.wikimedia.org: es lo que se copia al pedir la dirección de la imagen).
// Los archivos locales de una Wikipedia (/wikipedia/en/…) suelen ser de uso justo y quedan fuera.

const PAGE_HOSTS = new Set(["commons.wikimedia.org", "commons.m.wikimedia.org"]);
const UPLOAD_HOSTS = new Set(["upload.wikimedia.org", "thumb.wikimedia.org"]);
/** Tope de MediaWiki para el nombre de un archivo. */
const MAX_NAME_BYTES = 240;
// Caracteres que MediaWiki no admite en el nombre de un archivo. `|` además separaría títulos en la consulta a la API.
const FORBIDDEN = /[\u0000-\u001f\u007f#<>[\]{}|:/\\�]/;

function decoded(segment: string): string | null {
  try {
    return decodeURIComponent(segment);
  } catch {
    return null;
  }
}

/** Nombre como lo muestra Commons (espacios, primera letra en mayúscula), o `null` si no puede ser un archivo. */
function fileName(raw: string): string | null {
  const name = raw.replace(/_/g, " ").replace(/ {2,}/g, " ").trim().normalize("NFC");
  if (!name || FORBIDDEN.test(name) || name === "." || name === "..") return null;
  if (new TextEncoder().encode(name).length > MAX_NAME_BYTES) return null;
  const [first = ""] = name;
  const upper = first.toUpperCase();
  // Solo si la mayúscula es una sola letra: "ß" no se convierte en "SS".
  return upper.length === first.length ? upper + name.slice(first.length) : name;
}

function fromFilePage(path: string): string | null {
  if (!path.startsWith("/wiki/")) return null;
  const title = decoded(path.slice("/wiki/".length));
  const match = title === null ? null : /^file:(.*)$/is.exec(title);
  return match ? fileName(match[1]!) : null;
}

/** `/wikipedia/commons/<h>/<hh>/<nombre>` o `/wikipedia/commons/thumb/<h>/<hh>/<nombre>/<miniatura>`. */
function fromUpload(path: string): string | null {
  const segments = path.split("/").slice(1);
  if (segments[0] !== "wikipedia" || segments[1] !== "commons") return null;
  const isThumb = segments[2] === "thumb";
  const rest = segments.slice(isThumb ? 3 : 2);
  if (rest.length !== (isThumb ? 4 : 3)) return null;
  const [first, second, name] = rest as [string, string, string];
  if (!/^[0-9a-f]$/.test(first) || !/^[0-9a-f]{2}$/.test(second) || !second.startsWith(first)) return null;
  if (isThumb && !rest[3]) return null;
  const title = decoded(name);
  return title === null ? null : fileName(title);
}

/** El nombre del archivo de Commons al que apunta el enlace, o `null` si el enlace no es de un archivo de Commons. */
export function parseCommonsFileUrl(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  if (PAGE_HOSTS.has(url.hostname)) return fromFilePage(url.pathname);
  if (UPLOAD_HOSTS.has(url.hostname)) return fromUpload(url.pathname);
  return null;
}
