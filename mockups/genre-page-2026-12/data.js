// Datos leídos de la base de prueba el 26-12-2026. Fotos: Wikimedia Commons; carátulas: Cover Art Archive; textos: Wikipedia, CC BY-SA 4.0.
const DATA = {
 "rock": {
  "n": "Rock",
  "total": 16873,
  "studio": 3116,
  "artists": 352,
  "desc": "El rock es un amplio género de música popular originado a principios de la década de 1950 en Estados Unidos y que derivó en un gran rango de diferentes estilos a mediados de los años 1960 y posteriores, particularmente en ese país y Reino Unido.",
  "about": [
   "El rock es un amplio género de música popular originado a principios de la década de 1950 en Estados Unidos y que derivó en un gran rango de diferentes estilos a mediados de los años 1960 y posteriores, particularmente en ese país y Reino Unido. Tiene sus raíces en el rock and roll de los años 50, estilo surgido directamente de géneros como el blues, el rhythm and blues (pertenecientes a la música afroamericana) y el country. También se nutrió fuertemente del blues eléctrico y el folk, además de incorporar elementos del jazz y la música clásica, entre otras fuentes. Instrumentalmente, se centra en la guitarra eléctrica, en general como parte de un grupo integrado por batería, bajo, uno o más cantantes y, algunas veces, instrumentos de teclado como el órgano y el piano. Usualmente, se basa en canciones en compás de 4/4 y una estructura verso-estribillo. Sin embargo, el género se ha vuelto extremadamente diverso y las características comunes son difíciles de definir. Como en la música pop, las letras se refieren a menudo al amor romántico, pero tratan también un amplio rango de otros temas, con un enfoque frecuente en lo social, lo personal y lo político.",
   "A mediados de la década de 1960, los músicos de rock comenzaron a adoptar el álbum como medio principal de difusión, expresión y consumo de música grabada. The Beatles fueron la cara principal del desarrollo comercial del género y sus producciones llevaron a la legitimación cultural del rock en el mainstream, lo que inició la época del álbum en la industria musical, que perduraría varias décadas. Ya a finales de la década de 1960, a la que se refiere como el periodo del «rock clásico», habían surgido numerosos subgéneros, entre ellos, híbridos como el blues rock, folk rock, country rock, rock sureño, raga rock y el jazz rock, muchos de los cuales contribuyeron al desarrollo del rock psicodélico, influenciado por la escena contracultural psicodélica y hippie. Entre los nuevos géneros se incluyen el rock progresivo, que incorporó más elementos artísticos, el glam rock, que resaltó el espectáculo y el estilo visual, y el heavy metal, que se centró en el volumen, la intensidad y la velocidad. En la segunda mitad de los años 1970, el punk intensificó y reaccionó contra algunas de estas tendencias con una música cruda y energética y letras altamente políticas. Durante la década siguiente, fue una de las principales influencias en el desarrollo de otros subgéneros como el new wave, el post-punk y, finalmente, el rock alternativo.",
   "A partir de la década de 1990, el rock alternativo se convirtió en el estilo dominante del género y se hizo conocido en las formas de grunge, Britpop e indie rock. Desde entonces, han aparecido otros subgéneros de fusión, entre ellos el pop punk, el rock electrónico, el rap rock y rap metal, así como varios intentos de revivir el rock histórico con el resurgimiento de géneros como el punk con el garage rock/post-punk durante los años 2000. La década de 2010 marcó un declive en el impacto y la relevancia cultural del rock, cuando géneros ajenos como el hiphop lo superaron en popularidad y dominaron gran parte del mainstream musical.",
   "La música rock también se asoció con y sirvió de vehículo para movimientos culturales y sociales, lo que llevó a la creación de subculturas como los mods y los rockers en Reino Unido y la contracultura hippie en San Francisco (Estados Unidos) en la década de 1960. De forma similar, la cultura punk de la década de 1970 originó las subculturas visualmente distintivas emo y gótica. Heredera de la tradición folclórica de la canción de protesta, la música rock ha sido asociada con el activismo político, así como con los cambios en las actitudes sociales sobre el racismo, el sexo y el uso de drogas y es usualmente vista como una expresión de rebelión juvenil contra el consumismo y conformismo."
  ],
  "url": "https://es.wikipedia.org/wiki/Rock",
  "ar": [
   {
    "n": "The Rolling Stones",
    "f": "the-rolling-stones",
    "au": "Jim Pietryga",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:The_Rolling_Stones_Summerfest_in_Milwaukee_-_2015.jpg"
   },
   {
    "n": "Queen",
    "f": "queen",
    "au": "Koh Hasebe; Distributed by Elektra Records",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Queen_A_Night_At_The_Opera_(1975_Elektra_publicity_photo_02).jpg"
   },
   {
    "n": "David Bowie",
    "f": "david-bowie",
    "au": "Adam Bielawski",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:David-Bowie_Chicago_2002-08-08_photoby_Adam-Bielawski-cropped.jpg"
   },
   {
    "n": "Pink Floyd",
    "f": "pink-floyd",
    "au": "Capitol Records",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Pink_Floyd,_1971_(HQ).jpg"
   },
   {
    "n": "Radiohead",
    "f": "radiohead",
    "au": "Raph_PH",
    "l": "CC BY 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:RadioheadO2211125_composite.jpg"
   },
   {
    "n": "Joni Mitchell",
    "f": "joni-mitchell",
    "au": "Library of Congress Life",
    "l": "CC0",
    "s": "https://commons.wikimedia.org/wiki/File:Joni_Mitchell_2021_Kennedy_Center_Honors_(cropped).jpg"
   },
   {
    "n": "The Beatles",
    "f": "the-beatles",
    "au": "Bo Trenter",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Beatles_Trenter_1963.jpg"
   },
   {
    "n": "Led Zeppelin",
    "f": "led-zeppelin",
    "au": "Unknown authorUnknown author",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Led_zeppelin_revista_pelo_1971.jpg"
   }
  ],
  "start": [
   {
    "a": "Radiohead",
    "t": "OK Computer",
    "y": 1997,
    "f": "c-radiohead-ok-computer",
    "why": "Salón de la Fama del Grammy"
   },
   {
    "a": "Peter Gabriel",
    "t": "So",
    "y": 1986,
    "f": "c-peter-gabriel-so",
    "why": "Salón de la Fama del Grammy"
   },
   {
    "a": "Joni Mitchell",
    "t": "Clouds",
    "y": 1969,
    "f": "c-joni-mitchell-clouds",
    "why": "Salón de la Fama del Grammy"
   },
   {
    "a": "Chicago",
    "t": "Chicago Transit Authority",
    "y": 1969,
    "f": "c-chicago-chicago-transit-authority",
    "why": "Registro Nacional de Grabaciones"
   },
   {
    "a": "The Cure",
    "t": "Songs of a Lost World",
    "y": 2024,
    "f": "c-the-cure-songs-of-a-lost-world",
    "why": "Grammy 2026"
   },
   {
    "a": "Bruce Springsteen",
    "t": "Greetings From Asbury Park, N.J.",
    "y": 1973,
    "f": "c-bruce-springsteen-greetings-from-asbury-park-n-j",
    "why": "Salón de la Fama del Grammy"
   },
   {
    "a": "Fiona Apple",
    "t": "Fetch the Bolt Cutters",
    "y": 2020,
    "f": "c-fiona-apple-fetch-the-bolt-cutters",
    "why": "Grammy 2021"
   },
   {
    "a": "Steve Miller Band",
    "t": "Fly Like an Eagle",
    "y": 1976,
    "f": "c-steve-miller-band-fly-like-an-eagle",
    "why": "Registro Nacional de Grabaciones"
   },
   {
    "a": "The Rolling Stones",
    "t": "Hackney Diamonds",
    "y": 2023,
    "f": "c-the-rolling-stones-hackney-diamonds",
    "why": "Grammy 2025"
   }
  ],
  "dec": [
   {
    "d": 1950,
    "n": 107,
    "e": 13,
    "al": [
     {
      "a": "Elvis Presley",
      "t": "Elvis",
      "y": 1956,
      "f": "c-elvis-presley-elvis"
     },
     {
      "a": "The Everly Brothers",
      "t": "The Everly Brothers",
      "y": 1958,
      "f": "c-the-everly-brothers-the-everly-brothers"
     },
     {
      "a": "Screamin’ Jay Hawkins",
      "t": "Screamin’ Jay Hawkins (mono version)",
      "y": 1958,
      "f": "c-screamin-jay-hawkins-screamin-jay-hawkins-mono-ver"
     }
    ]
   },
   {
    "d": 1960,
    "n": 816,
    "e": 186,
    "al": [
     {
      "a": "The Beatles",
      "t": "Abbey Road",
      "y": 1969,
      "f": "c-the-beatles-abbey-road"
     },
     {
      "a": "Led Zeppelin",
      "t": "Led Zeppelin",
      "y": 1969,
      "f": "c-led-zeppelin-led-zeppelin"
     },
     {
      "a": "Pink Floyd",
      "t": "The Piper at the Gates of Dawn",
      "y": 1967,
      "f": "c-pink-floyd-the-piper-at-the-gates-of-dawn"
     },
     {
      "a": "The Beatles",
      "t": "Please Please Me",
      "y": 1963,
      "f": "c-the-beatles-please-please-me"
     }
    ]
   },
   {
    "d": 1970,
    "n": 1296,
    "e": 326,
    "al": [
     {
      "a": "David Bowie",
      "t": "Hunky Dory",
      "y": 1971,
      "f": "c-david-bowie-hunky-dory"
     },
     {
      "a": "Fleetwood Mac",
      "t": "Rumours",
      "y": 1977,
      "f": "c-fleetwood-mac-rumours"
     },
     {
      "a": "Pink Floyd",
      "t": "The Dark Side of the Moon",
      "y": 1973,
      "f": "c-pink-floyd-the-dark-side-of-the-moon"
     },
     {
      "a": "Queen",
      "t": "A Night at the Opera",
      "y": 1975,
      "f": "c-queen-a-night-at-the-opera"
     },
     {
      "a": "Black Sabbath",
      "t": "Paranoid",
      "y": 1970,
      "f": "c-black-sabbath-paranoid"
     }
    ]
   },
   {
    "d": 1980,
    "n": 1820,
    "e": 376,
    "al": [
     {
      "a": "Def Leppard",
      "t": "Hysteria",
      "y": 1987,
      "f": "c-def-leppard-hysteria"
     },
     {
      "a": "Toto",
      "t": "Toto IV",
      "y": 1982,
      "f": "c-toto-toto-iv"
     },
     {
      "a": "Pet Shop Boys",
      "t": "Actually",
      "y": 1987,
      "f": "c-pet-shop-boys-actually"
     },
     {
      "a": "Mötley Crüe",
      "t": "Dr. Feelgood",
      "y": 1989,
      "f": "c-mo-tley-cru-e-dr-feelgood"
     }
    ]
   },
   {
    "d": 1990,
    "n": 2615,
    "e": 448,
    "al": [
     {
      "a": "Radiohead",
      "t": "The Bends",
      "y": 1994,
      "f": "c-radiohead-the-bends"
     },
     {
      "a": "The Flaming Lips",
      "t": "The Soft Bulletin",
      "y": 1999,
      "f": "c-the-flaming-lips-the-soft-bulletin"
     },
     {
      "a": "Opeth",
      "t": "Still Life",
      "y": 1999,
      "f": "c-opeth-still-life"
     },
     {
      "a": "Shakira",
      "t": "Pies descalzos",
      "y": 1995,
      "f": "c-shakira-pies-descalzos"
     }
    ]
   },
   {
    "d": 2000,
    "n": 3188,
    "e": 664,
    "al": [
     {
      "a": "Radiohead",
      "t": "Kid A",
      "y": 2000,
      "f": "c-radiohead-kid-a"
     },
     {
      "a": "My Chemical Romance",
      "t": "Three Cheers for Sweet Revenge",
      "y": 2004,
      "f": "c-my-chemical-romance-three-cheers-for-sweet-revenge"
     },
     {
      "a": "Opeth",
      "t": "Blackwater Park",
      "y": 2001,
      "f": "c-opeth-blackwater-park"
     },
     {
      "a": "Dream Theater",
      "t": "Octavarium",
      "y": 2005,
      "f": "c-dream-theater-octavarium"
     }
    ]
   },
   {
    "d": 2010,
    "n": 3534,
    "e": 770,
    "al": [
     {
      "a": "Lana Del Rey",
      "t": "Norman Fucking Rockwell!",
      "y": 2019,
      "f": "c-lana-del-rey-norman-fucking-rockwell"
     },
     {
      "a": "Opeth",
      "t": "Pale Communion",
      "y": 2014,
      "f": "c-opeth-pale-communion"
     },
     {
      "a": "Radiohead",
      "t": "A Moon Shaped Pool",
      "y": 2016,
      "f": "c-radiohead-a-moon-shaped-pool"
     }
    ]
   },
   {
    "d": 2020,
    "n": 3089,
    "e": 307,
    "al": [
     {
      "a": "Phoebe Bridgers",
      "t": "Punisher",
      "y": 2020,
      "f": "c-phoebe-bridgers-punisher"
     },
     {
      "a": "Olivia Rodrigo",
      "t": "GUTS",
      "y": 2023,
      "f": "c-olivia-rodrigo-guts"
     },
     {
      "a": "Gorillaz",
      "t": "The Mountain",
      "y": 2026,
      "f": "c-gorillaz-the-mountain"
     },
     {
      "a": "Ed O’Brien",
      "t": "Blue Morpho",
      "y": 2026,
      "f": "c-ed-o-brien-blue-morpho"
     },
     {
      "a": "Olivia Rodrigo",
      "t": "you seem pretty sad for a girl so in love",
      "y": 2026,
      "f": "c-olivia-rodrigo-you-seem-pretty-sad-for-a-girl-so-i"
     },
     {
      "a": "Good Charlotte",
      "t": "Greetings From California",
      "y": 2026,
      "f": "c-good-charlotte-greetings-from-california"
     }
    ]
   }
  ],
  "br": [
   {
    "n": "Hard rock",
    "f": "def-leppard",
    "ar": [
     "Def Leppard",
     "Mötley Crüe",
     "KIX"
    ]
   },
   {
    "n": "Rock psicodélico",
    "f": "grateful-dead",
    "ar": [
     "Grateful Dead",
     "The Flaming Lips",
     "Donovan"
    ]
   },
   {
    "n": "Rock progresivo",
    "f": "genesis",
    "ar": [
     "Genesis",
     "Dream Theater",
     "Porcupine Tree"
    ]
   },
   {
    "n": "Rock alternativo",
    "f": "gorillaz",
    "ar": [
     "Gorillaz",
     "Crowded House",
     "Good Charlotte"
    ]
   },
   {
    "n": "Art rock",
    "f": "peter-gabriel",
    "ar": [
     "Peter Gabriel",
     "Roger Waters",
     "10cc"
    ]
   },
   {
    "n": "New wave",
    "f": "depeche-mode",
    "ar": [
     "Depeche Mode",
     "Elvis Costello",
     "Gary Numan"
    ]
   },
   {
    "n": "Rock and roll",
    "f": "elvis-presley",
    "ar": [
     "Elvis Presley",
     "Bo Diddley",
     "The Everly Brothers"
    ]
   },
   {
    "n": "Post-punk",
    "f": "the-cure",
    "ar": [
     "The Cure",
     "New Order",
     "Cocteau Twins"
    ]
   },
   {
    "n": "Glam rock",
    "f": "slade",
    "ar": [
     "Slade",
     "Queen",
     "David Bowie"
    ]
   },
   {
    "n": "Soft rock",
    "f": "toto",
    "ar": [
     "Toto",
     "Chicago",
     "Bonnie Tyler"
    ]
   },
   {
    "n": "Folk rock",
    "f": "bob-dylan",
    "ar": [
     "Bob Dylan",
     "Joni Mitchell",
     "Livingston Taylor"
    ]
   },
   {
    "n": "Rock latino",
    "f": "santana",
    "ar": [
     "Santana",
     "Shakira"
    ]
   }
  ],
  "kids": [
   "afro rock",
   "anatolian rock",
   "AOR",
   "arena rock",
   "art rock",
   "beat rock",
   "classic rock",
   "dance rock",
   "folk rock",
   "freakbeat",
   "garage rock",
   "glam rock",
   "hard rock",
   "heartland rock",
   "jam band",
   "jazz rock",
   "mainstream rock",
   "manguebeat",
   "math rock",
   "miejski folk",
   "mod",
   "música surf",
   "neo-rockabilly",
   "new wave",
   "noise rock",
   "occult rock",
   "ópera rock",
   "piano rock",
   "pop yeh-yeh",
   "post-punk",
   "post-rock",
   "proto-punk",
   "pub rock",
   "punk blues",
   "rautalanka",
   "reggae rock",
   "rock acústico",
   "rock alternativo",
   "rock and roll",
   "rock andaluz",
   "rock andino",
   "rock cómico",
   "rock cristiano",
   "rock experimental",
   "rock gótico",
   "rock instrumental",
   "rock latino",
   "rock progresivo",
   "rock psicodélico",
   "rock sinfónico",
   "rock sureño",
   "rock urbano",
   "rock urbano mexicano",
   "roots rock",
   "soft rock",
   "sufi rock",
   "swamp rock",
   "visual kei",
   "zolo"
  ],
  "fus": [
   "Country rock",
   "Funk rock",
   "Pop rock",
   "Rap rock",
   "Rock blues",
   "Rock electrónico",
   "Rock industrial"
  ],
  "from": [],
  "near": [],
  "scene": [
   "Suena en",
   "Latina"
  ],
  "tree": [
   {
    "n": "Hard rock",
    "c": 2640,
    "ar": [
     "Def Leppard",
     "Mötley Crüe",
     "Great White"
    ],
    "sub": [
     "Glam metal",
     "Stoner rock"
    ],
    "f": "def-leppard"
   },
   {
    "n": "Rock psicodélico",
    "c": 2506,
    "ar": [
     "Grateful Dead",
     "The Flaming Lips",
     "Donovan"
    ],
    "sub": [
     "Rock espacial",
     "Raga rock"
    ],
    "f": "grateful-dead"
   },
   {
    "n": "Rock alternativo",
    "c": 2218,
    "ar": [
     "Gorillaz",
     "Radiohead",
     "Crowded House"
    ],
    "sub": [
     "Indie rock",
     "Geek rock",
     "Dream pop",
     "Britpop",
     "Emo",
     "Música lo-fi",
     "Grunge",
     "Shoegaze",
     "Post-grunge",
     "Post-britpop"
    ],
    "f": "gorillaz"
   },
   {
    "n": "Rock and roll",
    "c": 1935,
    "ar": [
     "Elvis Presley",
     "Bo Diddley",
     "The Everly Brothers"
    ],
    "sub": [
     "Rockabilly"
    ],
    "f": "elvis-presley"
   },
   {
    "n": "Rock progresivo",
    "c": 1745,
    "ar": [
     "Genesis",
     "Pink Floyd",
     "Dream Theater"
    ],
    "sub": []
   },
   {
    "n": "Rock experimental",
    "c": 998,
    "ar": [
     "Buckethead",
     "Radiohead"
    ],
    "sub": []
   },
   {
    "n": "New wave",
    "c": 930,
    "ar": [
     "Depeche Mode",
     "Elvis Costello",
     "Gary Numan"
    ],
    "sub": []
   },
   {
    "n": "Soft rock",
    "c": 902,
    "ar": [
     "Toto",
     "Chicago",
     "Bonnie Tyler"
    ],
    "sub": []
   },
   {
    "n": "Art rock",
    "c": 836,
    "ar": [
     "Peter Gabriel",
     "Roger Waters",
     "10cc"
    ],
    "sub": []
   },
   {
    "n": "Glam rock",
    "c": 606,
    "ar": [
     "David Bowie",
     "Slade",
     "Queen"
    ],
    "sub": []
   },
   {
    "n": "Post-punk",
    "c": 568,
    "ar": [
     "The Cure",
     "New Order",
     "Cocteau Twins"
    ],
    "sub": [
     "Dance punk",
     "Coldwave"
    ]
   },
   {
    "n": "Post-rock",
    "c": 527,
    "ar": [
     "Bull of Heaven",
     "Vampillia"
    ],
    "sub": []
   },
   {
    "n": "Rock gótico",
    "c": 314,
    "ar": [
     "The Cure",
     "AFI",
     "The Legendary Pink Dots"
    ],
    "sub": []
   },
   {
    "n": "Rock latino",
    "c": 296,
    "ar": [
     "Santana",
     "Shakira"
    ],
    "sub": []
   },
   {
    "n": "Folk rock",
    "c": 237,
    "ar": [
     "Donovan",
     "Joni Mitchell",
     "Bonnie Raitt"
    ],
    "sub": [
     "Rock celta"
    ]
   },
   {
    "n": "Rautalanka",
    "c": 175,
    "ar": [
     "The Shadows"
    ],
    "sub": []
   },
   {
    "n": "Rock instrumental",
    "c": 174,
    "ar": [
     "Fleetwood Mac"
    ],
    "sub": []
   },
   {
    "n": "Rock sureño",
    "c": 156,
    "ar": [
     "The Allman Brothers Band"
    ],
    "sub": []
   },
   {
    "n": "AOR",
    "c": 78,
    "ar": [
     "Styx"
    ],
    "sub": []
   },
   {
    "n": "Música surf",
    "c": 47,
    "ar": [
     "Man or Astro‐Man?"
    ],
    "sub": []
   },
   {
    "n": "Rock cómico",
    "c": 28,
    "ar": [
     "Dread Zeppelin"
    ],
    "sub": []
   },
   {
    "n": "Arena rock",
    "c": 12,
    "ar": [
     "Robert Berry"
    ],
    "sub": []
   },
   {
    "n": "Dance rock",
    "c": 4,
    "ar": [],
    "sub": []
   },
   {
    "n": "Heartland rock",
    "c": 1,
    "ar": [],
    "sub": []
   },
   {
    "n": "Ópera rock",
    "c": 1,
    "ar": [],
    "sub": []
   }
  ],
  "none": [
   "Afro rock",
   "Anatolian rock",
   "Beat rock",
   "Classic rock",
   "Freakbeat",
   "Garage rock",
   "Jam band",
   "Jazz rock",
   "Mainstream rock",
   "Manguebeat",
   "Math rock",
   "Miejski folk",
   "Mod",
   "Neo-rockabilly",
   "Noise rock",
   "Occult rock",
   "Piano rock",
   "Pop yeh-yeh",
   "Proto-punk",
   "Pub rock",
   "Punk blues",
   "Reggae rock",
   "Rock acústico",
   "Rock andaluz",
   "Rock andino",
   "Rock cristiano",
   "Rock sinfónico",
   "Rock urbano",
   "Rock urbano mexicano",
   "Roots rock",
   "Sufi rock",
   "Swamp rock",
   "Visual kei",
   "Zolo"
  ],
  "inf": [
   {
    "n": "Heavy metal",
    "c": 1752,
    "ar": [
     "Queen",
     "Black Sabbath",
     "Bruce Dickinson"
    ],
    "sub": [
     "NWOBHM",
     "Speed metal"
    ]
   },
   {
    "n": "Punk",
    "c": 947,
    "ar": [
     "The Clash",
     "Ramones",
     "AFI"
    ],
    "sub": [
     "Punk rock",
     "Post-hardcore",
     "Anarcopunk",
     "Synthpunk"
    ]
   },
   {
    "n": "Metal progresivo",
    "c": 344,
    "ar": [
     "Dream Theater",
     "Opeth",
     "Porcupine Tree"
    ],
    "sub": []
   },
   {
    "n": "Outlaw country",
    "c": 294,
    "ar": [
     "Waylon Jennings",
     "Johnny Cash"
    ],
    "sub": []
   },
   {
    "n": "Música beat",
    "c": 173,
    "ar": [
     "The Beatles",
     "The Smoke"
    ],
    "sub": [
     "Nederbeat"
    ]
   },
   {
    "n": "Indie folk",
    "c": 96,
    "ar": [
     "Phoebe Bridgers",
     "Bon Iver"
    ],
    "sub": []
   },
   {
    "n": "Soul psicodélico",
    "c": 25,
    "ar": [
     "Frank Ocean"
    ],
    "sub": []
   },
   {
    "n": "Dark wave",
    "c": 25,
    "ar": [
     "Depeche Mode"
    ],
    "sub": [
     "Ethereal wave"
    ]
   }
  ],
  "full": [
   {
    "n": "Hard rock",
    "al": 2640,
    "ar": 130,
    "c": [
     {
      "n": "Glam metal",
      "al": 463,
      "ar": 28,
      "c": [
       {
        "n": "Sleaze rock",
        "al": 1,
        "ar": 1,
        "c": []
       }
      ]
     },
     {
      "n": "Stoner rock",
      "al": 2,
      "ar": 0,
      "c": [
       {
        "n": "Desert rock",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     },
     {
      "n": "Rock kapak",
      "al": 0,
      "ar": 0,
      "c": [
       {
        "n": "Rock jiwang",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     }
    ]
   },
   {
    "n": "Rock psicodélico",
    "al": 2506,
    "ar": 22,
    "c": [
     {
      "n": "Rock espacial",
      "al": 96,
      "ar": 3,
      "c": []
     },
     {
      "n": "Raga rock",
      "al": 1,
      "ar": 0,
      "c": []
     },
     {
      "n": "Rock ácido",
      "al": 0,
      "ar": 1,
      "c": []
     },
     {
      "n": "Escena de Canterbury",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Heavy psych",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Zamrock",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Rock alternativo",
    "al": 2218,
    "ar": 70,
    "c": [
     {
      "n": "Indie rock",
      "al": 446,
      "ar": 22,
      "c": [
       {
        "n": "Noise pop",
        "al": 3,
        "ar": 0,
        "c": []
       },
       {
        "n": "Slowcore",
        "al": 0,
        "ar": 1,
        "c": []
       },
       {
        "n": "Dunedin sound",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Hamburger schule",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Indie surf",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Slacker rock",
        "al": 0,
        "ar": 0,
        "c": [
         {
          "n": "Shitgaze",
          "al": 0,
          "ar": 0,
          "c": []
         }
        ]
       }
      ]
     },
     {
      "n": "Geek rock",
      "al": 128,
      "ar": 1,
      "c": []
     },
     {
      "n": "Dream pop",
      "al": 75,
      "ar": 5,
      "c": []
     },
     {
      "n": "Britpop",
      "al": 65,
      "ar": 1,
      "c": []
     },
     {
      "n": "Emo",
      "al": 54,
      "ar": 4,
      "c": [
       {
        "n": "Emocore",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Midwest emo",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     },
     {
      "n": "Música lo-fi",
      "al": 53,
      "ar": 1,
      "c": []
     },
     {
      "n": "Grunge",
      "al": 40,
      "ar": 4,
      "c": []
     },
     {
      "n": "Shoegaze",
      "al": 7,
      "ar": 2,
      "c": []
     },
     {
      "n": "Post-grunge",
      "al": 2,
      "ar": 0,
      "c": []
     },
     {
      "n": "Post-britpop",
      "al": 1,
      "ar": 0,
      "c": []
     },
     {
      "n": "Grebo",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "J-rock",
      "al": 0,
      "ar": 0,
      "c": [
       {
        "n": "Yakousei",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     }
    ]
   },
   {
    "n": "Rock and roll",
    "al": 1935,
    "ar": 17,
    "c": [
     {
      "n": "Rockabilly",
      "al": 1467,
      "ar": 5,
      "c": []
     },
     {
      "n": "Indorock",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Rockaballad",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Rock progresivo",
    "al": 1745,
    "ar": 35,
    "c": [
     {
      "n": "Rock neoprogresivo",
      "al": 0,
      "ar": 1,
      "c": []
     },
     {
      "n": "Avant-prog",
      "al": 0,
      "ar": 0,
      "c": [
       {
        "n": "Zeuhl",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     },
     {
      "n": "Brutal prog",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Crossover prog",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Symphonic prog",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Rock experimental",
    "al": 998,
    "ar": 8,
    "c": [
     {
      "n": "Krautrock",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "No wave",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "New wave",
    "al": 930,
    "ar": 19,
    "c": [
     {
      "n": "Neue deutsche welle",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "New romantic",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Soft rock",
    "al": 902,
    "ar": 10,
    "c": [
     {
      "n": "Yacht rock",
      "al": 0,
      "ar": 1,
      "c": []
     }
    ]
   },
   {
    "n": "Art rock",
    "al": 836,
    "ar": 19,
    "c": []
   },
   {
    "n": "Glam rock",
    "al": 606,
    "ar": 8,
    "c": []
   },
   {
    "n": "Post-punk",
    "al": 568,
    "ar": 7,
    "c": [
     {
      "n": "Coldwave",
      "al": 1,
      "ar": 0,
      "c": []
     },
     {
      "n": "Dance punk",
      "al": 1,
      "ar": 0,
      "c": [
       {
        "n": "Dance-punk revival",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     },
     {
      "n": "Post punk revival",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Post-rock",
    "al": 527,
    "ar": 2,
    "c": []
   },
   {
    "n": "Rock gótico",
    "al": 314,
    "ar": 5,
    "c": []
   },
   {
    "n": "Rock latino",
    "al": 296,
    "ar": 2,
    "c": []
   },
   {
    "n": "Folk rock",
    "al": 237,
    "ar": 9,
    "c": [
     {
      "n": "Rock celta",
      "al": 1,
      "ar": 0,
      "c": []
     },
     {
      "n": "British folk rock",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Folk rock medieval",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Phleng phuea chiwit",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Rock rural",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Rautalanka",
    "al": 175,
    "ar": 1,
    "c": []
   },
   {
    "n": "Rock instrumental",
    "al": 174,
    "ar": 3,
    "c": []
   },
   {
    "n": "Rock sureño",
    "al": 156,
    "ar": 3,
    "c": []
   },
   {
    "n": "AOR",
    "al": 78,
    "ar": 1,
    "c": []
   },
   {
    "n": "Música surf",
    "al": 47,
    "ar": 1,
    "c": [
     {
      "n": "Hot rod music",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Surf rock",
      "al": 0,
      "ar": 0,
      "c": [
       {
        "n": "Eleki",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     },
     {
      "n": "Vocal surf",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Rock cómico",
    "al": 28,
    "ar": 1,
    "c": []
   },
   {
    "n": "Arena rock",
    "al": 12,
    "ar": 3,
    "c": []
   },
   {
    "n": "Dance rock",
    "al": 4,
    "ar": 1,
    "c": []
   },
   {
    "n": "Heartland rock",
    "al": 1,
    "ar": 0,
    "c": []
   },
   {
    "n": "Ópera rock",
    "al": 1,
    "ar": 0,
    "c": []
   },
   {
    "n": "Classic rock",
    "al": 0,
    "ar": 5,
    "c": []
   },
   {
    "n": "Jazz rock",
    "al": 0,
    "ar": 1,
    "c": []
   },
   {
    "n": "Noise rock",
    "al": 0,
    "ar": 1,
    "c": [
     {
      "n": "Pigfuck",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Proto-punk",
    "al": 0,
    "ar": 1,
    "c": []
   },
   {
    "n": "Rock cristiano",
    "al": 0,
    "ar": 1,
    "c": [
     {
      "n": "Xian psych",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Rock sinfónico",
    "al": 0,
    "ar": 1,
    "c": []
   },
   {
    "n": "Afro rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Anatolian rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Beat rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Freakbeat",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Garage rock",
    "al": 0,
    "ar": 0,
    "c": [
     {
      "n": "Frat rock",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Garage psych",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Garage rock revival",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Jam band",
    "al": 0,
    "ar": 0,
    "c": [
     {
      "n": "Livetronica",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Mainstream rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Manguebeat",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Math rock",
    "al": 0,
    "ar": 0,
    "c": [
     {
      "n": "Math pop",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Miejski folk",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Mod",
    "al": 0,
    "ar": 0,
    "c": [
     {
      "n": "Mod revival",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Neo-rockabilly",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Occult rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Piano rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Pop yeh-yeh",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Pub rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Punk blues",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Reggae rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Rock acústico",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Rock andaluz",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Rock andino",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Rock urbano",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Rock urbano mexicano",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Roots rock",
    "al": 0,
    "ar": 0,
    "c": [
     {
      "n": "Tex-mex",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Sufi rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Swamp rock",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Visual kei",
    "al": 0,
    "ar": 0,
    "c": [
     {
      "n": "Loud kei",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Soft visual",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Zolo",
    "al": 0,
    "ar": 0,
    "c": []
   }
  ],
  "size": 131,
  "live": 55,
  "roots": []
 },
 "k-pop": {
  "n": "K-pop",
  "total": 125,
  "studio": 7,
  "artists": 9,
  "desc": "Música popular proveniente de Corea del Sur.",
  "about": [
   "El k-pop (en hangul, 케이팝; romanización revisada, keipap; abreviatura de Korean popular music, en inglés o «música popular coreana» en español) es un género musical originario de Corea del Sur que combina una amplia variedad de elementos audiovisuales. En Corea se utiliza el término para abarcar toda la música popular, pero fuera del país suele referirse de manera más específica al pop surcoreano moderno, que incluye dance pop, baladas, música electrónica, rock, metal, hip hop y R&B.",
   "El origen del K-pop moderno se sitúa en 1992 con el debut del grupo Seo Taiji and Boys, cuya propuesta musical fusionó por primera vez el pop coreano con ritmos occidentales como el hip-hop, el rap y el techno. El impacto de este grupo rompió los esquemas de la televisión de la época y transformó los hábitos de consumo musical en Corea del Sur, lo que impulsó la fundación de las primeras grandes agencias de entretenimiento y el posterior desarrollo del sistema de formación de artistas (\"idols\") que caracteriza a la industria actual.",
   "La expansión global de la cultura pop coreana permitió a Corea del Sur posicionarse en los mercados internacionales del entretenimiento. El uso de redes sociales y de plataformas como YouTube facilitó la llegada de este género a audiencias masivas y aceleró su difusión mundial. Durante el siglo XXI, el mercado musical de este género creció de manera estable; en el primer semestre de 2012, generó cerca de 3.4 mil millones de dólares, y la revista Time lo describió como «la mayor exportación de Corea del Sur».",
   "A finales de los años noventa el pop coreano ganó popularidad en Asia Oriental y, con el cambio de siglo, entró en el mercado japonés. Hacia finales de la década de 2000, se convirtió en una subcultura entre adolescentes y jóvenes de Asia Oriental y el Sudeste Asiático. En la actualidad la llamada «ola coreana» extiende el K-pop a regiones como América Latina, India, el norte de África, Oriente Medio, Europa Oriental y varios países occidentales."
  ],
  "url": "https://es.wikipedia.org/wiki/K-pop",
  "ar": [
   {
    "n": "JENNIE",
    "f": "jennie",
    "au": "티비텐 TV10",
    "l": "CC BY 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:Jennie_2026_GDA_1.jpg"
   },
   {
    "n": "j‐hope",
    "f": "j-hope",
    "au": "TV10",
    "l": "CC BY 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:J-Hope_at_W_Korea_Breast_Cancer_Campaign,_15_October_2025.png"
   },
   {
    "n": "KISS OF LIFE",
    "f": "kiss-of-life",
    "au": "https://www.youtube.com/@_TV10",
    "l": "CC BY 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:KISS_OF_LIFE_at_Music_Bank_(4K)_20240705_01.png"
   },
   {
    "n": "BTS",
    "f": "bts",
    "au": "The White House",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:BTS_during_a_White_House_press_conference_May_31,_2022_(cropped).jpg"
   },
   {
    "n": "FIFTY FIFTY",
    "f": "fifty-fifty",
    "au": "K-POPIT 케이팝잇",
    "l": "CC BY 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:20240920_FIFTY_FIFTY_Showcase_Love_Tune.jpg"
   },
   {
    "n": "Jessi",
    "f": "jessi",
    "au": "SBS Radio",
    "l": "CC BY 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:Jessi_(%EC%A0%9C%EC%8B%9C)_in_October_2023.png"
   }
  ],
  "start": [],
  "dec": [
   {
    "d": 2000,
    "n": 6,
    "e": 3,
    "al": [
     {
      "a": "J-Walk",
      "t": "Someday",
      "y": 2002,
      "f": "c-j-walk-someday"
     }
    ]
   },
   {
    "d": 2010,
    "n": 39,
    "e": 1,
    "al": [
     {
      "a": "ZUNO",
      "t": "STYLE",
      "y": 2012,
      "f": "c-zuno-style"
     }
    ]
   },
   {
    "d": 2020,
    "n": 79,
    "e": 2,
    "al": [
     {
      "a": "j‐hope",
      "t": "Jack in the Box",
      "y": 2022,
      "f": "c-j-hope-jack-in-the-box"
     },
     {
      "a": "JENNIE",
      "t": "Ruby",
      "y": 2025,
      "f": "c-jennie-ruby"
     }
    ]
   }
  ],
  "br": [],
  "kids": [],
  "fus": [],
  "from": [
   "Pop"
  ],
  "near": [
   "R&B contemporáneo",
   "Dance pop",
   "Hip hop"
  ],
  "scene": [
   "Escena",
   "K-pop y Corea"
  ]
 },
 "punk": {
  "n": "Punk",
  "desc": "Rock rápido, corto y sin adornos, nacido a mediados de los setenta en Nueva York y Londres.",
  "about": null,
  "ar": [
   {
    "n": "The Clash",
    "f": "the-clash",
    "au": "UCLA Library Special Collections",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:The_Clash_in_San_Diego,_1982_(cropped).jpg"
   },
   {
    "n": "Ramones",
    "f": "ramones",
    "au": "Helge Øverås",
    "l": "CC BY 2.5",
    "s": "https://commons.wikimedia.org/wiki/File:Ramones_30081980_10_800.jpg"
   },
   {
    "n": "My Chemical Romance",
    "f": "my-chemical-romance",
    "au": "Mint13green",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:MCR820_(cropped).jpg"
   },
   {
    "n": "AFI",
    "f": "afi",
    "au": "SomewhatDamaged2",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:AFI_in_concert,_July_2006.jpg"
   },
   {
    "n": "Elvis Costello",
    "f": "elvis-costello",
    "au": "Robman94",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:Elvis_Costello_2012.JPG"
   },
   {
    "n": "Napalm Death",
    "f": "napalm-death",
    "au": "Selbymay",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:HF2022NapalmDeath_3.jpg"
   },
   {
    "n": "Poison Girls",
    "f": "poison-girls",
    "au": "Graham Burnett at English Wikipedia",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:Poisongirls.jpg"
   },
   {
    "n": "Von Spar",
    "f": "von-spar",
    "au": "S. Bollmann",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:Von_Spar_Melt!_2015_02.jpg"
   }
  ],
  "br": [],
  "tree": [
   {
    "n": "Punk rock",
    "c": 851,
    "ar": [
     "The Clash",
     "Ramones",
     "Elvis Costello"
    ],
    "sub": [
     "Hardcore punk",
     "Pop punk"
    ],
    "f": "the-clash"
   },
   {
    "n": "Post-hardcore",
    "c": 89,
    "ar": [
     "My Chemical Romance",
     "Poison the Well"
    ],
    "sub": [
     "Emo"
    ],
    "f": "my-chemical-romance"
   },
   {
    "n": "Anarcopunk",
    "c": 19,
    "ar": [
     "Poison Girls"
    ],
    "sub": [],
    "f": "poison-girls"
   },
   {
    "n": "Synthpunk",
    "c": 13,
    "ar": [
     "Von Spar"
    ],
    "sub": [],
    "f": "von-spar"
   }
  ],
  "none": [
   "Alternative punk",
   "Art punk",
   "Cowpunk",
   "Folk punk"
  ],
  "inf": [
   {
    "n": "New wave",
    "c": 930,
    "ar": [
     "Elvis Costello",
     "Gary Numan",
     "Depeche Mode"
    ],
    "sub": []
   },
   {
    "n": "Post-punk",
    "c": 568,
    "ar": [
     "The Cure",
     "New Order",
     "Cocteau Twins"
    ],
    "sub": [
     "Dance punk",
     "Coldwave"
    ]
   },
   {
    "n": "Thrash metal",
    "c": 697,
    "ar": [
     "Metallica",
     "Stormtroopers of Death"
    ],
    "sub": []
   },
   {
    "n": "Grindcore",
    "c": 82,
    "ar": [
     "Napalm Death"
    ],
    "sub": []
   }
  ],
  "fus": [],
  "start": [],
  "studio6": [
   {
    "a": "Elvis Costello",
    "t": "This Year’s Model",
    "y": 1978,
    "f": "c-elvis-costello-this-year-s-model"
   },
   {
    "a": "Poison Idea",
    "t": "Kings of Punk",
    "y": 1986,
    "f": "c-poison-idea-kings-of-punk"
   },
   {
    "a": "Napalm Death",
    "t": "Scum",
    "y": 1987,
    "f": "c-napalm-death-scum"
   },
   {
    "a": "AFI",
    "t": "Answer That and Stay Fashionable",
    "y": 1995,
    "f": "c-afi-answer-that-and-stay-fashionable"
   },
   {
    "a": "My Chemical Romance",
    "t": "Three Cheers for Sweet Revenge",
    "y": 2004,
    "f": "c-my-chemical-romance-three-cheers-for-sweet-revenge"
   },
   {
    "a": "Good Charlotte",
    "t": "Good Morning Revival",
    "y": 2007,
    "f": "c-good-charlotte-good-morning-revival"
   }
  ],
  "dec": [],
  "from": [
   "Proto-punk",
   "Neo-rockabilly",
   "Garage rock"
  ],
  "near": [],
  "scene": null,
  "full": [
   {
    "n": "Punk rock",
    "al": 851,
    "ar": 29,
    "c": [
     {
      "n": "Hardcore punk",
      "al": 269,
      "ar": 9,
      "c": [
       {
        "n": "Beatdown hardcore",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Burning spirits",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Crust punk",
        "al": 0,
        "ar": 0,
        "c": [
         {
          "n": "Blackened crust",
          "al": 0,
          "ar": 0,
          "c": []
         },
         {
          "n": "Neocrust",
          "al": 0,
          "ar": 0,
          "c": []
         },
         {
          "n": "Stenchcore",
          "al": 0,
          "ar": 0,
          "c": []
         }
        ]
       },
       {
        "n": "D-beat",
        "al": 0,
        "ar": 0,
        "c": [
         {
          "n": "Raw punk",
          "al": 0,
          "ar": 0,
          "c": []
         }
        ]
       },
       {
        "n": "Hardcore cristiano",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Hardcore melódico",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Noisecore",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Powerviolence",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Sass",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Street punk",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Thrashcore",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Tough guy hardcore",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Uk82",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     },
     {
      "n": "Pop punk",
      "al": 106,
      "ar": 5,
      "c": [
       {
        "n": "Easycore",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Neon pop punk",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Seishun punk",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     },
     {
      "n": "Horror punk",
      "al": 0,
      "ar": 1,
      "c": []
     },
     {
      "n": "Skate punk",
      "al": 0,
      "ar": 1,
      "c": []
     },
     {
      "n": "Deathrock",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Gypsy punk",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Könsrock",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Oi",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Queercore",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Riot grrrl",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Surf punk",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Viking rock",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   },
   {
    "n": "Post-hardcore",
    "al": 89,
    "ar": 6,
    "c": [
     {
      "n": "Emo",
      "al": 54,
      "ar": 4,
      "c": [
       {
        "n": "Emocore",
        "al": 0,
        "ar": 0,
        "c": []
       },
       {
        "n": "Midwest emo",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     },
     {
      "n": "Emocore",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Nintendocore",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Pop screamo",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Progressive post-hardcore",
      "al": 0,
      "ar": 0,
      "c": [
       {
        "n": "Swancore",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     },
     {
      "n": "Screamo",
      "al": 0,
      "ar": 0,
      "c": [
       {
        "n": "Emoviolence",
        "al": 0,
        "ar": 0,
        "c": []
       }
      ]
     }
    ]
   },
   {
    "n": "Anarcopunk",
    "al": 19,
    "ar": 1,
    "c": []
   },
   {
    "n": "Synthpunk",
    "al": 13,
    "ar": 1,
    "c": []
   },
   {
    "n": "Alternative punk",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Art punk",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Cowpunk",
    "al": 0,
    "ar": 0,
    "c": []
   },
   {
    "n": "Folk punk",
    "al": 0,
    "ar": 0,
    "c": [
     {
      "n": "Celtic punk",
      "al": 0,
      "ar": 0,
      "c": []
     },
     {
      "n": "Rustic stomp",
      "al": 0,
      "ar": 0,
      "c": []
     }
    ]
   }
  ],
  "size": 51,
  "live": 9,
  "roots": [
   "Proto-punk",
   "Neo-rockabilly",
   "Garage rock"
  ]
 }
};
const PHOTOS = {
 "The Rolling Stones": {
  "n": "The Rolling Stones",
  "f": "the-rolling-stones",
  "au": "Jim Pietryga",
  "l": "CC BY-SA 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:The_Rolling_Stones_Summerfest_in_Milwaukee_-_2015.jpg"
 },
 "Queen": {
  "n": "Queen",
  "f": "queen",
  "au": "Koh Hasebe; Distributed by Elektra Records",
  "l": "Public domain",
  "s": "https://commons.wikimedia.org/wiki/File:Queen_A_Night_At_The_Opera_(1975_Elektra_publicity_photo_02).jpg"
 },
 "David Bowie": {
  "n": "David Bowie",
  "f": "david-bowie",
  "au": "Adam Bielawski",
  "l": "CC BY-SA 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:David-Bowie_Chicago_2002-08-08_photoby_Adam-Bielawski-cropped.jpg"
 },
 "Pink Floyd": {
  "n": "Pink Floyd",
  "f": "pink-floyd",
  "au": "Capitol Records",
  "l": "Public domain",
  "s": "https://commons.wikimedia.org/wiki/File:Pink_Floyd,_1971_(HQ).jpg"
 },
 "Radiohead": {
  "n": "Radiohead",
  "f": "radiohead",
  "au": "Raph_PH",
  "l": "CC BY 4.0",
  "s": "https://commons.wikimedia.org/wiki/File:RadioheadO2211125_composite.jpg"
 },
 "Joni Mitchell": {
  "n": "Joni Mitchell",
  "f": "joni-mitchell",
  "au": "Library of Congress Life",
  "l": "CC0",
  "s": "https://commons.wikimedia.org/wiki/File:Joni_Mitchell_2021_Kennedy_Center_Honors_(cropped).jpg"
 },
 "The Beatles": {
  "n": "The Beatles",
  "f": "the-beatles",
  "au": "Bo Trenter",
  "l": "Public domain",
  "s": "https://commons.wikimedia.org/wiki/File:Beatles_Trenter_1963.jpg"
 },
 "Led Zeppelin": {
  "n": "Led Zeppelin",
  "f": "led-zeppelin",
  "au": "Unknown authorUnknown author",
  "l": "Public domain",
  "s": "https://commons.wikimedia.org/wiki/File:Led_zeppelin_revista_pelo_1971.jpg"
 },
 "JENNIE": {
  "n": "JENNIE",
  "f": "jennie",
  "au": "티비텐 TV10",
  "l": "CC BY 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:Jennie_2026_GDA_1.jpg"
 },
 "j‐hope": {
  "n": "j‐hope",
  "f": "j-hope",
  "au": "TV10",
  "l": "CC BY 4.0",
  "s": "https://commons.wikimedia.org/wiki/File:J-Hope_at_W_Korea_Breast_Cancer_Campaign,_15_October_2025.png"
 },
 "KISS OF LIFE": {
  "n": "KISS OF LIFE",
  "f": "kiss-of-life",
  "au": "https://www.youtube.com/@_TV10",
  "l": "CC BY 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:KISS_OF_LIFE_at_Music_Bank_(4K)_20240705_01.png"
 },
 "BTS": {
  "n": "BTS",
  "f": "bts",
  "au": "The White House",
  "l": "Public domain",
  "s": "https://commons.wikimedia.org/wiki/File:BTS_during_a_White_House_press_conference_May_31,_2022_(cropped).jpg"
 },
 "FIFTY FIFTY": {
  "n": "FIFTY FIFTY",
  "f": "fifty-fifty",
  "au": "K-POPIT 케이팝잇",
  "l": "CC BY 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:20240920_FIFTY_FIFTY_Showcase_Love_Tune.jpg"
 },
 "Jessi": {
  "n": "Jessi",
  "f": "jessi",
  "au": "SBS Radio",
  "l": "CC BY 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:Jessi_(%EC%A0%9C%EC%8B%9C)_in_October_2023.png"
 },
 "Def Leppard": {
  "n": "Def Leppard",
  "f": "def-leppard",
  "au": "wikipedia user Weatherman90",
  "l": "CC BY-SA 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:DefLeppard1.JPG"
 },
 "Grateful Dead": {
  "n": "Grateful Dead",
  "f": "grateful-dead",
  "au": "Herb Greene",
  "l": "Public domain",
  "s": "https://commons.wikimedia.org/wiki/File:Grateful_Dead_(1970).png"
 },
 "Genesis": {
  "n": "Genesis",
  "f": "genesis",
  "au": "Andrew Bossi",
  "l": "CC BY-SA 2.5",
  "s": "https://commons.wikimedia.org/wiki/File:2180_-_Pittsburgh_-_Mellon_Arena_-_Genesis_-_The_Carpet_Crawlers.JPG"
 },
 "Gorillaz": {
  "n": "Gorillaz",
  "f": "gorillaz",
  "au": "Drew de F Fawkes",
  "l": "CC BY 2.0",
  "s": "https://commons.wikimedia.org/wiki/File:Gorillaz,_Brixton_Academy,_London_(34377484273).jpg"
 },
 "Peter Gabriel": {
  "n": "Peter Gabriel",
  "f": "peter-gabriel",
  "au": "MerleEllaPatsy",
  "l": "CC BY-SA 4.0",
  "s": "https://commons.wikimedia.org/wiki/File:Peter_Gabriel,_Denver_2023.jpg"
 },
 "Depeche Mode": {
  "n": "Depeche Mode",
  "f": "depeche-mode",
  "au": "Brianhphoto",
  "l": "CC BY-SA 4.0",
  "s": "https://commons.wikimedia.org/wiki/File:Depeche_mode_in_portland_Nov_2023.jpg"
 },
 "Elvis Presley": {
  "n": "Elvis Presley",
  "f": "elvis-presley",
  "au": "MGM",
  "l": "Public domain",
  "s": "https://commons.wikimedia.org/wiki/File:Elvis_Presley_Publicity_Photo_for_The_Trouble_with_Girls_1968.jpg"
 },
 "The Cure": {
  "n": "The Cure",
  "f": "the-cure",
  "au": "momento mori from Kuala Lumpur, Malaysia",
  "l": "CC BY 2.0",
  "s": "https://commons.wikimedia.org/wiki/File:The_Cure_Live_in_Singapore_2-_1st_August_2007.jpg"
 },
 "Slade": {
  "n": "Slade",
  "f": "slade",
  "au": "Helge Øverås",
  "l": "CC BY 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:Slade_18041977_01_400.jpg"
 },
 "Toto": {
  "n": "Toto",
  "f": "toto",
  "au": "Maltesen",
  "l": "CC BY-SA 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:TOTO_live_2010_in_Copenhagen_in_KB_Hallen.JPG"
 },
 "Bob Dylan": {
  "n": "Bob Dylan",
  "f": "bob-dylan",
  "au": "Raph_PH",
  "l": "CC BY 2.0",
  "s": "https://commons.wikimedia.org/wiki/File:DylanYoungKilkenny140719v2_(50_of_52)_(52246124397)_(cropped).jpg"
 },
 "Santana": {
  "n": "Santana",
  "f": "santana",
  "au": "Columbia Records",
  "l": "Public domain",
  "s": "https://commons.wikimedia.org/wiki/File:Santana_(1971).png"
 },
 "The Clash": {
  "n": "The Clash",
  "f": "the-clash",
  "au": "UCLA Library Special Collections",
  "l": "CC BY 2.0",
  "s": "https://commons.wikimedia.org/wiki/File:The_Clash_in_San_Diego,_1982_(cropped).jpg"
 },
 "Ramones": {
  "n": "Ramones",
  "f": "ramones",
  "au": "Helge Øverås",
  "l": "CC BY 2.5",
  "s": "https://commons.wikimedia.org/wiki/File:Ramones_30081980_10_800.jpg"
 },
 "My Chemical Romance": {
  "n": "My Chemical Romance",
  "f": "my-chemical-romance",
  "au": "Mint13green",
  "l": "CC BY-SA 4.0",
  "s": "https://commons.wikimedia.org/wiki/File:MCR820_(cropped).jpg"
 },
 "AFI": {
  "n": "AFI",
  "f": "afi",
  "au": "SomewhatDamaged2",
  "l": "CC BY 2.0",
  "s": "https://commons.wikimedia.org/wiki/File:AFI_in_concert,_July_2006.jpg"
 },
 "Elvis Costello": {
  "n": "Elvis Costello",
  "f": "elvis-costello",
  "au": "Robman94",
  "l": "CC BY-SA 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:Elvis_Costello_2012.JPG"
 },
 "Napalm Death": {
  "n": "Napalm Death",
  "f": "napalm-death",
  "au": "Selbymay",
  "l": "CC BY-SA 4.0",
  "s": "https://commons.wikimedia.org/wiki/File:HF2022NapalmDeath_3.jpg"
 },
 "Poison Girls": {
  "n": "Poison Girls",
  "f": "poison-girls",
  "au": "Graham Burnett at English Wikipedia",
  "l": "CC BY-SA 3.0",
  "s": "https://commons.wikimedia.org/wiki/File:Poisongirls.jpg"
 },
 "Von Spar": {
  "n": "Von Spar",
  "f": "von-spar",
  "au": "S. Bollmann",
  "l": "CC BY-SA 4.0",
  "s": "https://commons.wikimedia.org/wiki/File:Von_Spar_Melt!_2015_02.jpg"
 }
};
