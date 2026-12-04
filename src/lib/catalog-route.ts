import { permanentRedirect } from "next/navigation";

// Canonicalización de las direcciones del catálogo (openspec: add-catalog-slugs,
// design D5). Cada página pública carga la entidad por el id del segmento y, si
// el segmento recibido no es el canónico (slug desactualizado, id pelado o el
// UUID hexadecimal del formato anterior), responde un 308 a la dirección
// canónica conservando locale, subruta de pestaña y query.

export type CatalogRouteKind = "artist" | "album" | "song" | "review" | "list" | "collection" | "concert" | "tour";

const BASE_PATH: Record<Exclude<CatalogRouteKind, "list">, string> = {
  artist: "artist",
  album: "album",
  song: "song",
  review: "review",
  collection: "explore/collections",
  concert: "concert",
  tour: "tour",
};

function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment).normalize("NFC");
  } catch {
    return segment.normalize("NFC");
  }
}

function buildQuery(searchParams?: Record<string, string | string[] | undefined>): string {
  if (!searchParams) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(searchParams)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) for (const item of value) params.append(key, item);
    else params.append(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/**
 * ¿El segmento recibido ya es el canónico? Lo usan los layouts compartidos, que no conocen la subruta ni el query y por eso
 * no redirigen: si no lo es, no cargan nada y dejan que la página hija responda el 308. Sin esto, una dirección vieja o
 * sin slug renderizaba la portada entera (40-odd consultas) solo para tirarla con la redirección.
 */
export function isCanonicalSegment(segment: string, canonical: string): boolean {
  return decodeSegment(segment) === canonical.normalize("NFC");
}

interface ResolveCatalogRouteOptions {
  locale: string;
  kind: CatalogRouteKind;
  /** Segmento tal como llegó por la URL (puede venir percent-encoded). */
  segment: string;
  /** Segmento canónico esperado, ya en NFC. */
  canonical: string;
  /** Subruta de la pestaña (`""`, `"/credits"`, `"/reviews"`, …). */
  subpath?: string;
  searchParams?: Record<string, string | string[] | undefined>;
  /** Solo para listas: el usuario dueño. */
  owner?: string;
}

export function resolveCatalogRoute({
  locale,
  kind,
  segment,
  canonical,
  subpath = "",
  searchParams,
  owner,
}: ResolveCatalogRouteOptions): void {
  if (isCanonicalSegment(segment, canonical)) return;
  const base = kind === "list" ? `users/${encodeURIComponent(owner ?? "")}/lists` : BASE_PATH[kind];
  const target = `/${locale}/${base}/${encodeURIComponent(canonical)}${subpath}${buildQuery(searchParams)}`;
  // El `Location` debe ser ASCII: un slug Unicode sin percent-encoding hace fallar la respuesta (500).
  permanentRedirect(target);
}
