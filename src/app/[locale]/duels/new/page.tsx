import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { DuelCreator } from "@/components/duels/DuelCreator";
import { DuelStarter } from "@/components/duels/DuelStarter";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Link, redirect } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { buildIntentAuthHref, parseDuelCreateIntent } from "@/lib/laminas/intent";
import { requirePageUser } from "@/services/auth/page-auth";
import { resolveSession } from "@/services/auth/sessions";
import { getDuelCandidate } from "@/services/duels/duels";

// Crear un duelo con un lado fijado (`?a=<tipo>:<uuid>`, openspec: add-tournaments-phase1). Sin sesión lleva a entrar con la intención
// `enfrentar`, que vuelve aquí con el mismo lado. Sin `a` es el primer paso de «Enfrentamientos» del menú Crear (openspec:
// separate-game-editors): elegir el tipo y el primer lado; un `a` presente pero inválido sigue siendo 404.

interface NewDuelPageProps {
  searchParams: Promise<{ a?: string }>;
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.create");
  return { title: t("metaTitle"), robots: { index: false } };
}

/** Sin lado fijado: con sesión, elegir qué se enfrenta y buscar el primero. */
async function StartDuelPage() {
  await requirePageUser();
  const [t, tCommon, tPlay] = await Promise.all([getTranslations("duels.create"), getTranslations("common"), getTranslations("duels.play")]);
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-col gap-6 px-4 py-8 sm:py-12">
      <Breadcrumbs
        items={[
          { label: tCommon("home"), href: "/" },
          { label: tPlay("pageTitle"), href: "/tournaments" },
          { label: tPlay("tabs.duels"), href: "/duels" },
          { label: t("start.heading") },
        ]}
      />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-paper">{t("start.heading")}</h1>
        <p className="font-body text-paper-muted">{t("start.description")}</p>
      </header>
      <DuelStarter />
    </main>
  );
}

async function NewDuelPage({ searchParams }: NewDuelPageProps) {
  const { a } = await searchParams;
  if (a === undefined) return StartDuelPage();
  const fixed = parseDuelCreateIntent(a);
  if (!fixed) notFound();
  const locale = await getLocale();
  const session = await resolveSession();
  if (!session) redirect({ href: buildIntentAuthHref("/auth/login", { kind: "duelCreate", ...fixed }), locale });

  const candidate = await getDuelCandidate(fixed.entityType, fixed.id);
  const [t, tCommon, tPlay] = await Promise.all([getTranslations("duels.create"), getTranslations("common"), getTranslations("duels.play")]);
  return (
    <main className="mx-auto flex min-h-[70vh] w-full max-w-xl flex-col gap-6 px-4 py-8 sm:py-12">
      <Breadcrumbs
        items={[
          { label: tCommon("home"), href: "/" },
          { label: tPlay("pageTitle"), href: "/tournaments" },
          { label: tPlay("tabs.duels"), href: "/duels" },
          { label: t("title") },
        ]}
      />
      <h1 className="font-display text-3xl font-bold tracking-tight text-paper">{t("title")}</h1>
      {candidate ? (
        <>
          <p className="font-body text-paper-muted">
            {t("intro", { name: candidate.name })}
          </p>
          <p className="font-display text-lg text-paper">
            <Link href={candidate.href} className="hover:text-amber">{candidate.name}</Link>
            {candidate.artistName ? <span className="font-data text-sm text-paper-muted"> · {candidate.artistName}</span> : null}
            <span className="px-2 text-paper-muted">vs</span>
            <span className="text-paper-muted">?</span>
          </p>
          <DuelCreator entityType={fixed.entityType} fixedId={candidate.id} />
        </>
      ) : (
        <p role="alert" className="font-body text-paper-muted">{t("missing")}</p>
      )}
    </main>
  );
}

export default withClientMessages("duels/new/page", NewDuelPage);
