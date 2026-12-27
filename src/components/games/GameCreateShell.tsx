import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { HelpTip } from "./HelpTip";

// Encabezado común de las altas de cuadro, torneo en vivo y liga (openspec: redesign-game-creation-forms): ruta de regreso a Torneos, título
// con su «?» y una frase.

const SECTION = {
  bracket: { tab: "brackets", href: "/tournaments/brackets" },
  winnerStays: { tab: "winnerStays", href: "/tournaments/winner-stays" },
  versus: { tab: "versus", href: "/tournaments/versus" },
  live: { tab: "live", href: "/live" },
  league: { tab: "leagues", href: "/leagues" },
} as const;

export async function GameCreateShell({ kind, children }: { kind: keyof typeof SECTION; children: ReactNode }) {
  const [t, tCommon, tPlay] = await Promise.all([getTranslations("duels.gameForm"), getTranslations("common"), getTranslations("duels.play")]);
  const { tab, href } = SECTION[kind];
  const title = t(`titles.${kind}`);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1120px] flex-col gap-7 px-4 py-7 sm:px-6 sm:py-9">
      <header className="flex flex-col gap-2">
        <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: tPlay("pageTitle"), href: "/tournaments" }, { label: tPlay(`tabs.${tab}`), href }, { label: title }]} />
        <div className="mt-1 flex items-center gap-3">
          <h1 className="font-display text-[1.75rem] font-bold leading-tight tracking-tight text-paper sm:text-4xl">{title}</h1>
          <HelpTip field={title}>{t(`how.${kind}`)}</HelpTip>
        </div>
        <p className="font-body text-[17px] text-paper-muted">{t(`leads.${kind}`)}</p>
      </header>
      {children}
    </main>
  );
}
