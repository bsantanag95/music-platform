import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { HEADER_ICON_BUTTON } from "@/components/ui/header-icon-button";
import { Link } from "@/i18n/navigation";
import { duelCreateHref, type DuelIntentEntity } from "@/lib/laminas/intent";

// «Enfrentar con…», botón «VS», en la cabecera de artista, disco y canción (openspec: add-tournaments-phase1, spec duel-page), junto a Compartir.
// Sin sesión, la página de creación lleva a entrar y vuelve con el mismo lado fijado.

export function DuelAction({ entityType, id }: { entityType: DuelIntentEntity; id: string }) {
  const t = useTranslations("duels.action");
  return (
    <Link href={duelCreateHref(entityType, id)} aria-label={`VS: ${t("label")}`} title={t("label")} className={HEADER_ICON_BUTTON} data-duel-action>
      <span aria-hidden="true" className="font-display text-sm font-bold text-amber">
        VS
      </span>
    </Link>
  );
}

/** Las acciones de la cabecera de una ficha: «Enfrentar con…» y Compartir. */
export function HeaderActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-end gap-2">{children}</div>;
}
