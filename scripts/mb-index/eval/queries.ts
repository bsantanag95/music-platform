// Consultas con respuesta conocida para evaluar el índice (openspec: add-mb-search-index-phase1, D9). Lo esperado se escribió
// antes de cargar el volcado, por nombre y no por mbid, para que se pueda revisar leyéndolo: es lo que busca casi todo el que
// escribe ese texto. Las listas del estudio de 2026-12-28 no se guardaron; estas tienen su tamaño e incluyen todas las que
// nombra el informe.

export interface ArtistExpectation {
  query: string;
  name: string;
  /** Desempate entre homónimos. */
  country?: string;
}

export interface AlbumExpectation {
  query: string;
  artist: string;
  title: string;
}

export const ARTISTS: readonly ArtistExpectation[] = [
  // Homónimos y palabras comunes
  { query: "queen", name: "Queen", country: "GB" },
  { query: "james", name: "James", country: "GB" },
  { query: "nirvana", name: "Nirvana", country: "US" },
  { query: "genesis", name: "Genesis", country: "GB" },
  { query: "prince", name: "Prince", country: "US" },
  { query: "kiss", name: "KISS", country: "US" },
  { query: "yes", name: "Yes", country: "GB" },
  { query: "pink", name: "P!nk", country: "US" },
  { query: "icon", name: "Icon", country: "US" },
  { query: "death", name: "Death", country: "US" },
  { query: "europe", name: "Europe", country: "SE" },
  { query: "journey", name: "Journey", country: "US" },
  { query: "bush", name: "Bush", country: "GB" },
  { query: "eagles", name: "Eagles", country: "US" },
  { query: "madonna", name: "Madonna", country: "US" },
  // Sin artículo, con signos o abreviados
  { query: "beatles", name: "The Beatles" },
  { query: "rolling stones", name: "The Rolling Stones" },
  { query: "the cure", name: "The Cure" },
  { query: "ac/dc", name: "AC/DC" },
  { query: "acdc", name: "AC/DC" },
  { query: "guns n roses", name: "Guns N’ Roses" },
  { query: "jesse & joy", name: "Jesse & Joy" },
  { query: "simon and garfunkel", name: "Simon & Garfunkel" },
  { query: "jay z", name: "JAY‐Z" },
  { query: "u2", name: "U2" },
  { query: "a ha", name: "a‐ha" },
  { query: "rem", name: "R.E.M." },
  { query: "notorious big", name: "The Notorious B.I.G." },
  // Acentos y otros alfabetos
  { query: "bjork", name: "Björk" },
  { query: "motorhead", name: "Motörhead" },
  { query: "mötley crüe", name: "Mötley Crüe" },
  { query: "sigur ros", name: "Sigur Rós" },
  { query: "beyonce", name: "Beyoncé" },
  { query: "cafe tacuba", name: "Café Tacvba" },
  { query: "椎名林檎", name: "椎名林檎" },
  { query: "sheena ringo", name: "椎名林檎" },
  { query: "кино", name: "Кино" },
  { query: "방탄소년단", name: "BTS" },
  // En español
  { query: "soda stereo", name: "Soda Stereo" },
  { query: "mana", name: "Maná" },
  { query: "los prisioneros", name: "Los Prisioneros" },
  { query: "shakira", name: "Shakira" },
  { query: "juan gabriel", name: "Juan Gabriel" },
  { query: "heroes del silencio", name: "Héroes del Silencio" },
  // Otros géneros y nombres completos
  { query: "miles davis", name: "Miles Davis" },
  { query: "bach", name: "Johann Sebastian Bach" },
  { query: "metallica", name: "Metallica" },
  { query: "pink floyd", name: "Pink Floyd" },
  { query: "radiohead", name: "Radiohead" },
  { query: "taylor swift", name: "Taylor Swift" },
];

