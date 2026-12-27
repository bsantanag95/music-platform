// Datos de ejemplo. Los dos discos de Sabrina Carpenter llevan sus canciones y duraciones del catálogo; las duraciones del otro par son
// aproximadas. «rank» es el orden por fuerza (notas inventadas). `[título, segundos, carátula?]`.
const T = (img, list) => list.map(([t, s, own]) => ({ t, s, img: own ?? img }));
const GAMES = {
  sabrina: {
    kind: "discos", unit: ["canción", "canciones"], tab: "Man’s Best Friend y Short n’ Sweet", mode: "orden",
    sides: [
      { name: "Man’s Best Friend", by: "Sabrina Carpenter, 2025", img: "mbf", c: "#7d2331", ink: "#fff", rank: [0, 1, 7, 2, 10, 5, 4, 11, 6, 8, 3, 9],
        items: T("mbf", [["Manchild", 214], ["Tears", 160], ["My Man on Willpower", 198], ["Sugar Talking", 184], ["We Almost Broke Up Again Last Night", 203], ["Nobody’s Son", 183], ["Never Getting Laid", 208], ["When Did You Get Hot?", 145], ["Go Go Juice", 193], ["Don’t Worry I’ll Make You Worry", 222], ["House Tour", 169], ["Goodbye", 225]]) },
      { name: "Short n’ Sweet", by: "Sabrina Carpenter, 2024", img: "sns", c: "#2b55b4", ink: "#fff", rank: [6, 1, 0, 9, 5, 2, 3, 4, 8, 10, 7, 11],
        items: T("sns", [["Taste", 157], ["Please Please Please", 186], ["Good Graces", 185], ["Sharpest Tool", 218], ["Coincidence", 164], ["Bed Chem", 171], ["Espresso", 175], ["Dumb & Poetic", 133], ["Slim Pickins", 152], ["Juno", 223], ["Lie to Girls", 202], ["Don’t Smile", 206]]) },
    ],
    sample: [0, 1, 1, 0, 1], crowd: [62, 41, 34, 55, 48, 39, 17, 66, 53, 31, 64, 44], plays: 148,
  },
  interludios: {
    kind: "discos", unit: ["canción", "canciones"], tab: "Blonde y To Pimp a Butterfly", mode: "orden",
    sides: [
      { name: "Blonde", by: "Frank Ocean, 2016", img: "blonde", c: "#3d7a4c", ink: "#fff", rank: [8, 6, 2, 1, 13, 4, 0, 15, 14, 5, 16, 10],
        items: T("blonde", [["Nikes", 314], ["Ivy", 249], ["Pink + White", 184], ["Be Yourself", 86], ["Solo", 257], ["Skyline To", 184], ["Self Control", 249], ["Good Guy", 66], ["Nights", 307], ["Solo (Reprise)", 78], ["Pretty Sweet", 157], ["Facebook Story", 68], ["Close to You", 85], ["White Ferrari", 248], ["Seigfried", 334], ["Godspeed", 177], ["Futura Free", 564]]) },
      { name: "To Pimp a Butterfly", by: "Kendrick Lamar, 2015", img: "to-pimp-a-butterfly", c: "#d2cdc3", ink: "#14120f", rank: [6, 2, 4, 12, 15, 10, 0, 9, 14, 5, 3, 11, 8, 13],
        items: T("to-pimp-a-butterfly", [["Wesley’s Theory", 287], ["For Free? (Interlude)", 130], ["King Kunta", 234], ["Institutionalized", 271], ["These Walls", 300], ["u", 268], ["Alright", 219], ["For Sale? (Interlude)", 291], ["Momma", 283], ["Hood Politics", 292], ["How Much a Dollar Cost", 261], ["Complexion (A Zulu Love)", 263], ["The Blacker the Berry", 328], ["You Ain’t Gotta Lie (Momma Said)", 241], ["i", 336], ["Mortal Man", 727]]) },
    ],
    sample: [1, 0, 0, 1], crowd: [44, 58, 61, 36, 47, 71, 63, 52, 29, 66, 49, 55], plays: 96,
  },
  canciones: {
    kind: "artistas", unit: ["canción", "canciones"], tab: "Artistas por canciones", mode: "fuerza",
    sides: [
      { name: "Sabrina Carpenter", by: "10 canciones elegidas", img: "sabrinacarpenter", c: "#a8512a", ink: "#fff", rank: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        items: T("", [["Espresso", 175, "sns"], ["Please Please Please", 186, "sns"], ["Manchild", 214, "mbf"], ["Taste", 157, "sns"], ["Nonsense", 164, "emails"], ["Juno", 223, "sns"], ["because i liked a boy", 196, "emails"], ["Tears", 160, "mbf"], ["Bed Chem", 171, "sns"], ["Sue Me", 0, "act1"]]) },
      { name: "Taylor Swift", by: "10 canciones elegidas", img: "taylorswift", c: "#5b4f86", ink: "#fff", rank: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
        items: T("", [["All Too Well (10 Minute Version)", 613, "redtv"], ["Blank Space", 0, "t1989"], ["cardigan", 0, "folk"], ["Style", 0, "t1989"], ["Anti‐Hero", 0, "midn"], ["august", 0, "folk"], ["Love Story", 0, "fear"], ["champagne problems", 0, "ever"], ["Fortnight", 0, "ttpd"], ["willow", 0, "ever"]]) },
    ],
    sample: [1, 1, 0, 0], crowd: [38, 42, 47, 51, 45, 40, 36, 59, 62, 48], plays: 212,
  },
  discografia: {
    kind: "artistas", unit: ["disco", "discos"], tab: "Artistas por discos", mode: "fuerza",
    sides: [
      { name: "Sabrina Carpenter", by: "7 discos de estudio", img: "sabrinacarpenter", c: "#a8512a", ink: "#fff", rank: [0, 1, 2, 4, 3, 5, 6],
        items: T("", [["Short n’ Sweet", 2024, "sns"], ["Man’s Best Friend", 2025, "mbf"], ["emails i can’t send", 2022, "emails"], ["Singular: Act I", 2018, "act1"], ["Singular: Act II", 2019, "act2"], ["EVOLution", 2016, "evol"], ["Eyes Wide Open", 2015, "ewo"]]) },
      { name: "Taylor Swift", by: "12 discos de estudio", img: "taylorswift", c: "#5b4f86", ink: "#fff", rank: [0, 1, 2, 3, 4, 7, 5, 8, 9, 6, 10, 11],
        items: T("", [["folklore", 2020, "folk"], ["1989", 2014, "t1989"], ["evermore", 2020, "ever"], ["Red (Taylor’s Version)", 2021, "redtv"], ["Midnights", 2022, "midn"], ["THE TORTURED POETS DEPARTMENT", 2024, "ttpd"], ["Lover", 2019, null], ["reputation", 2017, null], ["Speak Now", 2010, null], ["Fearless", 2008, "fear"], ["The Life of a Showgirl", 2025, null], ["Taylor Swift", 2006, null]]) },
    ],
    sample: [1, 0], crowd: [46, 52, 44, 31, 37, 28, 24], plays: 131,
  },
};
const CREDITS = "Sabrina Carpenter: Raph_PH, CC BY 2.0. Taylor Swift: iHeartRadioCA, CC BY 3.0. Fotos de Wikimedia Commons, recortadas.";
