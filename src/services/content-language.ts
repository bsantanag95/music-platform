import { isContentLanguage } from "@/lib/content-languages";
import { log } from "@/lib/log";

// Idioma de un texto de usuario, detectado en este servidor (openspec: add-content-language; ADR 0103). Único punto que importa `eld` (ESLint lo
// exige). Ante la duda, `null`: no mostrar el idioma es inocuo; mostrar uno falso, no.

const MIN_LETTERS = 20;
const MIN_WORDS = 4;

const URLS = /https?:\/\/\S+/g;
const MENTIONS = /@[\w.-]+/g;

// Tramo de dos o más palabras con mayúscula, con sus enlaces en minúscula: «The King of Limbs», «Clube da Esquina». Suele ser un título o un
// nombre, casi siempre en otro idioma que la frase.
const CAPITALIZED = "\\p{Lu}[\\p{L}\\p{M}'’]*";
const CONNECTOR = "(?:of|the|and|in|on|to|a|for|from|da|de|del|di|la)";
const TITLES = new RegExp(`(?<![\\p{L}'’])${CAPITALIZED}(?:\\s+(?:${CONNECTOR}\\s+)*${CAPITALIZED})+(?!\\p{L})`, "gu");

/** Escrituras que no separan palabras con espacios: contar palabras no dice nada, y la propia escritura ya acota el idioma. */
const UNSPACED_SCRIPT = /[\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Han}\p{sc=Thai}\p{sc=Lao}]/u;

type Detector = (typeof import("eld/extrasmall"))["eld"];

let detector: Promise<Detector> | null = null;

/** El modelo se carga en la primera escritura y se reutiliza. Un fallo de carga no se recuerda: la siguiente lo reintenta. */
function loadDetector(): Promise<Detector> {
  detector ??= import("eld/extrasmall").then(
    (module) => module.eld,
    (error: unknown) => {
      detector = null;
      throw error;
    },
  );
  return detector;
}

function hasEnoughText(text: string): boolean {
  if (UNSPACED_SCRIPT.test(text)) return true;
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const words = text.match(/[\p{L}\p{M}'’]+/gu)?.length ?? 0;
  return letters >= MIN_LETTERS && words >= MIN_WORDS;
}

function detectWith(eld: Detector, text: string): string | null {
  if (!hasEnoughText(text)) return null;
  const result = eld.detect(text);
  return result.isReliable() && isContentLanguage(result.language) ? result.language : null;
}

/**
 * Código del idioma del texto, o `null` si es corto, dudoso o el detector falla. Nunca lanza: publicar no depende de esto.
 *
 * Los títulos se descuentan antes de detectar. Si lo que queda no alcanza, vale el texto entero salvo que salga inglés: en ese caso no se distingue
 * una frase en inglés de una lista de discos.
 */
export async function detectContentLanguage(text: string): Promise<string | null> {
  try {
    const clean = text.replace(URLS, " ").replace(MENTIONS, " ");
    if (!hasEnoughText(clean)) return null;
    const eld = await loadDetector();
    const withoutTitles = clean.replace(TITLES, " ");
    if (withoutTitles === clean || hasEnoughText(withoutTitles)) return detectWith(eld, withoutTitles);
    const whole = detectWith(eld, clean);
    return whole === "en" ? null : whole;
  } catch (error) {
    // Solo el tipo de error: su mensaje podría citar el texto.
    log.warn("no se pudo detectar el idioma de un texto", { errorName: error instanceof Error ? error.name : "desconocido" });
    return null;
  }
}
