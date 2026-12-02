// Comunidad de EJEMPLO para los mockups de /activity (2026-11-28). Personas ficticias; discos y carátulas reales
// del catálogo local (espejo de Cover Art Archive, 250 px). Los textos de reseñas y comentarios son de ejemplo.
// Solo lo que "Recientes" muestra sin sesión: valoraciones, comentarios (raíz) y reseñas de perfiles públicos.
window.ALBUMS = {
  deadbeat: { t: "Deadbeat", a: "Tame Impala", y: 2025, cv: "covers/deadbeat.webp" },
  debi: { t: "DeBÍ TiRAR MáS FOToS", a: "Bad Bunny", y: 2025, cv: "covers/debi-tirar-ma-s-fotos.webp" },
  lostworld: { t: "Songs of a Lost World", a: "The Cure", y: 2024, cv: "covers/songs-of-a-lost-world.webp" },
  gnx: { t: "GNX", a: "Kendrick Lamar", y: 2024, cv: "covers/gnx.webp" },
  okc: { t: "OK Computer", a: "Radiohead", y: 1997, cv: "covers/ok-computer.webp" },
  kida: { t: "Kid A", a: "Radiohead", y: 2000, cv: "covers/kid-a.webp" },
  rainbows: { t: "In Rainbows", a: "Radiohead", y: 2007, cv: "covers/in-rainbows.webp" },
  bends: { t: "The Bends", a: "Radiohead", y: 1994, cv: "covers/the-bends.webp" },
  blonde: { t: "Blonde", a: "Frank Ocean", y: 2016, cv: "covers/blonde.webp" },
  rumours: { t: "Rumours", a: "Fleetwood Mac", y: 1977, cv: "covers/rumours.webp" },
  sos: { t: "SOS", a: "SZA", y: 2022, cv: "covers/sos.webp" },
  wywh: { t: "Wish You Were Here", a: "Pink Floyd", y: 1975, cv: "covers/wish-you-were-here.webp" },
  dsotm: { t: "The Dark Side of the Moon", a: "Pink Floyd", y: 1973, cv: "covers/the-dark-side-of-the-moon.webp" },
  animals: { t: "Animals", a: "Pink Floyd", y: 1977, cv: "covers/animals.webp" },
  nfr: { t: "Norman Fucking Rockwell!", a: "Lana Del Rey", y: 2019, cv: "covers/norman-fucking-rockwell.webp" },
  ocean: { t: "Did you know that there’s a tunnel under Ocean Blvd", a: "Lana Del Rey", y: 2023, cv: "covers/did-you-know-that-there-s-a-tu.webp" },
  cowboy: { t: "COWBOY CARTER", a: "Beyoncé", y: 2024, cv: "covers/cowboy-carter.webp" },
  lonerism: { t: "Lonerism", a: "Tame Impala", y: 2012, cv: "covers/lonerism.webp" },
  verano: { t: "Un verano sin ti", a: "Bad Bunny", y: 2022, cv: "covers/un-verano-sin-ti.webp" },
  abbey: { t: "Abbey Road", a: "The Beatles", y: 1969, cv: "covers/abbey-road.webp" },
  tpab: { t: "To Pimp a Butterfly", a: "Kendrick Lamar", y: 2015, cv: "covers/to-pimp-a-butterfly.webp" },
  yhlq: { t: "YHLQMDLG", a: "Bad Bunny", y: 2020, cv: "covers/yhlqmdlg.webp" },
};

window.PEOPLE = {
  lucia: { h: "lucia.surcos", n: "Lucía Ferrer", v: 0 },
  mateo: { h: "mateo_ruido", n: "Mateo Ríos", v: 1 },
  irene: { h: "irene.lp", n: "Irene Vidal", v: 2 },
  nico: { h: "nico_bsides", n: "Nico Bauer", v: 3 },
  carla: { h: "carla.ostinato", n: "Carla Ost", v: 0 },
  tomas: { h: "tomas.cinta", n: "Tomás Peña", v: 2 },
  sofia: { h: "sofia.ladob", n: "Sofía Lado", v: 1 },
  dani: { h: "dani.pressing", n: "Dani Prieto", v: 3 },
  valen: { h: "valen.33rpm", n: "Valentina M.", v: 0 },
  andres: { h: "andres.mono", n: "Andrés Mono", v: 1 },
};

