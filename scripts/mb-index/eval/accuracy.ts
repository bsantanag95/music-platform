// Aciertos del índice con respuesta conocida, para decidir si se publica (openspec: add-mb-search-index-phase3, D3). `run.ts` los informa
// con más detalle; aquí solo cuenta el primer lugar.

import postgres from "postgres";
import { MB_INDEX_CONNECTION } from "@/db/mb-index";
import { normalizeSearchText } from "@/services/catalog/search/normalize";
import type { MBArtistSearchItem, MBReleaseGroupSearchItem } from "@/services/musicbrainz/types";
import { searchIndexArtists, searchIndexReleaseGroups } from "@/services/musicbrainz-index";
import { ALBUMS, ARTISTS, type AlbumExpectation, type ArtistExpectation } from "./queries";

/** Mínimos para publicar. Hoy acierta 50 y 28: el margen es para que un cambio puntual en MusicBrainz no detenga la recarga. */
export const PUBLISH_FLOOR = { artists: 47, albums: 26 } as const;

export interface Accuracy {
  artists: number;
  artistCases: number;
  albums: number;
  albumCases: number;
}

const same = (a: string, b: string) => normalizeSearchText(a) === normalizeSearchText(b);
export const isExpectedArtist = (item: MBArtistSearchItem, want: ArtistExpectation) =>
  same(item.name, want.name) && (!want.country || item.country === want.country);
export const isExpectedAlbum = (item: MBReleaseGroupSearchItem, want: AlbumExpectation) =>
  same(item.title, want.title) && item["primary-type"] === "Album" && (item["artist-credit"] ?? []).some((credit) => same(credit.artist.name, want.artist));

export async function measureAccuracy(url: string): Promise<Accuracy> {
  // Sin el límite de 1 s de la app: aquí se mide el orden, y la máquina que arma el índice puede ser lenta.
  const sql = postgres(url, { max: 4, onnotice: () => {}, connection: { ...MB_INDEX_CONNECTION, statement_timeout: 60_000 } });
  try {
    const artists = await Promise.all(ARTISTS.map(async (want) => {
      const [top] = (await searchIndexArtists(sql, want.query)).artists;
      return top !== undefined && isExpectedArtist(top, want);
    }));
    const albums = await Promise.all(ALBUMS.map(async (want) => {
      const [top] = (await searchIndexReleaseGroups(sql, want.query))["release-groups"];
      return top !== undefined && isExpectedAlbum(top, want);
    }));
    return { artists: artists.filter(Boolean).length, artistCases: artists.length, albums: albums.filter(Boolean).length, albumCases: albums.length };
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export function assertAccurate({ artists, albums }: Pick<Accuracy, "artists" | "albums">): void {
  if (artists >= PUBLISH_FLOOR.artists && albums >= PUBLISH_FLOOR.albums) return;
  throw new Error(`Aciertos por debajo del mínimo (${PUBLISH_FLOOR.artists} artistas y ${PUBLISH_FLOOR.albums} discos): no se publica.`);
}
