// Idiomas de reseñas y comentarios (openspec: add-content-language, D4). Lista cerrada compartida por el servidor, la validación de la API y el
// selector de la reseña; sin dependencias, así que puede llegar al cliente.

/** Los que reconoce el detector (`eld`). Un test comprueba que la lista no se separa de la suya. */
export const DETECTABLE_LANGUAGES =
  "am ar az be bg bn ca cs da de el en es et eu fa fi fr gu he hi hr hu hy is it ja ka kn ko ku lo lt lv ml mr ms nl no or pa pl pt ro ru sk sl sq sr sv ta te th tl tr uk ur vi yo zh".split(
    " ",
  );

/** Solo se pueden elegir a mano: el detector no los conoce y los confunde con otros (el gallego, con portugués). */
export const MANUAL_ONLY_LANGUAGES = ["gl", "id"];

export const CONTENT_LANGUAGES: readonly string[] = [...DETECTABLE_LANGUAGES, ...MANUAL_ONLY_LANGUAGES];

/** Encabezan el selector: los más probables en la comunidad. El resto va por orden alfabético. */
const FIRST_LANGUAGES = ["es", "en", "pt", "it", "fr", "de"];

const LANGUAGE_SET: ReadonlySet<string> = new Set(CONTENT_LANGUAGES);

export function isContentLanguage(value: unknown): value is string {
  return typeof value === "string" && LANGUAGE_SET.has(value);
}

/**
 * Cada idioma escrito en sí mismo. Es una tabla y no `Intl.DisplayNames` porque los navegadores no traen datos de todos (Edge no tiene gallego) y
 * responden en otro idioma: el servidor pintaría «galego» y el cliente «gallego», un error de hidratación.
 */
const OWN_NAMES: Readonly<Record<string, string>> = {
  am: "አማርኛ",
  ar: "العربية",
  az: "azərbaycan",
  be: "беларуская",
  bg: "български",
  bn: "বাংলা",
  ca: "català",
  cs: "čeština",
  da: "dansk",
  de: "Deutsch",
  el: "Ελληνικά",
  en: "English",
  es: "español",
  et: "eesti",
  eu: "euskara",
  fa: "فارسی",
  fi: "suomi",
  fr: "français",
  gl: "galego",
  gu: "ગુજરાતી",
  he: "עברית",
  hi: "हिन्दी",
  hr: "hrvatski",
  hu: "magyar",
  hy: "հայերեն",
  id: "Indonesia",
  is: "íslenska",
  it: "italiano",
  ja: "日本語",
  ka: "ქართული",
  kn: "ಕನ್ನಡ",
  ko: "한국어",
  ku: "kurdî",
  lo: "ລາວ",
  lt: "lietuvių",
  lv: "latviešu",
  ml: "മലയാളം",
  mr: "मराठी",
  ms: "Melayu",
  nl: "Nederlands",
  no: "norsk",
  or: "ଓଡ଼ିଆ",
  pa: "ਪੰਜਾਬੀ",
  pl: "polski",
  pt: "português",
  ro: "română",
  ru: "русский",
  sk: "slovenčina",
  sl: "slovenščina",
  sq: "shqip",
  sr: "српски",
  sv: "svenska",
  ta: "தமிழ்",
  te: "తెలుగు",
  th: "ไทย",
  tl: "Filipino",
  tr: "Türkçe",
  uk: "українська",
  ur: "اردو",
  vi: "Tiếng Việt",
  yo: "Èdè Yorùbá",
  zh: "中文",
};

/** Nombre de un idioma en su propio idioma ("pt" → "português"). */
export function languageOwnName(code: string): string {
  return OWN_NAMES[code] ?? code;
}

const displayNames = new Map<string, Intl.DisplayNames>();

/** Nombre de un idioma escrito en `locale`, un idioma de la interfaz ("pt", "es" → "portugués"). */
export function languageName(code: string, locale: string): string {
  let names = displayNames.get(locale);
  if (!names) {
    names = new Intl.DisplayNames([locale], { type: "language" });
    displayNames.set(locale, names);
  }
  return names.of(code) ?? code;
}

export interface LanguageOption {
  code: string;
  name: string;
}

/** Opciones del selector con su nombre en el idioma de la interfaz. */
export function languageOptions(locale: string): LanguageOption[] {
  const option = (code: string): LanguageOption => ({ code, name: languageName(code, locale) });
  const collator = new Intl.Collator(locale);
  const rest = CONTENT_LANGUAGES.filter((code) => !FIRST_LANGUAGES.includes(code)).map(option);
  return [...FIRST_LANGUAGES.map(option), ...rest.sort((a, b) => collator.compare(a.name, b.name))];
}
