import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";

/** Marco común de los editores de alta (cuadro, tier list y Top): migas hacia Mis juegos, título y descripción propios (openspec: separate-game-editors). */
export async function GameEditorShell({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  const [tCommon, tGames] = await Promise.all([getTranslations("common"), getTranslations("duels.games")]);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: tGames("title"), href: "/me/games" }, { label: title }]} />
        <h1 className="font-display text-2xl text-paper sm:text-3xl">{title}</h1>
        <p className="max-w-[60ch] font-body text-sm text-paper-muted">{description}</p>
      </header>
      {children}
    </main>
  );
}
