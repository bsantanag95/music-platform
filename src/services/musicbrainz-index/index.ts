// Índice local de artistas y discos de MusicBrainz (openspec: add-mb-search-index-phase1). Se carga con `scripts/mb-index/`.
// Lo usa la búsqueda de Artistas y Álbumes a través de `catalog/search/remote-source.ts` (openspec: add-mb-search-index-phase2).
export { noteIndexAge } from "./age";
export { searchIndexArtists } from "./artists";
export { levelOf as releaseGroupLevel, searchIndexReleaseGroups } from "./release-groups";
export { CANDIDATE_LIMIT, type IndexRank } from "./page";