// `when`: hoy | semana | mes (bloques de fecha actuales: Hoy / Esta semana / Este mes / Antes).
// Valoración: `s` estrellas (0,5–5) o `p` puntaje detallado (1–100), nunca las dos.
window.FEED = [
  { k: "review", u: "lucia", al: "deadbeat", s: 4, ti: "Parker baila solo, y está bien", b: "Es el disco más físico de Tame Impala: menos capas, más pulso. Las canciones se estiran como sesiones de madrugada y a veces se pierden, pero «End of Summer» justifica todo el viaje. No es Currents; tampoco quiere serlo.", d: "hace 2 horas", when: "hoy" },
  { k: "comment", u: "mateo", al: "debi", b: "«BAILE INoLVIDABLE» con la banda de salsa en vivo es lo mejor que le pasó a este disco. La versión de estudio se queda corta al lado.", d: "hace 3 horas", when: "hoy" },
  { k: "rating", u: "irene", al: "lostworld", p: 92, d: "hace 5 horas", when: "hoy" },
  { k: "group", u: "nico", items: [["okc", { s: 4.5 }], ["kida", { s: 5 }], ["rainbows", { s: 4.5 }], ["bends", { s: 4 }]], d: "hace 6 horas", when: "hoy" },
  { k: "review", u: "carla", al: "gnx", p: 81, ti: "Menos manifiesto, más pista", b: "Después de la guerra fría con Drake, Kendrick suelta un disco corto y con ganas de West Coast. «squabble up» y «tv off» funcionan en cualquier fiesta; las letras siguen ahí, pero ya no te piden que tomes apuntes.", d: "hace 9 horas", when: "hoy" },
  { k: "comment", u: "tomas", artist: "Pink Floyd", topic: "Por dónde empezar", b: "Si vienes de The Dark Side of the Moon, salta a Animals antes que a The Wall: es el mismo enojo con mejores canciones.", d: "ayer", when: "semana" },
  { k: "rating", u: "sofia", al: "blonde", s: 5, d: "ayer", when: "semana" },
  { k: "review", u: "dani", al: "rumours", s: 4.5, ti: "El disco de ruptura que suena a fiesta", b: "Cinco personas peleadas grabando las canciones más luminosas de su carrera. «Dreams» es perfecta, pero el corazón está en «The Chain», la única que firman todos.", d: "hace 2 días", when: "semana" },
  { k: "comment", u: "valen", al: "sos", b: "«Snooze» sigue creciendo con cada escucha. Dos años después es la que más pongo del disco.", d: "hace 2 días", when: "semana" },
  { k: "group", u: "andres", items: [["dsotm", { p: 96 }], ["wywh", { p: 94 }], ["animals", { p: 88 }]], d: "hace 3 días", when: "semana" },
  { k: "review", u: "irene", al: "debi", s: 4.5, ti: null, b: "Un disco sobre la nostalgia que no se queda en la foto: plena, bomba y jíbaro sin pedir permiso. Lo escuché entero tres veces seguidas y todavía descubro arreglos de cuatro.", d: "hace 3 días", when: "semana" },
  { k: "comment", u: "lucia", al: "nfr", b: "La segunda mitad de «Venice Bitch» es de las mejores cosas que se grabaron en 2019.", d: "hace 4 días", when: "semana" },
  { k: "rating", u: "mateo", al: "cowboy", p: 74, d: "hace 5 días", when: "semana" },
  { k: "review", u: "sofia", al: "lonerism", s: 4, ti: "Psicodelia para gente tímida", b: "Más guitarras que en todo lo que vino después y una sensación constante de estar mirando la fiesta desde la ventana. «Feels Like We Only Go Backwards» no envejece.", d: "hace 6 días", when: "semana" },
  { k: "rating", u: "carla", al: "verano", s: 4, d: "hace 9 días", when: "mes" },
  { k: "comment", u: "nico", al: "abbey", b: "El medley de la cara B sigue siendo la mejor forma de cerrar una banda.", d: "hace 12 días", when: "mes" },
  { k: "group", u: "tomas", items: [["ocean", { s: 3.5 }], ["nfr", { s: 4.5 }]], d: "hace 2 semanas", when: "mes" },
  { k: "review", u: "valen", al: "tpab", s: 5, ti: "Todavía no lo terminé de entender", b: "Jazz, funk y spoken word en un disco que exige y devuelve. Diez años después sigue sonando a presente.", d: "hace 2 semanas", when: "mes" },
];

// "Con más conversación esta semana" (regla vigente: ≥2 personas en 7 días, tope 5; la cifra se muestra desde 5).
window.TRENDING = [
  { al: "debi", people: 6, who: ["mateo", "irene", "valen", "dani", "lucia"] },
  { al: "gnx", people: 5, who: ["carla", "nico", "andres", "sofia", "tomas"] },
  { al: "lostworld", people: 3, who: ["irene", "dani", "tomas"] },
  { al: "deadbeat", people: 2, who: ["lucia", "mateo"] },
  { al: "blonde", people: 2, who: ["sofia", "valen"] },
];
