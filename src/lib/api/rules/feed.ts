// Tipos filtrables del feed (`?kind=`), compartidos por el servicio (`listFeed`), la ruta, la página y el selector de
// `/me/feed`. "follow" y "follow-artist" no son filtrables (no tienen título de objetivo). Sin zod: lo usa el cliente.
export const FEED_KINDS = [
  "listen",
  "favorite",
  "list",
  "rating",
  "comment",
  "review",
  "collection",
  "wanted",
  "camino",
  // Torneos en vivo y ligas que alguien abre (openspec: add-games-to-activity).
  "game",
] as const;