export const ALBUMS: readonly AlbumExpectation[] = [
  { query: "thriller", artist: "Michael Jackson", title: "Thriller" },
  { query: "nevermind", artist: "Nirvana", title: "Nevermind" },
  { query: "the wall", artist: "Pink Floyd", title: "The Wall" },
  { query: "dark side of the moon", artist: "Pink Floyd", title: "The Dark Side of the Moon" },
  { query: "lemonade", artist: "Beyoncé", title: "Lemonade" },
  { query: "rumours", artist: "Fleetwood Mac", title: "Rumours" },
  { query: "abbey road", artist: "The Beatles", title: "Abbey Road" },
  { query: "ok computer", artist: "Radiohead", title: "OK Computer" },
  { query: "back in black", artist: "AC/DC", title: "Back in Black" },
  { query: "appetite for destruction", artist: "Guns N’ Roses", title: "Appetite for Destruction" },
  { query: "master of puppets", artist: "Metallica", title: "Master of Puppets" },
  { query: "kind of blue", artist: "Miles Davis", title: "Kind of Blue" },
  { query: "1989", artist: "Taylor Swift", title: "1989" },
  { query: "21", artist: "Adele", title: "21" },
  { query: "discovery", artist: "Daft Punk", title: "Discovery" },
  { query: "homework", artist: "Daft Punk", title: "Homework" },
  { query: "ten", artist: "Pearl Jam", title: "Ten" },
  { query: "blue", artist: "Joni Mitchell", title: "Blue" },
  { query: "purple rain", artist: "Prince", title: "Purple Rain" },
  { query: "the queen is dead", artist: "The Smiths", title: "The Queen Is Dead" },
  { query: "joshua tree", artist: "U2", title: "The Joshua Tree" },
  { query: "in utero", artist: "Nirvana", title: "In Utero" },
  { query: "homogenic", artist: "Björk", title: "Homogenic" },
  { query: "london calling", artist: "The Clash", title: "London Calling" },
  { query: "un verano sin ti", artist: "Bad Bunny", title: "Un verano sin ti" },
  { query: "cancion animal", artist: "Soda Stereo", title: "Canción animal" },
  { query: "clics modernos", artist: "Charly García", title: "Clics modernos" },
  { query: "donde jugaran los niños", artist: "Maná", title: "¿Dónde jugarán los niños?" },
  { query: "無罪モラトリアム", artist: "椎名林檎", title: "無罪モラトリアム" },
];

/** Artista y título en cualquier orden, que es como busca mucha gente. */
export const ARTIST_AND_TITLE: readonly AlbumExpectation[] = [
  { query: "dokken back for the attack", artist: "Dokken", title: "Back for the Attack" },
  { query: "back for the attack dokken", artist: "Dokken", title: "Back for the Attack" },
  { query: "kiss destroyer", artist: "KISS", title: "Destroyer" },
  { query: "destroyer kiss", artist: "KISS", title: "Destroyer" },
  { query: "pink floyd dark side of the moon", artist: "Pink Floyd", title: "The Dark Side of the Moon" },
  { query: "beatles abbey road", artist: "The Beatles", title: "Abbey Road" },
  { query: "metallica black album", artist: "Metallica", title: "Metallica" },
  { query: "weezer blue album", artist: "Weezer", title: "Weezer" },
  { query: "queen a night at the opera", artist: "Queen", title: "A Night at the Opera" },
  { query: "bjork homogenic", artist: "Björk", title: "Homogenic" },
  { query: "u2 war", artist: "U2", title: "War" },
  { query: "beyonce lemonade", artist: "Beyoncé", title: "Lemonade" },
  { query: "soda stereo dynamo", artist: "Soda Stereo", title: "Dynamo" },
  { query: "radiohead", artist: "Radiohead", title: "OK Computer" },
  { query: "ten pearl jam", artist: "Pearl Jam", title: "Ten" },
];

