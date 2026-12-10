import type { Metadata } from "next";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { DuelCard } from "@/components/duels/DuelCard";
import { DuelComments } from "@/components/duels/DuelComments";
import { ShareAction } from "@/components/share/ShareAction";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { isValidUuid } from "@/lib/validation";
import { getUserPermissions } from "@/services/auth/authorization";
import { loadCommentViewer } from "@/services/auth/session-avatar";
import { resolveSession } from "@/services/auth/sessions";
import { getDuel } from "@/services/duels/duels";
import { buildShareMetadata } from "@/services/share/metadata";
import { listComments, resolveDuelCommentTarget } from "@/services/social";

// Página de un duelo (openspec: add-tournaments-phase1, spec duel-page; dirección D de mockups/torneos-2026-12): el duelo vertical
// a la izquierda y la conversación a la derecha en escritorio; una sola columna en el teléfono. Pública: sin sesión se ve el total
// y se invita a entrar al tocar un lado.

interface DuelPageProps {
  params: Promise<{ id: string }>;
}

const loadSession = cache(() => resolveSession());

export async function generateMetadata({ params }: DuelPageProps): Promise<Metadata> {
  const { id } = await params;
  if (!isValidUuid(id)) return {};
  return buildShareMetadata("duel", id, await getLocale(), { withTitle: true });
}

async function DuelPage({ params }: DuelPageProps) {
  const { id } = await params;
  if (!isValidUuid(id)) notFound();
  const session = await loadSession();
  const userId = session?.user.id ?? null;
  const duel = await getDuel(id, userId);
  if (!duel) notFound();

  const [t, tCommon, comments, viewer, canModerate] = await Promise.all([
    getTranslations("duels"),
    getTranslations("common"),
    resolveDuelCommentTarget(duel.id).then((target) => listComments(target, 1, 20, userId)),
    loadCommentViewer(session?.user),
    userId ? getUserPermissions(userId).then((permissions) => permissions.includes("moderation.suspend_social")) : Promise.resolve(false),
  ]);
  const title = t("title", { a: duel.a.name, b: duel.b.name });

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-4 py-8 sm:py-10">
      <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: title }]} action={<ShareAction kind="duel" refId={duel.id} />} />
      <header className="flex flex-col gap-1">
        <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{t(`kicker.${duel.entityType}`)}</p>
        <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">
          <Link href={duel.a.href} className="hover:text-amber">{duel.a.name}</Link>
          {" "}
          <span className="text-paper-muted">vs</span>{" "}
          <Link href={duel.b.href} className="hover:text-amber">{duel.b.name}</Link>
        </h1>
      </header>
      <div className="grid items-start gap-8 lg:grid-cols-[400px_minmax(0,1fr)]">
        <section aria-label={t("voteSection")} className="w-full max-w-[400px] justify-self-center lg:justify-self-start">
          <DuelCard initial={duel} authenticated={Boolean(userId)} />
        </section>
        <div className="min-w-0">
          <DuelComments
            sides={{ a: duel.a.name, b: duel.b.name }}
            targetId={duel.id}
            initial={comments}
            authenticated={Boolean(userId)}
            userId={userId ?? undefined}
            canModerate={canModerate}
            targetName={title}
            viewer={viewer}
            headingClassName="font-display text-2xl font-bold tracking-tight text-paper"
          />
        </div>
      </div>
    </main>
  );
}

export default withClientMessages("duels/[id]/page", DuelPage);
