import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LeagueCreateForm } from "@/components/leagues/LeagueCreateForm";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { withClientMessages } from "@/i18n/client-messages";
import { requirePageUser } from "@/services/auth/page-auth";

// Alta de una liga (openspec: add-tournaments-phase5, spec league-page): con sesión; sin ella, a entrar.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.leagues.create");
  return { title: t("heading") };
}

async function NewLeaguePage() {
  await requirePageUser();
  const [t, tCommon, tPlay] = await Promise.all([getTranslations("duels.leagues.create"), getTranslations("common"), getTranslations("duels.play")]);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:py-10">
      <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: tPlay("pageTitle"), href: "/tournaments" }, { label: tPlay("tabs.leagues"), href: "/leagues" }, { label: t("heading") }]} />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">{t("heading")}</h1>
        <p className="max-w-[60ch] font-body text-base text-paper-muted">{t("description")}</p>
      </header>
      <LeagueCreateForm />
    </main>
  );
}

export default withClientMessages("leagues/new/page", NewLeaguePage);
