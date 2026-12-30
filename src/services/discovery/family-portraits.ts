import { sql } from "drizzle-orm";
import { db } from "@/db";
import { createTtlCache } from "@/lib/ttl-cache";
import { GENRE_FAMILIES, type FamilyKey } from "@/services/genres/families";
import { SCENE_GENRES_PER_ARTIST } from "./constants";
import { PORTRAIT_PICKS, type PortraitPick } from "./portrait-picks";

// Fotos de artistas que representan a cada familia de géneros en `/explore` (openspec: redesign-explore-genre-portraits): una por sonido y
// hasta tres por escena. Primero los elegidos a mano (`portrait-picks.ts`); si no están o no tienen foto, un orden automático. Los números
// (seguidores, discos) solo ordenan y no salen de aquí.

export const PORTRAITS_PER_SCENE = 3;

const SOUNDS = GENRE_FAMILIES.filter((f) => f.axis === "sound").map((f) => f.key);
const SCENES = GENRE_FAMILIES.filter((f) => f.axis === "scene").map((f) => f.key);

/** Candidatos automáticos por familia: en el peor caso los primeros ya representan a todos los demás sonidos. */
const CANDIDATES_PER_FAMILY = SOUNDS.length;

// Una foto retirada puede seguir en memoria hasta vencer: media hora fresca y media más mientras se recalcula, una hora como máximo.
export const FAMILY_PORTRAITS_TTL_MS = 30 * 60 * 1000;

export interface ArtistPortrait {
  id: string;
  name: string;
  photoUrl: string;
  /** `object-position` de la foto; `null` = el de siempre. */
  focus: string | null;
  imageCredit: { author: string; license: string; sourceUrl: string; licenseUrl: string | null };
}

export interface FamilyPortraits {
  sounds: Map<string, ArtistPortrait>;
  scenes: Map<string, ArtistPortrait[]>;
  /** Hasta tres por familia para la cabecera de su vista: en un sonido, primero el del cruce (openspec: redesign-explore-cross-phase3). */
  faces: Map<string, ArtistPortrait[]>;
}

export interface PortraitCandidate extends ArtistPortrait {
  familyKey: string;
}

export const emptyPortraits = (): FamilyPortraits => ({ sounds: new Map(), scenes: new Map(), faces: new Map() });

const portraitOf = ({ id, name, photoUrl, imageCredit }: ArtistPortrait, focus: string | null = null): ArtistPortrait => ({ id, name, photoUrl, focus, imageCredit });

/**
 * Reparte los retratos. Los elegidos de todos los sonidos van antes que cualquier respaldo automático, para que este no se quede con el
 * elegido de otra familia; un artista representa a un solo sonido. Las escenas se resuelven aparte y sí pueden repetirlo.
 */
export function assignPortraits(
  picked: ReadonlyMap<string, ArtistPortrait>,
  candidates: readonly PortraitCandidate[],
  picks: Partial<Record<string, readonly PortraitPick[]>> = PORTRAIT_PICKS,
): FamilyPortraits {
  const chosenOf = (key: string) =>
    (picks[key] ?? []).flatMap((pick) => {
      const row = picked.get(pick.mbid);
      return row ? [portraitOf(row, pick.focus)] : [];
    });
  const automaticOf = (key: string) => candidates.filter((c) => c.familyKey === key).map((c) => portraitOf(c));

  const { sounds, scenes, faces } = emptyPortraits();
  const used = new Set<string>();
  for (const optionsOf of [chosenOf, automaticOf]) {
    for (const key of SOUNDS) {
      if (sounds.has(key)) continue;
      const portrait = optionsOf(key).find((option) => !used.has(option.id));
      if (!portrait) continue;
      used.add(portrait.id);
      sounds.set(key, portrait);
    }
  }
  for (const key of [...SOUNDS, ...SCENES]) {
    const unique = new Map<string, ArtistPortrait>();
    for (const option of [sounds.get(key) ?? [], chosenOf(key), automaticOf(key)].flat()) if (!unique.has(option.id)) unique.set(option.id, option);
    if (unique.size > 0) faces.set(key, [...unique.values()].slice(0, PORTRAITS_PER_SCENE));
  }
  for (const key of SCENES) {
    const found = faces.get(key);
    if (found) scenes.set(key, found);
  }
  return { sounds, scenes, faces };
}

// Foto utilizable: sin retirar y con todo lo que exige su licencia para mostrarla (ADR 0021). El alias de `artist` es siempre `a`.
export const usablePhoto = sql`a.photo_url IS NOT NULL AND a.photo_blocked_at IS NULL AND a.photo_author IS NOT NULL AND a.photo_license IS NOT NULL AND a.photo_source_url IS NOT NULL`;
export const portraitColumns = sql`a.id, a.name, a.photo_url AS "photoUrl", NULL AS focus,
  json_build_object('author', a.photo_author, 'license', a.photo_license, 'sourceUrl', a.photo_source_url, 'licenseUrl', a.photo_license_url) AS "imageCredit"`;

