// Datos de muestra para los mockups: discos reales del catálogo local (carátulas del espejo, 250 px).
window.ALBUMS = [
  { slug: "in-rainbows", title: "In Rainbows", artist: "Radiohead", year: 2007, genres: ["rock", "alt"] },
  { slug: "ok-computer", title: "OK Computer", artist: "Radiohead", year: 1997, genres: ["rock", "alt"] },
  { slug: "kid-a", title: "Kid A", artist: "Radiohead", year: 2000, genres: ["rock", "alt", "electronica"] },
  { slug: "the-dark-side-of-the-moon", title: "The Dark Side of the Moon", artist: "Pink Floyd", year: 1973, genres: ["rock"] },
  { slug: "el-mal-querer", title: "EL MAL QUERER", artist: "ROSALÍA", year: 2018, genres: ["latin", "pop"] },
  { slug: "motomami", title: "MOTOMAMI", artist: "ROSALÍA", year: 2022, genres: ["latin", "pop"] },
  { slug: "debi-tirar-mas-fotos", title: "DeBÍ TiRAR MáS FOToS", artist: "Bad Bunny", year: 2025, genres: ["latin"] },
  { slug: "to-pimp-a-butterfly", title: "To Pimp a Butterfly", artist: "Kendrick Lamar", year: 2015, genres: ["hiphop"] },
  { slug: "sos", title: "SOS", artist: "SZA", year: 2022, genres: ["rnb", "pop"] },
  { slug: "back-to-black", title: "Back to Black", artist: "Amy Winehouse", year: 2006, genres: ["rnb", "pop"] },
  { slug: "abbey-road", title: "Abbey Road", artist: "The Beatles", year: 1969, genres: ["rock", "pop"] },
  { slug: "rumours", title: "Rumours", artist: "Fleetwood Mac", year: 1977, genres: ["rock", "pop"] },
  { slug: "nevermind", title: "Nevermind", artist: "Nirvana", year: 1991, genres: ["rock", "alt"] },
  { slug: "lonerism", title: "Lonerism", artist: "Tame Impala", year: 2012, genres: ["alt", "electronica"] },
  { slug: "melodrama", title: "Melodrama", artist: "Lorde", year: 2017, genres: ["pop", "alt"] },
  { slug: "norman-fucking-rockwell", title: "Norman Fucking Rockwell!", artist: "Lana Del Rey", year: 2019, genres: ["pop", "alt"] },
  { slug: "punisher", title: "Punisher", artist: "Phoebe Bridgers", year: 2020, genres: ["alt"] },
  { slug: "brat", title: "BRAT", artist: "Charli xcx", year: 2024, genres: ["pop", "electronica"] },
  { slug: "hybrid-theory", title: "Hybrid Theory", artist: "Linkin Park", year: 2000, genres: ["rock"] },
  { slug: "toto-iv", title: "Toto IV", artist: "Toto", year: 1982, genres: ["rock"] },
];

window.ARTISTS = [
  { name: "Radiohead", sub: "Banda · Reino Unido · desde 1985", hue: 18 },
  { name: "ROSALÍA", sub: "Cantante · España", hue: 350 },
  { name: "Rosalía", sub: "Actriz y cantante · México", hue: 290, homonym: true },
  { name: "Tame Impala", sub: "Proyecto · Australia", hue: 200 },
  { name: "Kendrick Lamar", sub: "Rapero · EE. UU.", hue: 40 },
  { name: "SZA", sub: "Cantante · EE. UU.", hue: 160 },
  { name: "Bad Bunny", sub: "Cantante · Puerto Rico", hue: 90 },
  { name: "Lorde", sub: "Cantante · Nueva Zelanda", hue: 260 },
  { name: "Phoebe Bridgers", sub: "Cantautora · EE. UU.", hue: 220 },
  { name: "Pink Floyd", sub: "Banda · Reino Unido · 1965–2014", hue: 0 },
];

window.GENRES = [
  { id: "rock", label: "Rock" },
  { id: "alt", label: "Alternativo / indie" },
  { id: "pop", label: "Pop" },
  { id: "latin", label: "Latina / urbana" },
  { id: "hiphop", label: "Hip hop" },
  { id: "rnb", label: "R&B / soul" },
  { id: "electronica", label: "Electrónica" },
  { id: "jazz", label: "Jazz" },
  { id: "metal", label: "Metal" },
  { id: "folk", label: "Folk / cantautor" },
  { id: "classical", label: "Clásica" },
  { id: "regional", label: "Regional mexicano" },
];

window.cover = (slug) => `assets/${slug}.webp`;
window.initials = (name) => name.replace(/[^\p{L}\s]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

// Búsqueda falsa: título o artista, sin tildes ni mayúsculas.
window.fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
window.searchAlbums = (q) => {
  const f = window.fold(q.trim());
  if (f.length < 2) return [];
  return window.ALBUMS.filter((a) => window.fold(a.title).includes(f) || window.fold(a.artist).includes(f));
};
window.searchArtists = (q) => {
  const f = window.fold(q.trim());
  if (f.length < 2) return [];
  return window.ARTISTS.filter((a) => window.fold(a.name).includes(f));
};