export const ARTIST_TYPOS: readonly ArtistExpectation[] = [
  { query: "metalica", name: "Metallica" },
  { query: "radiohed", name: "Radiohead" },
  { query: "led zepelin", name: "Led Zeppelin" },
  { query: "bjrok", name: "Björk" },
  { query: "pink floid", name: "Pink Floyd" },
  { query: "soda estereo", name: "Soda Stereo" },
  { query: "shakria", name: "Shakira" },
  { query: "nirvanna", name: "Nirvana", country: "US" },
];

export const ALBUM_TYPOS: readonly AlbumExpectation[] = [
  { query: "thriler", artist: "Michael Jackson", title: "Thriller" },
  { query: "nevermid", artist: "Nirvana", title: "Nevermind" },
  { query: "abey road", artist: "The Beatles", title: "Abbey Road" },
  { query: "ok compuer", artist: "Radiohead", title: "OK Computer" },
  { query: "the dark side of the mon", artist: "Pink Floyd", title: "The Dark Side of the Moon" },
  { query: "rumors", artist: "Fleetwood Mac", title: "Rumours" },
  { query: "master of pupets", artist: "Metallica", title: "Master of Puppets" },
  { query: "purpel rain", artist: "Prince", title: "Purple Rain" },
];

// Lista de control de la fase 2 (openspec: add-mb-search-index-phase2, D9): escrita antes de medir y sin usarla para ajustar nada. La de
// arriba guio las reglas de orden, así que es optimista. Si se ajusta algo por una de estas, deja de servir de control: escribir otra.
export const CONTROL_ARTISTS: readonly ArtistExpectation[] = [
  { query: "muse", name: "Muse", country: "GB" },
  { query: "air", name: "Air", country: "FR" },
  { query: "garbage", name: "Garbage" },
  { query: "train", name: "Train", country: "US" },
  { query: "sade", name: "Sade", country: "GB" },
  { query: "the who", name: "The Who", country: "GB" },
  { query: "doors", name: "The Doors", country: "US" },
  { query: "tool", name: "TOOL", country: "US" },
  { query: "heart", name: "Heart", country: "US" },
  { query: "adele", name: "Adele", country: "GB" },
  { query: "led zeppelin", name: "Led Zeppelin", country: "GB" },
  { query: "rosalia", name: "ROSALÍA", country: "ES" },
  { query: "charly garcia", name: "Charly García", country: "AR" },
  { query: "violeta parra", name: "Violeta Parra", country: "CL" },
  { query: "mozart", name: "Wolfgang Amadeus Mozart" },
];

export const CONTROL_ALBUMS: readonly AlbumExpectation[] = [
  { query: "jagged little pill", artist: "Alanis Morissette", title: "Jagged Little Pill" },
  { query: "born to run", artist: "Bruce Springsteen", title: "Born to Run" },
  { query: "paranoid", artist: "Black Sabbath", title: "Paranoid" },
  { query: "white album", artist: "The Beatles", title: "The Beatles" },
  { query: "grace", artist: "Jeff Buckley", title: "Grace" },
  { query: "legend", artist: "Bob Marley & The Wailers", title: "Legend" },
  { query: "pet sounds", artist: "The Beach Boys", title: "Pet Sounds" },
  { query: "hotel california", artist: "Eagles", title: "Hotel California" },
  { query: "bad", artist: "Michael Jackson", title: "Bad" },
  { query: "ride the lightning", artist: "Metallica", title: "Ride the Lightning" },
  { query: "pies descalzos", artist: "Shakira", title: "Pies descalzos" },
  { query: "el mal querer", artist: "ROSALÍA", title: "El mal querer" },
  { query: "wish you were here", artist: "Pink Floyd", title: "Wish You Were Here" },
  { query: "animals", artist: "Pink Floyd", title: "Animals" },
  { query: "nirvana unplugged", artist: "Nirvana", title: "MTV Unplugged in New York" },
];
