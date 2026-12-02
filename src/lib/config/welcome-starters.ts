/**
 * Respaldo curado de «Para empezar» en el paso 1 de la bienvenida (redesign-welcome-phase2): álbumes de estudio
 * variados en género, idioma y época para que alguien sin un título en la cabeza pueda elegir sin escribir. Se
 * usan solo cuando lo mejor valorado de la comunidad no llena la cuadrícula, y solo los que ya estén en el
 * catálogo propio (se buscan por `mbid`; nunca se pide nada a MusicBrainz al pintar). El orden es el de la
 * cuadrícula. `title` y `artist` son referencia para quien cura la lista; no se renderizan.
 */
export interface WelcomeStarter {
  /** MBID del release-group (de estudio). */
  mbid: string;
  title: string;
  artist: string;
}

export const WELCOME_STARTERS: readonly WelcomeStarter[] = [
  { mbid: "6e335887-60ba-38f0-95af-fae7774336bf", title: "In Rainbows", artist: "Radiohead" },
  { mbid: "bb525db3-81e4-4c05-b529-23fa05f35c12", title: "EL MAL QUERER", artist: "ROSALÍA" },
  { mbid: "f5093c06-23e3-404f-aeaa-40f72885ee3a", title: "The Dark Side of the Moon", artist: "Pink Floyd" },
  { mbid: "d9103c72-3807-4378-9ce7-b6f3e8fdd547", title: "To Pimp a Butterfly", artist: "Kendrick Lamar" },
  { mbid: "b3073a10-2d7c-484c-b387-e49ae629da3d", title: "DeBÍ TiRAR MáS FOToS", artist: "Bad Bunny" },
  { mbid: "9162580e-5df4-32de-80cc-f45a8d8a9b1d", title: "Abbey Road", artist: "The Beatles" },
  { mbid: "0da340a0-6ad7-4fc2-a272-6f94393a7831", title: "Blonde", artist: "Frank Ocean" },
  { mbid: "8e8a594f-2175-38c7-a871-abb68ec363e7", title: "Kind of Blue", artist: "Miles Davis" },
  { mbid: "416bb5e5-c7d1-3977-8fd7-7c9daf6c2be6", title: "Rumours", artist: "Fleetwood Mac" },
  { mbid: "1646286a-d0ad-4288-bfab-34b0fb7b22c1", title: "SOS", artist: "SZA" },
  { mbid: "3d00fb45-f8ab-3436-a8e1-b4bfc4d66913", title: "Master of Puppets", artist: "Metallica" },
  { mbid: "6eac2e57-ee50-36f8-b0c4-c4c847a2c098", title: "Back to Black", artist: "Amy Winehouse" },
  { mbid: "08aa7a6c-3e43-4459-87b2-e47faf3a088a", title: "Currents", artist: "Tame Impala" },
  { mbid: "32bbab8e-02c0-30d2-9e23-a19739864b84", title: "Buena Vista Social Club", artist: "Buena Vista Social Club" },
  { mbid: "1b022e01-4da6-387b-8658-8678046e4cef", title: "Nevermind", artist: "Nirvana" },
  { mbid: "aa997ea0-2936-40bd-884d-3af8a0e064dc", title: "Random Access Memories", artist: "Daft Punk" },
  { mbid: "668e80e0-b35e-4471-9788-0a3d797fe42c", title: "Melodrama", artist: "Lorde" },
];
