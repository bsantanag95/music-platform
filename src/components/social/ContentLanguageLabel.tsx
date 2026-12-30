import { useLocale } from "next-intl";
import { languageOwnName } from "@/lib/content-languages";

/**
 * Idioma de una reseña o un comentario, escrito en ese mismo idioma («português»), solo si se conoce y difiere del de la interfaz (openspec:
 * add-content-language, D6). Sin bandera: una bandera es un país, no un idioma.
 */
export function ContentLanguageLabel({ language, separator = false }: { language: string | null; separator?: boolean }) {
  const locale = useLocale();
  if (language === null || language === locale) return null;
  return (
    <span className="font-data text-xs text-paper-muted" data-content-language={language}>
      {separator ? <span aria-hidden="true">· </span> : null}
      <span lang={language}>{languageOwnName(language)}</span>
    </span>
  );
}
