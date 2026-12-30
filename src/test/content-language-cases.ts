// Casos de detección de idioma (openspec: add-content-language, D2). Textos escritos para la prueba, nunca copiados de usuarios: un error real
// se añade reescrito. `expected: null` es «no se puede saber».
// `limite` documenta un fallo conocido con el valor que hoy se obtiene; si el detector mejora, el test pide quitarlo.

export interface ContentLanguageCase {
  text: string;
  expected: string | null;
  limite?: string;
}

const of = (expected: string | null, texts: readonly string[]): ContentLanguageCase[] => texts.map((text) => ({ text, expected }));

/** Sin idioma decidible: deben quedar siempre desconocidos. */
export const UNDECIDABLE_CASES: ContentLanguageCase[] = [
  ...of(null, [
    "Temazo!!", "10/10", "Pink Floyd", "🔥🔥🔥", "jajaja", "No", "Dark Side of the Moon", "OK Computer > Kid A", "Wow", "Radiohead, Björk, Portishead",
    "Lux Aeterna", "Top 3: Abbey Road, Revolver, Help!", "Kind of Blue, A Love Supreme, Mingus Ah Um",
    "https://example.com/the-best-album-of-the-year", "@una_persona_con_nombre_largo @otra_persona_mas",
    "The Dark Side of the Moon, Wish You Were Here, Animals",
  ]),
];

/** Frases de comentario: el idioma correcto o ninguno, nunca otro. */
export const SENTENCE_CASES: ContentLanguageCase[] = [
  ...of("es", [
    "Qué discazo, no me canso de oírlo", "La batería suena increíble", "Sobrevalorado, la verdad", "El mejor solo de la historia", "Me recuerda a mi viejo",
    "Lo vi en vivo y lloré", "Prefiero la versión de estudio", "Abbey Road es mejor que Revolver",
  ]),
  ...of("en", [
    "Best album of the nineties", "I can't stop listening to this", "Overrated, honestly", "The drums sound amazing here", "Saw them live last year and cried",
    "This one grew on me a lot", "Not their best work", "The production is so clean",
  ]),
  ...of("pt", [
    "Que disco maravilhoso, não canso de ouvir", "A bateria é incrível", "Melhor disco da banda, sem dúvida", "Vi ao vivo e chorei muito",
    "Prefiro a versão de estúdio", "Não é o melhor trabalho deles", "Essa música me lembra meu pai", "A produção é muito boa",
  ]),
  ...of("it", [
    "Che disco, non smetto di ascoltarlo", "La batteria suona benissimo", "Il miglior album degli anni novanta", "Li ho visti dal vivo e ho pianto",
    "Preferisco la versione in studio", "Sopravvalutato, secondo me", "Questa canzone mi ricorda mio padre", "La produzione è molto pulita",
  ]),
  ...of("fr", [
    "Quel album, je ne m'en lasse pas", "La batterie sonne très bien", "Le meilleur disque des années 90", "Je les ai vus en concert et j'ai pleuré",
    "Je préfère la version studio", "Surcoté, à mon avis", "Cette chanson me rappelle mon père", "La production est très propre",
  ]),
  ...of("de", [
    "Ich kann nicht aufhören, das zu hören", "Das beste Album der neunziger Jahre", "Das Schlagzeug klingt großartig", "Überbewertet, ehrlich gesagt",
    "Die Stimme der Sängerin und das Klavier passen perfekt zusammen", "Mein Vater hat mir diese Platte zum Geburtstag geschenkt",
  ]),
  ...of("ca", ["Quin disc, no em canso d'escoltar-lo", "La millor cançó del grup, sens dubte"]),
  ...of("ja", ["このアルバムは最高です"]),
  ...of("ru", ["Лучший альбом девяностых"]),
];

/** Frases que citan títulos en otro idioma. */
export const TITLE_CASES: ContentLanguageCase[] = [
  ...of("es", [
    "Me gusta más In Rainbows que The King of Limbs", "Smells Like Teen Spirit me cambió la vida",
    "Después de The Dark Side of the Moon no volvieron a sonar igual", "No entiendo por qué nadie habla de Songs from the Big Chair cuando hablan de los ochenta",
  ]),
  ...of("pt", ["O melhor é The Dark Side of the Moon", "Ainda acho que The Queen Is Dead é o melhor disco deles, não tem comparação"]),
  ...of("it", ["Secondo me The Queen Is Dead è il loro disco migliore, non c'è paragone"]),
  ...of("fr", ["Pour moi The Queen Is Dead reste leur meilleur disque, et de loin"]),
  ...of("en", ["Clube da Esquina is still the most beautiful record ever made in Brazil", "I think Artaud is the best thing Spinetta ever did"]),
];

/** Párrafos: el idioma tiene que salir. */
export const PARAGRAPH_CASES: ContentLanguageCase[] = [
  { expected: "es", text: "Es un disco que crece con cada escucha. La primera mitad es directa y casi luminosa, pero a partir de la sexta canción todo se vuelve más denso. La mezcla deja mucho espacio a la voz y eso le sienta muy bien." },
  { expected: "en", text: "This is a record that grows with every listen. The first half is direct and almost bright, but from the sixth track on everything becomes denser. The mix leaves a lot of room for the vocals and that suits it well." },
  { expected: "pt", text: "É um disco que cresce a cada audição. A primeira metade é direta e quase luminosa, mas a partir da sexta faixa tudo fica mais denso. A mixagem deixa muito espaço para a voz e isso lhe faz bem." },
  { expected: "it", text: "È un disco che cresce a ogni ascolto. La prima metà è diretta e quasi luminosa, ma dalla sesta traccia tutto diventa più denso. Il missaggio lascia molto spazio alla voce e questo gli giova." },
  { expected: "fr", text: "C'est un disque qui grandit à chaque écoute. La première moitié est directe et presque lumineuse, mais à partir du sixième titre tout devient plus dense. Le mixage laisse beaucoup de place à la voix." },
  { expected: "de", text: "Das ist eine Platte, die mit jedem Hören wächst. Die erste Hälfte ist direkt und fast hell, aber ab dem sechsten Stück wird alles dichter. Der Mix lässt der Stimme viel Raum." },
  { expected: "ca", text: "És un disc que creix amb cada escolta. La primera meitat és directa i gairebé lluminosa, però a partir de la sisena cançó tot es torna més dens. La mescla deixa molt d'espai a la veu." },
  // `eld` no conoce el gallego: en una reseña se elige a mano.
  { expected: "gl", limite: "pt", text: "É un disco que medra con cada escoita. A primeira metade é directa e case luminosa, pero a partir da sexta canción todo se volve máis denso. A mestura deixa moito espazo á voz." },
];
