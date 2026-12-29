import { sql } from "drizzle-orm";
import { db } from "@/db";
import { releaseGroup } from "@/db/schema";
import { ApiError } from "@/lib/api/errors";
import type { ExploreCrossAlbum } from "@/lib/api/schemas/explore";
import { createTtlCache } from "@/lib/ttl-cache";
import { albumSignalOrder } from "./collections/signal";
import { CROSS_ALBUMS_PER_ARTIST, CROSS_GENRES_PER_ALBUM, CROSS_SIZE, isValidDecade, MIN_ALBUMS_PER_CROSS, MOSAIC_FIRST_DECADE } from "./constants";
import { crossKey, parseCross, parseSound, randomCross, type Cross } from "./cross-params";
import { albumArtistNames, listAlbumsByIds } from "./discovery";

// Cruce de género y década de la portada de `/explore` (openspec: redesign-explore-cross-phase1, ADR 0102). Una sola consulta elige los
// discos de todos los cruces y queda en memoria: elegir otro solo lee sus cinco discos por id.

/** Discos de cada cruce por su clave (`rock-1970`, `rock`), en orden. Un cruce sin discos no tiene entrada. */
export type CrossMatrix = ReadonlyMap<string, readonly string[]>;

export const CROSS_TTL_MS = 6 * 60 * 60 * 1000;

/**
 * `scored` ordena cada disco una sola vez con la señal de las colecciones (`albumSignalOrder` se correlaciona con `"release_group"."id"`,
 * por eso va sin alias) y los cruces reutilizan ese puesto. Un disco cuenta en su década y en "Todas" (`decade` nulo).
 */
async function queryCrossMatrix(): Promise<CrossMatrix> {
  const rows = await db.execute<{ sound: string; decade: number | string | null; id: string }>(sql`
    with scored as materialized (
      select "release_group"."id" as id,
        (floor("release_group"."first_release_year" / 10) * 10)::int as decade,
        coalesce(
          (select c.artist_id from credit c where c.release_group_id = "release_group"."id" and c.role = 'primary' order by c.position limit 1),
          "release_group"."id"
        ) as artist_id,
        row_number() over (order by ${sql.join(albumSignalOrder(), sql`, `)}) as place
      from ${releaseGroup}
      where "release_group"."category" = 'studio'
        and "release_group"."cover_thumb_url" is not null
        and "release_group"."cover_blocked_at" is null
        and coalesce("release_group"."first_release_date" <= current_date, "release_group"."first_release_year" <= extract(year from current_date))
    ), member as materialized (
      select distinct m.family_key as sound, e.release_group_id as id
      from scored s
      join release_group_effective_genre e on e.release_group_id = s.id
      join genre g on g.id = e.genre_id and g.kind = 'style'
      join genre_family_member m on m.genre_id = e.genre_id
      join genre_family f on f.key = m.family_key and f.axis = 'sound'
      where e.position <= ${CROSS_GENRES_PER_ALBUM}
    ), cell as (
      select member.sound, scored.decade, scored.id, scored.artist_id, scored.place
      from member join scored on scored.id = member.id where scored.decade >= ${MOSAIC_FIRST_DECADE}
      union all
      select member.sound, null, scored.id, scored.artist_id, scored.place from member join scored on scored.id = member.id
    ), by_artist as (
      select cell.*, row_number() over (partition by sound, decade, artist_id order by place) as turn from cell
    ), ranked as (
      select by_artist.*, row_number() over (partition by sound, decade order by turn, place) as rn from by_artist where turn <= ${CROSS_ALBUMS_PER_ARTIST}
    )
    select sound, decade, id from ranked where rn <= ${CROSS_SIZE} order by sound, decade, rn
  `);
  const matrix = new Map<string, string[]>();
  for (const row of rows) {
    const sound = parseSound(row.sound);
    if (!sound) continue;
    const key = crossKey({ sound, decade: row.decade === null ? null : Number(row.decade) });
    matrix.set(key, [...(matrix.get(key) ?? []), row.id]);
  }
  return matrix;
}

