// «Escuchar» en los torneos (openspec: add-tournament-listen-links, ADR 0091). Módulo puro: lo usan el esquema de la base, la API y la
// interfaz. De un enlace pegado solo se guarda qué contenido es (servicio, tipo e identificador); la dirección que se abre se arma
// siempre aquí, así que nunca sale de YouTube o Spotify. Las formas coinciden con los CHECK de la migración 0121.

import type { DuelEntityType } from "@/lib/duels";

export const LISTEN_PROVIDERS = ["youtube", "spotify"] as const;
export type ListenProvider = (typeof LISTEN_PROVIDERS)[number];

export const LISTEN_MEDIA_TYPES = ["video", "playlist", "track", "album", "artist"] as const;
export type ListenMediaType = (typeof LISTEN_MEDIA_TYPES)[number];

/** Dónde vive el enlace: un cuadro (su torneo), una liga o un torneo en vivo. */
export const LISTEN_CONTAINERS = ["tournament", "league", "live"] as const;
export type ListenContainer = (typeof LISTEN_CONTAINERS)[number];

/** Tope de lo que se acepta pegado; un enlace real no llega a 200. */
export const LISTEN_INPUT_MAX = 500;
/** Cambios por cuenta: alcanza para completar y corregir un cuadro de 64. */
export const LISTEN_LIMITS = { edit: { max: 300, windowMs: 60 * 60_000 } } as const;

export interface ListenMedia {
  provider: ListenProvider;
  mediaType: ListenMediaType;
  mediaId: string;
}

const YOUTUBE_HOSTS = new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"]);
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
// Las mezclas automáticas (`RD…`) cambian según quién las abre: no son una lista.
const PLAYLIST_ID = /^(?!RD)[A-Za-z0-9_-]{12,64}$/;
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;

const ACCEPTED: Record<DuelEntityType, readonly ListenMediaType[]> = {
  recording: ["video", "track"],
  "release-group": ["video", "track", "playlist", "album"],
  artist: ["video", "track", "playlist", "album", "artist"],
};

function youtube(mediaType: "video" | "playlist", mediaId: string | null | undefined): ListenMedia | null {
  return mediaId && (mediaType === "video" ? VIDEO_ID : PLAYLIST_ID).test(mediaId) ? { provider: "youtube", mediaType, mediaId } : null;
}

/** Qué contenido es un enlace pegado, o nulo si no es uno de YouTube o Spotify que se pueda escuchar. Nunca lo visita. */
export function parseListenUrl(raw: string): ListenMedia | null {
  const text = raw.trim();
  if (!text || text.length > LISTEN_INPUT_MAX) return null;
  let url: URL;
  try {
    // Muchas personas copian la dirección sin `https://`.
    url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  if ((url.protocol !== "https:" && url.protocol !== "http:") || url.username || url.password || url.port) return null;
  const segments = url.pathname.split("/").filter(Boolean);

  if (url.hostname === "youtu.be") return segments.length === 1 ? youtube("video", segments[0]) : null;
  if (YOUTUBE_HOSTS.has(url.hostname)) {
    if (segments.length === 1 && segments[0] === "watch") return youtube("video", url.searchParams.get("v"));
    if (segments.length === 1 && segments[0] === "playlist") return youtube("playlist", url.searchParams.get("list"));
    if (segments.length === 2 && (segments[0] === "shorts" || segments[0] === "live")) return youtube("video", segments[1]);
    return null;
  }
  if (url.hostname === "open.spotify.com") {
    const [type, id, ...rest] = /^intl-[a-z-]+$/i.test(segments[0] ?? "") ? segments.slice(1) : segments;
    if (rest.length > 0 || !id || !SPOTIFY_ID.test(id)) return null;
    return type === "track" || type === "album" || type === "artist" ? { provider: "spotify", mediaType: type, mediaId: id } : null;
  }
  return null;
}

/** ¿Vale este contenido para ese participante? Una canción no acepta un disco entero, por ejemplo. */
export function acceptsListenMedia(entityType: DuelEntityType, media: ListenMedia): boolean {
  return ACCEPTED[entityType].includes(media.mediaType);
}

/** La dirección que se abre. */
export function listenUrl({ provider, mediaType, mediaId }: ListenMedia): string {
  if (provider === "spotify") return `https://open.spotify.com/${mediaType}/${mediaId}`;
  return mediaType === "playlist" ? `https://www.youtube.com/playlist?list=${mediaId}` : `https://www.youtube.com/watch?v=${mediaId}`;
}

/** Cómo figura en MusicBrainz una recopilación de varios artistas: no ayuda a buscarla. */
const VARIOUS_ARTISTS = "Various Artists";

/** Las búsquedas ya armadas de un participante: el nombre del artista, o el título y su artista. */
export function listenSearches(name: string, artistName: string | null): Record<ListenProvider, string> {
  const query = encodeURIComponent(artistName && artistName !== VARIOUS_ARTISTS ? `${name} ${artistName}` : name);
  return {
    youtube: `https://www.youtube.com/results?search_query=${query}`,
    spotify: `https://open.spotify.com/search/${query}`,
  };
}
