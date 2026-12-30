// Datos de prueba de los E2E (ver docs/05-features/feature-map.md). Todo lleva un prefijo propio para
// poder borrarlo sin tocar el catálogo real: MBID `e2e00000-0000-4000-8000-*` y usuarios `e2e_*`.

export const E2E_PORT = Number(process.env.E2E_PORT ?? 3417);
/** Los dispositivos con WebKit van por HTTPS (e2e/lib/https-proxy.ts), en el puerto siguiente al de la app. */
export const E2E_HTTPS = ["safari", "iphone"].includes(process.env.E2E_DEVICE ?? "");
export const E2E_HTTPS_PORT = E2E_PORT + 1;
export const E2E_BASE_URL = E2E_HTTPS ? `https://localhost:${E2E_HTTPS_PORT}` : `http://localhost:${E2E_PORT}`;

/** MBID sintético determinista (hex válido, distinto del prefijo de los smoke tests `5e0ce000`). */
export function e2eMbid(n: number): string {
  return `e2e00000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
}

export const IDS = {
  artist: e2eMbid(1),
  releaseGroup: e2eMbid(2),
  release: e2eMbid(3),
  recording: (n: number) => e2eMbid(0x100 + n),
};

export const ARTIST_NAME = "Banda E2E de Prueba";
export const ALBUM_TITLE = "Álbum E2E de Prueba";
export const TRACK_TITLES = ["Primera pista E2E", "Segunda pista E2E", "Tercera pista E2E", "Cuarta pista E2E"];

/** F16: un segundo disco, de otro artista, para enfrentarlo canción por canción. La primera pista es una intro de 40 segundos. */
export const RIVAL_ALBUM = {
  title: "Disco rival sembrado",
  artist: "Contrincante sembrado",
  tracks: ["Intro del rival", "Rival uno", "Rival dos", "Rival tres", "Rival cuatro"],
  artistMbid: e2eMbid(0x300),
  releaseGroupMbid: e2eMbid(0x301),
  releaseMbid: e2eMbid(0x302),
  recordingMbid: (n: number) => e2eMbid(0x310 + n),
};

export const USER = {
  username: "e2e_tester",
  email: "e2e_tester@example.test",
  password: "e2e-clave-de-prueba-123",
  /** Otro usuario público, para el flujo de perfil de terceros. */
  otherUsername: "e2e_vecina",
  otherEmail: "e2e_vecina@example.test",
  /** Una cuenta que nunca jugó nada: guarda el torneo jugado sin sesión (F14). */
  guestUsername: "e2e_invitada",
  guestEmail: "e2e_invitada@example.test",
  /** Una cuenta con todos los roles y contenido de cada tipo, para el recorrido de accesibilidad (a11y.e2e.ts). */
  a11yUsername: "e2e_accesible",
  a11yEmail: "e2e_accesible@example.test",
};

export const LIST_TITLE = "Lista E2E de Prueba";

/** Cuadro público de la otra persona (F8). */
export const RIVAL_BRACKET_TITLE = "Mundial E2E de la vecina";
/** Tier list pública de la otra persona, para el estante de Inicio (F9). */
export const RIVAL_TIER_TITLE = "Tier list E2E de la vecina";

/** F10: ocho artistas sueltos y un cuadro de grupos privado del usuario de prueba, sin elecciones (add-tournaments-phase4). */
export const GROUP_ARTISTS = Array.from({ length: 8 }, (_, index) => `Solista E2E ${index + 1}`);
export const GROUPS_BRACKET_TITLE = "Grupos E2E de prueba";
export const groupArtistMbid = (n: number) => e2eMbid(0x200 + n);

/** F17: tres discos de los años 50 en dos sonidos que aún no existían, así ningún disco real de la base compite con los sembrados. */
export const CROSS_SEED = [
  { family: "metal", genreMbid: e2eMbid(0x400), slug: "e2e-metal-sembrado", artistMbid: (n: number) => e2eMbid(0x410 + n), albumMbid: (n: number) => e2eMbid(0x420 + n) },
  { family: "punk", genreMbid: e2eMbid(0x401), slug: "e2e-punk-sembrado", artistMbid: (n: number) => e2eMbid(0x430 + n), albumMbid: (n: number) => e2eMbid(0x440 + n) },
];
export const CROSS_ALBUMS_PER_SOUND = 3;

/** Dónde guarda la sesión del usuario de prueba el setup global. */
export const STORAGE_STATE = "e2e/.auth/user.json";

/** Respuestas `/api/` que vio el navegador, para validarlas contra el contrato al final (e2e/lib/test.ts). */
export const CONTRACT_SAMPLES = "e2e/.contracts/samples.jsonl";

/** Rutas canónicas de lo sembrado (las escribe ). */
export const SEED_FILE = "e2e/.auth/seed.json";

export interface SeedPaths {
  albumPath: string;
  artistPath: string;
  profilePath: string;
  otherProfilePath: string;
  /** Página pública del cuadro de la otra persona (F8). */
  rivalBracketPath: string;
  /** Página del torneo de ese cuadro (F14). */
  rivalTournamentPath: string;
  /** Lo que usa el recorrido de accesibilidad: el disco rival (con canciones), una de sus canciones, un duelo y los discos del cruce. */
  a11y: { artistId: string; artistPath: string; albumId: string; albumPath: string; songPath: string; duelPath: string; albumIds: string[] };
}