const cache = createTtlCache<CrossMatrix | null>({
  ttlMs: CROSS_TTL_MS,
  load: queryCrossMatrix,
  onError: () => null,
  errorLabel: "No se pudieron leer los cruces de género y década",
});

/** Solo para pruebas: vacía la caché. */
export function resetCrossCache(): void {
  cache.reset();
}

/** Discos por id en su orden, sin los que perdieron la carátula (la retirada la deja en `null`) desde que se calculó la matriz. */
async function crossAlbums(ids: readonly string[] = []): Promise<ExploreCrossAlbum[]> {
  const [albums, names] = await Promise.all([listAlbumsByIds(ids), albumArtistNames([...ids])]);
  return albums.filter((album) => album.coverThumbUrl !== null).map((album) => ({ ...album, artistName: names[album.id] ?? null }));
}

/** Discos de un cruce (`GET /api/explore/cross`). Un cruce válido sin discos devuelve la lista vacía. */
export async function listCrossAlbums(sound: string | null, decade: string | null, now: number = Date.now()): Promise<ExploreCrossAlbum[]> {
  const family = parseSound(sound);
  const year = decade === null ? null : Number(decade);
  if (!family || (year !== null && !isValidDecade(year))) throw new ApiError("VALIDATION_ERROR", 400, "El cruce no es válido");
  const matrix = await cache.get(now);
  if (!matrix) throw new Error("Los cruces de género y década no están disponibles");
  return crossAlbums(matrix.get(crossKey({ sound: family, decade: year })));
}

/**
 * Cruce con el que abre la portada: uno con todos sus discos, el mismo para todo el mundo durante un día UTC. La razón áurea reparte los días
 * por toda la lista, así dos seguidos no muestran el mismo ni un género agota sus décadas antes de pasar al siguiente.
 */
export function crossOfTheDay(full: readonly string[], now: number): Cross | null {
  const day = Math.floor(now / 86_400_000);
  const index = full.length < 3 ? day % Math.max(full.length, 1) : Math.floor(((day * 0.6180339887498949) % 1) * full.length);
  return parseCross(full[index]);
}

export interface ExploreCrossView {
  current: Cross;
  albums: ExploreCrossAlbum[];
  /** Claves de los cruces con década que pueden elegirse. */
  offered: string[];
  /** De ellos, los que tienen todos sus discos: entre estos elige "Sorpréndeme". */
  full: string[];
  /** Destino de "Sorpréndeme" sin JavaScript; `null` si no hay otro cruce completo. */
  surprise: Cross | null;
}

/**
 * Cruce de la portada: el de la dirección si puede elegirse; si no, el del día. `sounds` son las familias de sonido con álbumes, en su orden.
 * `null` si no hay ninguna o si los cruces no se pudieron leer: la portada lo omite.
 */
export async function getExploreCross(requested: Cross | null, sounds: readonly Cross["sound"][], now: number = Date.now()): Promise<ExploreCrossView | null> {
  const matrix = await cache.get(now);
  const first = sounds[0];
  if (!matrix || !first) return null;
  // Por sonido y, dentro de cada uno, en el orden de la consulta: estable mientras no cambien los datos.
  const withDecade = sounds.flatMap((sound) => [...matrix.keys()].filter((key) => key.startsWith(`${sound}-`) && parseCross(key)?.sound === sound));
  const offered = withDecade.filter((key) => matrix.get(key)!.length >= MIN_ALBUMS_PER_CROSS);
  const full = offered.filter((key) => matrix.get(key)!.length >= CROSS_SIZE);
  const allowed = requested !== null && sounds.includes(requested.sound) && (requested.decade === null || offered.includes(crossKey(requested)));
  const current = allowed ? requested : (crossOfTheDay(full, now) ?? parseCross(offered[0]) ?? { sound: first, decade: null });
  const key = crossKey(current);
  return { current, albums: await crossAlbums(matrix.get(key)), offered, full, surprise: full.length > 1 ? randomCross(full, key) : null };
}
