import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { duelCreateHref, type DuelIntentEntity } from "@/lib/laminas/intent";

// «Enfrentar con…» en la cabecera de artista, disco y canción (openspec: add-tournaments-phase1, spec duel-page), junto a Compartir.
// Sin sesión, la página de creación lleva a entrar y vuelve con el mismo lado fijado.

const STYLE =
  "inline-flex items-center gap-2 rounded border border-ink-border px-3 py-1.5 font-display text-sm text-paper-muted transition-colors hover:border-amber hover:text-paper [@media(pointer:coarse)]:min-h-11";

export function DuelAction({ entityType, id }: { entityType: DuelIntentEntity; id: string }) {
  const t = useTranslations("duels.action");
  return (
    <Link href={duelCreateHref(entityType, id)} className={STYLE} data-duel-action>
      <span aria-hidden="true" className="font-display font-bold text-amber">VS</span>
      {t("label")}
    </Link>
  );
}

/** Las acciones de la cabecera de una ficha: «Enfrentar con…» y Compartir. */
export function HeaderActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>;
}
