// Datos leídos de la base de scratch el 26-12-2026. Fotos: Wikimedia Commons; carátulas: Cover Art Archive.
const DATA = [
 {
  "k": "rock",
  "n": "Rock",
  "g": "Hard rock, rock alternativo, rock progresivo",
  "scene": false,
  "ar": [
   {
    "n": "The Rolling Stones",
    "f": "the-rolling-stones",
    "au": "Jim Pietryga",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:The_Rolling_Stones_Summerfest_in_Milwaukee_-_2015.jpg"
   },
   {
    "n": "David Bowie",
    "f": "david-bowie",
    "au": "Adam Bielawski",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:David-Bowie_Chicago_2002-08-08_photoby_Adam-Bielawski-cropped.jpg"
   },
   {
    "n": "Elvis Presley",
    "f": "elvis-presley",
    "au": "MGM",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Elvis_Presley_Publicity_Photo_for_The_Trouble_with_Girls_1968.jpg"
   },
   {
    "n": "The Beatles",
    "f": "the-beatles",
    "au": "Bo Trenter",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Beatles_Trenter_1963.jpg"
   }
  ],
  "cv": [
   {
    "f": "c-rock-0",
    "a": "The Rolling Stones",
    "t": "Hackney Diamonds",
    "y": 2023
   },
   {
    "f": "c-rock-1",
    "a": "David Bowie",
    "t": "Hunky Dory",
    "y": 1971
   },
   {
    "f": "c-rock-2",
    "a": "Elvis Presley",
    "t": "Baz Luhrmann’s Epic: Elvis Presley in Concert - Original Motion Picture Soundtrack",
    "y": 2026
   },
   {
    "f": "c-rock-3",
    "a": "The Beatles",
    "t": "Däahl Descend",
    "y": 2026
   }
  ]
 },
 {
  "k": "metal",
  "n": "Metal",
  "g": "Heavy metal, metal progresivo, death metal",
  "scene": false,
  "ar": [
   {
    "n": "Black Sabbath",
    "f": "black-sabbath",
    "au": "Warner Bros. Records",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Black_Sabbath_(1970).png"
   },
   {
    "n": "Metallica",
    "f": "metallica",
    "au": "Library of Congress Life",
    "l": "CC0",
    "s": "https://commons.wikimedia.org/wiki/File:Metallica_March_2024.jpg"
   },
   {
    "n": "Opeth",
    "f": "opeth",
    "au": "Grywnn",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:Opeth_@_Rock_Hard_Festival_2017_201.jpg"
   }
  ],
  "cv": [
   {
    "f": "c-metal-0",
    "a": "Black Sabbath",
    "t": "Born Again",
    "y": 1983
   },
   {
    "f": "c-metal-1",
    "a": "Metallica",
    "t": "Ride the Lightning",
    "y": 1984
   },
   {
    "f": "c-metal-2",
    "a": "Opeth",
    "t": "In Cauda Venenum",
    "y": 2019
   },
   {
    "f": "c-metal-3",
    "a": "Iron Maiden",
    "t": "Brave New World",
    "y": 2000
   }
  ]
 },
 {
  "k": "punk",
  "n": "Punk y hardcore",
  "g": "Punk rock, hardcore punk, emo",
  "scene": false,
  "ar": [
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
    "n": "Napalm Death",
    "f": "napalm-death",
    "au": "Selbymay",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:HF2022NapalmDeath_3.jpg"
   },
   {
    "n": "Good Charlotte",
    "f": "good-charlotte",
    "au": "Alfred Nitsch",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:2017_Nova_Rock_Good_Charlotte_(cropped).jpg"
   }
  ],
  "cv": [
   {
    "f": "c-punk-0",
    "a": "My Chemical Romance",
    "t": "Three Cheers for Sweet Revenge",
    "y": 2004
   },
   {
    "f": "c-punk-1",
    "a": "AFI",
    "t": "Answer That and Stay Fashionable",
    "y": 1995
   },
   {
    "f": "c-punk-2",
    "a": "Napalm Death",
    "t": "Apex Predator – Easy Meat",
    "y": 2015
   },
   {
    "f": "c-punk-3",
    "a": "Good Charlotte",
    "t": "Youth Authority",
    "y": 2016
   }
  ]
 },
 {
  "k": "pop",
  "n": "Pop",
  "g": "Pop rock, synth-pop, dance pop",
  "scene": false,
  "ar": [
   {
    "n": "Sabrina Carpenter",
    "f": "sabrina-carpenter",
    "au": "Raph_PH",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Sabrina_Carpenter_-_O2_Arena_2025_-_086_(cropped_2).jpg"
   },
   {
    "n": "Taylor Swift",
    "f": "taylor-swift",
    "au": "iHeartRadioCA",
    "l": "CC BY 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:Taylor_Swift_at_the_2023_MTV_Video_Music_Awards_(3).png"
   },
   {
    "n": "Diana Ross",
    "f": "diana-ross",
    "au": "Raph_PH",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:DRossLongleat010722_(9_of_43)_(52189231585)_(cropped).jpg"
   },
   {
    "n": "Pet Shop Boys",
    "f": "pet-shop-boys",
    "au": "Jørgen Hans Maltesen",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:Pet_Shop_Boys_live_i_Tivoli.JPG"
   }
  ],
  "cv": [
   {
    "f": "c-pop-0",
    "a": "Taylor Swift",
    "t": "1989",
    "y": 2014
   },
   {
    "f": "c-pop-1",
    "a": "Sabrina Carpenter",
    "t": "Eyes Wide Open",
    "y": 2015
   },
   {
    "f": "c-pop-2",
    "a": "Pet Shop Boys",
    "t": "Actually",
    "y": 1987
   },
   {
    "f": "c-pop-3",
    "a": "Lana Del Rey",
    "t": "Lana Del Ray",
    "y": 2008
   }
  ]
 },
 {
  "k": "electronic",
  "n": "Electrónica",
  "g": "House, trip hop, disco",
  "scene": false,
  "ar": [
   {
    "n": "FKA twigs",
    "f": "fka-twigs",
    "au": "Foraggio Photographic from Sydney, Australia Foraggio Photographic on Instagram",
    "l": "CC BY-SA 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:FKA_twigs_(16391770926)_(cropped).jpg"
   },
   {
    "n": "Moby",
    "f": "moby",
    "au": "Justin Higuchi from Los Angeles, CA, USA",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Moby_12_17_2018_-16_(31743191557).jpg"
   },
   {
    "n": "Four Tet",
    "f": "four-tet",
    "au": "Chris Pimlott",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:Four_Tet_2004-04-04_(cropped).jpg"
   },
   {
    "n": "KAYTRANADA",
    "f": "kaytranada",
    "au": "The Come Up Show",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Kaytranada_2016_September_(2).jpg"
   }
  ],
  "cv": [
   {
    "f": "c-electronic-0",
    "a": "FKA twigs",
    "t": "EUSEXUA",
    "y": 2025
   },
   {
    "f": "c-electronic-2",
    "a": "KAYTRANADA",
    "t": "BUBBA",
    "y": 2019
   },
   {
    "f": "c-electronic-3",
    "a": "Babes Wodumo",
    "t": "Gqom Queen, Vol. 1",
    "y": 2016
   },
   {
    "f": "c-electronic-4",
    "a": "j‐hope",
    "t": "Jack in the Box",
    "y": 2022
   }
  ]
 },
 {
  "k": "hip-hop",
  "n": "Hip hop",
  "g": "Gangsta rap, trap, pop rap",
  "scene": false,
  "ar": [
   {
    "n": "Kendrick Lamar",
    "f": "kendrick-lamar",
    "au": "Fuzheado",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:Pulitzer2018-portraits-kendrick-lamar.jpg"
   },
   {
    "n": "Snoop Dogg",
    "f": "snoop-dogg",
    "au": "Bruce Baker from Sydney, Australia",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Snoop_Dogg_2023_(53775197331)_(cropped)_(cropped).jpg"
   },
   {
    "n": "Killer Mike",
    "f": "killer-mike",
    "au": "The Circus on SHOWTIME",
    "l": "CC BY 2.5",
    "s": "https://commons.wikimedia.org/wiki/File:Killer_Mike_The_Circus_2017.png"
   }
  ],
  "cv": [
   {
    "f": "c-hip-hop-0",
    "a": "Kendrick Lamar",
    "t": "DAMN.",
    "y": 2017
   },
   {
    "f": "c-hip-hop-1",
    "a": "Snoop Dogg",
    "t": "The Hollow",
    "y": 2026
   },
   {
    "f": "c-hip-hop-2",
    "a": "Killer Mike",
    "t": "MICHAEL",
    "y": 2023
   },
   {
    "f": "c-hip-hop-3",
    "a": "Bad Bunny",
    "t": "DeBÍ TiRAR MáS FOToS",
    "y": 2025
   }
  ]
 },
 {
  "k": "rnb",
  "n": "R&B, soul y funk",
  "g": "R&B contemporáneo, soul, funk",
  "scene": false,
  "ar": [
   {
    "n": "SZA",
    "f": "sza",
    "au": "Raph_PH",
    "l": "CC BY 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:KendrickSZASPurs230725-19_-_54683179509_(cropped)_(cropped).jpg"
   },
   {
    "n": "Mary J. Blige",
    "f": "mary-j-blige",
    "au": "Angela George at https://www.flickr.com/photos/sharongraphics/",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:MaryJBligeJan10.jpg"
   },
   {
    "n": "The Temptations",
    "f": "the-temptations",
    "au": "James J. Kriegsmann",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:The-Temptations_(1964_publicity_photo_by_Kriegsmann).jpg"
   },
   {
    "n": "Alicia Keys",
    "f": "alicia-keys",
    "au": "PhilipRomanoPhoto",
    "l": "CC BY 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:AliciaKeys-byPhilipRomano2.jpg"
   }
  ],
  "cv": [
   {
    "f": "c-rnb-0",
    "a": "SZA",
    "t": "SOS",
    "y": 2022
   },
   {
    "f": "c-rnb-2",
    "a": "The Temptations",
    "t": "Sky’s the Limit",
    "y": 1971
   },
   {
    "f": "c-rnb-3",
    "a": "Alicia Keys",
    "t": "Songs in A Minor",
    "y": 2001
   },
   {
    "f": "c-rnb-4",
    "a": "N*E*R*D",
    "t": "Nothing",
    "y": 2010
   }
  ]
 },
 {
  "k": "jazz",
  "n": "Jazz",
  "g": "Jazz fusión, cool jazz, hard bop",
  "scene": false,
  "ar": [
   {
    "n": "Ella Fitzgerald",
    "f": "ella-fitzgerald",
    "au": "Carl Van Vechten",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Ella_Fitzgerald_by_Carl_Van_Vechten_-_American_Flag_(cropped).jpg"
   },
   {
    "n": "Miles Davis",
    "f": "miles-davis",
    "au": "Tom Palumbo from New York City, USA",
    "l": "CC BY-SA 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Miles_Davis_by_Palumbo_cropped.jpg"
   },
   {
    "n": "The Dave Brubeck Quartet",
    "f": "the-dave-brubeck-quartet",
    "au": "user:dontworry",
    "l": "CC BY-SA 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:Davebrubeckquartet1967a.jpg"
   }
  ],
  "cv": [
   {
    "f": "c-jazz-0",
    "a": "Miles Davis",
    "t": "The New Sounds",
    "y": 1951
   },
   {
    "f": "c-jazz-1",
    "a": "Ella Fitzgerald",
    "t": "Souvenir Album",
    "y": 1949
   },
   {
    "f": "c-jazz-2",
    "a": "The Dave Brubeck Quartet",
    "t": "London Flat, London Sharp",
    "y": 2005
   },
   {
    "f": "c-jazz-3",
    "a": "コナミ矩形波倶楽部",
    "t": "ときめきメモリアル ～forever with you～ オリジナル・ゲーム・サントラ",
    "y": 1995
   }
  ]
 },
 {
  "k": "blues",
  "n": "Blues",
  "g": "Rock blues, chicago blues, delta blues",
  "scene": false,
  "ar": [
   {
    "n": "John Lee Hooker",
    "f": "john-lee-hooker",
    "au": "Jean-Luc",
    "l": "CC BY-SA 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:John_Lee_Hooker_two.jpg"
   },
   {
    "n": "Howlin’ Wolf",
    "f": "howlin-wolf",
    "au": "Eatonland",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:Howlin_Wolf_AABF_1970_JT.jpg"
   },
   {
    "n": "Buddy Guy",
    "f": "buddy-guy",
    "au": "Tom Beetz",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Buddy_Guy_2008.jpg"
   }
  ],
  "cv": [
   {
    "f": "c-blues-0",
    "a": "John Lee Hooker",
    "t": "Hard Times",
    "y": 1997
   },
   {
    "f": "c-blues-2",
    "a": "Bonnie Raitt",
    "t": "The Glow",
    "y": 1979
   },
   {
    "f": "c-blues-3",
    "a": "B.B. King",
    "t": "The Soul of B.B. King",
    "y": 1963
   },
   {
    "f": "c-blues-4",
    "a": "Muddy Waters",
    "t": "Down on Stovall’s Plantation",
    "y": 1966
   }
  ]
 },
 {
  "k": "folk",
  "n": "Folk y cantautor",
  "g": "Folk, chanson, indie folk",
  "scene": false,
  "ar": [
   {
    "n": "Phoebe Bridgers",
    "f": "phoebe-bridgers",
    "au": "Raph_PH",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:BoygeniusKingstonEarly240823_(29_of_45)_(53138924957)_Cropped.jpg"
   },
   {
    "n": "Bon Iver",
    "f": "bon-iver",
    "au": "Raph_PH",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Primavera19_-5_(48986310977)_(cropped).jpg"
   },
   {
    "n": "Christy Moore",
    "f": "christy-moore",
    "au": "cybernoelie",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Christy_Moore_in_Vicar_Street.jpg"
   }
  ],
  "cv": [
   {
    "f": "c-folk-0",
    "a": "Phoebe Bridgers",
    "t": "Punisher",
    "y": 2020
   },
   {
    "f": "c-folk-1",
    "a": "Christy Moore",
    "t": "King Puck",
    "y": 1993
   },
   {
    "f": "c-folk-2",
    "a": "Gilbert Bécaud",
    "t": "Gilbert Bécaud et ses chansons",
    "y": 1953
   },
   {
    "f": "c-folk-3",
    "a": "Jagjit Singh",
    "t": "Saanwara",
    "y": 1999
   }
  ]
 },
 {
  "k": "country",
  "n": "Country",
  "g": "Bluegrass, country rock, americana",
  "scene": false,
  "ar": [
   {
    "n": "Waylon Jennings",
    "f": "waylon-jennings",
    "au": "RCA Records",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Waylon_Jennings_in_1976.jpg"
   },
   {
    "n": "The Everly Brothers",
    "f": "the-everly-brothers",
    "au": "Savannah Grandfather",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Everlys_Brothers_in_concert.jpg"
   },
   {
    "n": "Roy Rogers",
    "f": "roy-rogers",
    "au": "Harry Warnecke / Robert F. Cranston",
    "l": "CC0",
    "s": "https://commons.wikimedia.org/wiki/File:Roy_Rogers,_NPG_2000_21_(cropped).jpg"
   }
  ],
  "cv": [
   {
    "f": "c-country-0",
    "a": "Waylon Jennings",
    "t": "The One and Only",
    "y": 1967
   },
   {
    "f": "c-country-1",
    "a": "The Everly Brothers",
    "t": "Both Sides of an Evening",
    "y": 1961
   },
   {
    "f": "c-country-2",
    "a": "Roy Rogers",
    "t": "Christmas Is Always",
    "y": 1967
   },
   {
    "f": "c-country-3",
    "a": "Mary Chapin Carpenter",
    "t": "Shooting Straight in the Dark",
    "y": 1990
   }
  ]
 },
 {
  "k": "classical",
  "n": "Clásica",
  "g": "Ópera, sinfonía, música del Barroco",
  "scene": false,
  "ar": [
   {
    "n": "Johann Sebastian Bach",
    "f": "johann-sebastian-bach",
    "au": "Elias Gottlob Haussmann",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Johann_Sebastian_Bach.png"
   },
   {
    "n": "Wolfgang Amadeus Mozart",
    "f": "wolfgang-amadeus-mozart",
    "au": "Barbara Krafft",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Wolfgang-amadeus-mozart_1.jpg"
   },
   {
    "n": "Gustav Mahler",
    "f": "gustav-mahler",
    "au": "Moritz Nähr",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Photo_of_Gustav_Mahler_by_Moritz_N%C3%A4hr_01.jpg"
   }
  ],
  "cv": [
   {
    "f": "c-classical-0",
    "a": "Johann Sebastian Bach",
    "t": "Arias",
    "y": 1991
   },
   {
    "f": "c-classical-1",
    "a": "Wolfgang Amadeus Mozart",
    "t": "Concertos pour Piano et Orchestre: N°21 en ut majeur, K.467, N°24 en ut majeur, K.491",
    "y": 1973
   },
   {
    "f": "c-classical-2",
    "a": "Gustav Mahler",
    "t": "Symphony no. 2 “Resurrection”",
    "y": 2012
   },
   {
    "f": "c-classical-3",
    "a": "Antonín Dvořák",
    "t": "Symphony no. 9 \"From the New World\" / Symphonic Variations",
    "y": 1987
   }
  ]
 },
 {
  "k": "experimental",
  "n": "Experimental",
  "g": "Improvisación libre, industrial, drone",
  "scene": false,
  "ar": [
   {
    "n": "Buckethead",
    "f": "buckethead",
    "au": "Foxtongue",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Neumos_seattle_2008.jpg"
   },
   {
    "n": "AMM",
    "f": "amm",
    "au": "Andy Newcombe",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:AMM_(improvisation_group).jpg"
   },
   {
    "n": "Flying Lotus",
    "f": "flying-lotus",
    "au": "Simon Fernandez",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Flying-Lotus.jpg"
   }
  ],
  "cv": [
   {
    "f": "d-experimental-0",
    "a": "Buckethead",
    "t": "Ydrapoej",
    "y": 2014
   },
   {
    "f": "d-experimental-1",
    "a": "Buckethead",
    "t": "Kaleidoscalp",
    "y": 2005
   },
   {
    "f": "d-experimental-2",
    "a": "Buckethead",
    "t": "Electric Tears",
    "y": 2002
   },
   {
    "f": "d-experimental-3",
    "a": "Pink Floyd",
    "t": "Ummagumma",
    "y": 1969
   }
  ]
 },
 {
  "k": "ambient",
  "n": "Ambient y new age",
  "g": "Ambient, new age, dark ambient",
  "scene": false,
  "ar": [
   {
    "n": "Deep Forest",
    "f": "deep-forest",
    "au": "Dmitry Rozhkov",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:Deep_Forest_and_OYME_03.jpg"
   },
   {
    "n": "Global Communication",
    "f": "global-communication",
    "au": "Huppeltrut",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:Global_Communication.jpg"
   }
  ],
  "cv": [
   {
    "f": "d-ambient-0",
    "a": "Cocteau Twins",
    "t": "Victorialand",
    "y": 1986
   },
   {
    "f": "d-ambient-1",
    "a": "Peter Gabriel",
    "t": "Up",
    "y": 2002
   },
   {
    "f": "d-ambient-2",
    "a": "Pink Floyd",
    "t": "The Endless River",
    "y": 2014
   },
   {
    "f": "d-ambient-3",
    "a": "Peter Gabriel",
    "t": "Passion: Music for The Last Temptation of Christ",
    "y": 1989
   }
  ]
 },
 {
  "k": "reggae",
  "n": "Reggae, ska y dub",
  "g": "Dancehall, dub, ska",
  "scene": false,
  "ar": [
   {
    "n": "Freddie McGregor",
    "f": "freddie-mcgregor",
    "au": "Thomas Euler from Wermelskirchen, Germany",
    "l": "CC BY-SA 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Freddie_McGregor,_Ruhr_Reggae_Summer_2009.jpg"
   },
   {
    "n": "Beenie Man",
    "f": "beenie-man",
    "au": "Alphakaya",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Beenie_Man_01716.JPG"
   },
   {
    "n": "Busy Signal",
    "f": "busy-signal",
    "au": "Please attribute as: \"Wikipedia / Tobias Klenze\" (user page link optional). Remember that you must also mention the license (and link to it). So for example, if this picture is licensed under CC-BY-SA",
    "l": "CC BY 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:2013-08-23_Chiemsee_Reggae_Summer_-_Busy_Signal_3459.JPG"
   }
  ],
  "cv": [
   {
    "f": "d-reggae-0",
    "a": "Tim Timebomb",
    "t": "Tim Timebomb's RockNRoll Theater",
    "y": 2012
   },
   {
    "f": "d-reggae-1",
    "a": "Bad Bunny",
    "t": "X 100PRE",
    "y": 2018
   }
  ]
 },
 {
  "k": "korean",
  "n": "K-pop y Corea",
  "g": "K-pop",
  "scene": true,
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
    "n": "FIFTY FIFTY",
    "f": "fifty-fifty",
    "au": "K-POPIT 케이팝잇",
    "l": "CC BY 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:20240920_FIFTY_FIFTY_Showcase_Love_Tune.jpg"
   }
  ],
  "cv": [
   {
    "f": "c-korean-0",
    "a": "JENNIE",
    "t": "Ruby",
    "y": 2025
   },
   {
    "f": "c-korean-1",
    "a": "j‐hope",
    "t": "Jack in the Box",
    "y": 2022
   },
   {
    "f": "c-korean-2",
    "a": "J-Walk",
    "t": "Someday",
    "y": 2002
   },
   {
    "f": "c-korean-3",
    "a": "ZUNO",
    "t": "STYLE",
    "y": 2012
   }
  ]
 },
 {
  "k": "japanese",
  "n": "J-pop y Japón",
  "g": "J-pop, kayōkyoku",
  "scene": true,
  "ar": [
   {
    "n": "=LOVE",
    "f": "love",
    "au": "K-POPIT 케이팝잇",
    "l": "CC BY 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:%3DLOVE_at_the_Gimpo_International_Airport_on_August_22,_2026.png"
   }
  ],
  "cv": [
   {
    "f": "c-japanese-0",
    "a": "麻倉未稀",
    "t": "By Myself",
    "y": 1986
   },
   {
    "f": "c-japanese-1",
    "a": "ピンク・レディー",
    "t": "ペッパー警部",
    "y": 1977
   }
  ]
 },
 {
  "k": "latin",
  "n": "Latina",
  "g": "Reguetón, trap latino, jazz afrocubano",
  "scene": true,
  "ar": [
   {
    "n": "Bad Bunny",
    "f": "bad-bunny",
    "au": "Toglenn",
    "l": "CC BY-SA 4.0",
    "s": "https://commons.wikimedia.org/wiki/File:Bad_Bunny_2019_by_Glenn_Francis_(cropped).jpg"
   },
   {
    "n": "Santana",
    "f": "santana",
    "au": "Columbia Records",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Santana_(1971).png"
   },
   {
    "n": "Farruko",
    "f": "farruko",
    "au": "Tony Dandrades",
    "l": "CC BY 3.0",
    "s": "https://commons.wikimedia.org/wiki/File:Farruko,_2021_-_interview_with_Tony_Dandrades.jpeg"
   }
  ],
  "cv": [
   {
    "f": "d-latin-0",
    "a": "Bad Bunny",
    "t": "Un verano sin ti",
    "y": 2022
   },
   {
    "f": "d-latin-1",
    "a": "Bad Bunny",
    "t": "YHLQMDLG",
    "y": 2020
   },
   {
    "f": "d-latin-3",
    "a": "Bad Bunny",
    "t": "DeBÍ TiRAR MáS FOToS",
    "y": 2025
   }
  ]
 },
 {
  "k": "european",
  "n": "Canción y folclore de Europa",
  "g": "Chanson, música celta, laiko",
  "scene": true,
  "ar": [
   {
    "n": "Celtic Woman",
    "f": "celtic-woman",
    "au": "Eva Rinaldi",
    "l": "CC BY-SA 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Susan_McFadden,_Chlo%C3%AB_Agnew,_Lisa_Lambe,_Mairead_Nesbitt.jpg"
   },
   {
    "n": "Gilbert Bécaud",
    "f": "gilbert-be-caud",
    "au": "Licio D'Aloisio / Reporters Associati & Archivi / Mondadori",
    "l": "Public domain",
    "s": "https://commons.wikimedia.org/wiki/File:Becaud-Rome-1958.png"
   },
   {
    "n": "Christy Moore",
    "f": "christy-moore",
    "au": "cybernoelie",
    "l": "CC BY 2.0",
    "s": "https://commons.wikimedia.org/wiki/File:Christy_Moore_in_Vicar_Street.jpg"
   }
  ],
  "cv": [
   {
    "f": "c-european-0",
    "a": "Gilbert Bécaud",
    "t": "Gilbert Bécaud et ses chansons",
    "y": 1953
   },
   {
    "f": "c-european-1",
    "a": "Christy Moore",
    "t": "King Puck",
    "y": 1993
   },
   {
    "f": "c-european-2",
    "a": "Karel Gott",
    "t": "Rosa Rosa",
    "y": 1975
   },
   {
    "f": "c-european-3",
    "a": "Σαμπρίνα",
    "t": "Υποψίες",
    "y": 1998
   }
  ]
 }
];