async function queryPicked(picks: readonly PortraitPick[]): Promise<Map<string, ArtistPortrait>> {
  const mbids = picks.map((pick) => sql`${pick.mbid}::uuid`);
  const rows = await db.execute<ArtistPortrait & { mbid: string } & Record<string, unknown>>(sql`
    SELECT a.mbid, ${portraitColumns} FROM artist a WHERE a.mbid IN (${sql.join(mbids, sql`, `)}) AND ${usablePhoto}
  `);
  return new Map(rows.map((row) => [row.mbid, row]));
}

/** Los elegidos a mano para una familia que están en la base con foto utilizable, en su orden. */
export async function listPickedPortraits(familyKey: FamilyKey): Promise<ArtistPortrait[]> {
  const picks = PORTRAIT_PICKS[familyKey] ?? [];
  if (picks.length === 0) return [];
  const rows = await queryPicked(picks);
  return picks.flatMap((pick) => {
    const row = rows.get(pick.mbid);
    return row ? [portraitOf(row, pick.focus)] : [];
  });
}

/**
 * Respaldo automático, una consulta para todas las familias: los artistas con foto que las tienen entre sus primeros géneros, antes quien la
 * tiene en el primero (con muchos discos, uno de otra música encabezaría la lista), como en `scene-highlights.ts`.
 */
async function queryCandidates(): Promise<PortraitCandidate[]> {
  const rows = await db.execute<PortraitCandidate & Record<string, unknown>>(sql`
    WITH members AS MATERIALIZED (
      SELECT m.family_key, top.artist_id, bool_or(top.rn = 1) AS is_first
      FROM (
        SELECT s.artist_id, s.genre_id, row_number() OVER (PARTITION BY s.artist_id ORDER BY s.position) AS rn
        FROM artist_genre_seed s
        JOIN genre g ON g.id = s.genre_id AND g.kind = 'style'
      ) top
      JOIN artist a ON a.id = top.artist_id AND a.type NOT IN ('unknown', 'various') AND ${usablePhoto}
      JOIN genre_family_member m ON m.genre_id = top.genre_id
      JOIN genre_family f ON f.key = m.family_key AND f.axis IN ('sound', 'scene')
      WHERE top.rn <= ${SCENE_GENRES_PER_ARTIST}
      GROUP BY m.family_key, top.artist_id
    ), weight AS MATERIALIZED (
      SELECT x.artist_id,
             (SELECT count(*) FROM artist_follow f WHERE f.artist_id = x.artist_id) AS follows,
             (
               SELECT count(DISTINCT rg.id)
               FROM credit c
               JOIN release_group rg ON rg.id = c.release_group_id
               WHERE c.artist_id = x.artist_id AND c.role = 'primary' AND rg.category = 'studio' AND rg.discography_unlisted_at IS NULL
             ) AS own
      FROM (SELECT DISTINCT artist_id FROM members) x
    ), ranked AS (
      SELECT x.family_key, x.artist_id,
             row_number() OVER (PARTITION BY x.family_key ORDER BY x.is_first DESC, w.follows DESC, w.own DESC, a.name ASC, a.id ASC) AS rn
      FROM members x
      JOIN weight w ON w.artist_id = x.artist_id
      JOIN artist a ON a.id = x.artist_id
    )
    SELECT r.family_key AS "familyKey", ${portraitColumns}
    FROM ranked r
    JOIN artist a ON a.id = r.artist_id
    WHERE r.rn <= ${CANDIDATES_PER_FAMILY}
    ORDER BY r.family_key, r.rn
  `);
  return [...rows];
}

const cache = createTtlCache<FamilyPortraits>({
  ttlMs: FAMILY_PORTRAITS_TTL_MS,
  load: async () => {
    const [picked, candidates] = await Promise.all([queryPicked(Object.values(PORTRAIT_PICKS).flat()), queryCandidates()]);
    return assignPortraits(picked, candidates);
  },
  onError: emptyPortraits,
  errorLabel: "No se pudieron leer los retratos de las familias de géneros",
});

/** Retratos por familia, con caché en memoria. Un error no se guarda: devuelve mapas vacíos y la portada pinta tarjetas planas. */
export function listFamilyPortraits(now: number = Date.now()): Promise<FamilyPortraits> {
  return cache.get(now);
}

/** Solo para pruebas: vacía la caché. */
export function resetFamilyPortraitsCache(): void {
  cache.reset();
}

/** Artistas que nombra una escena: los de sus fotos, en su orden, y después los destacados sin foto, hasta tres (D4). */
export function sceneArtistNames(portraits: readonly ArtistPortrait[], highlighted: readonly string[]): string[] {
  return [...new Set([...portraits.map((portrait) => portrait.name), ...highlighted])].slice(0, PORTRAITS_PER_SCENE);
}
