import { ApiError } from "@/lib/api/errors";

/**
 * Defensa contra CSRF en las mutaciones (docs/06-operations/security.md). La cookie de sesión es `SameSite=Lax`, así que
 * otro sitio no puede mutar con la sesión de la víctima; pero sí podría, por ejemplo, iniciar sesión con la cuenta del
 * atacante en su navegador (CSRF de login) o llegar desde un subdominio, que cuenta como el mismo *sitio*. Esta
 * comprobación pide que una mutación venga del mismo *origen*.
 *
 * Como las Server Actions de Next, compara el host del `Origin` con el host al que llegó la petición (`X-Forwarded-Host`
 * detrás de un proxy, `Host` si no) y con el de `NEXT_PUBLIC_APP_URL`. Compara solo el host: detrás de un proxy con TLS la
 * app ve `http` aunque el navegador mande `https`.
 *
 * Sin `Origin` se deja pasar: los navegadores lo mandan en todo POST, PUT, PATCH y DELETE, así que su ausencia es un
 * cliente que no es un navegador (un `curl`, la baja en un clic que manda el servidor de correo), y ese no lleva la cookie
 * de otra persona.
 */

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function hostOf(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    return new URL(value.includes("://") ? value : `http://${value}`).host.toLowerCase();
  } catch {
    return null;
  }
}

/** Hosts válidos para el `Origin` de esta petición. */
export function allowedHosts(headers: Headers, appUrl = process.env.NEXT_PUBLIC_APP_URL): Set<string> {
  const hosts = new Set<string>();
  // `X-Forwarded-Host` puede traer una lista si hay varios proxies: el primero es el que vio el navegador.
  const forwarded = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  for (const candidate of [forwarded, headers.get("host"), appUrl]) {
    const host = hostOf(candidate);
    if (host) hosts.add(host);
  }
  return hosts;
}

/** Lanza `CSRF_ORIGIN_MISMATCH` (403) si una mutación trae un `Origin` ajeno o `null`. */
export function assertSameOrigin(request: Request): void {
  if (SAFE_METHODS.has(request.method.toUpperCase())) return;
  const origin = request.headers.get("origin");
  if (origin === null) return;
  const host = origin === "null" ? null : hostOf(origin);
  if (host && allowedHosts(request.headers).has(host)) return;
  throw new ApiError("CSRF_ORIGIN_MISMATCH", 403, "La solicitud viene de otro origen");
}
