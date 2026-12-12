import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LiveCreateForm } from "@/components/live/LiveCreateForm";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { LIVE_LIMITS } from "@/lib/live/rules";
import { requirePageUser } from "@/services/auth/page-auth";
import { getLiveEligibility } from "@/services/live/live";

// Alta de un torneo en vivo (openspec: add-tournaments-phase6): con sesión y con permiso (equipo editorial o 30 días de antigüedad, y uno
// a la vez). Sin permiso, el motivo en lugar del formulario.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.live.create");
  return { title: t("heading") };
}

async function NewLivePage() {
  const user = await requirePageUser();
  const [t, tCommon, tPlay, eligibility] = await Promise.all([
    getTranslations("duels.live.create"),
    getTranslations("common"),
    getTranslations("duels.play"),
    getLiveEligibility(user.id),
  ]);
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col gap-6 px-4 py-8 sm:py-10">
      <Breadcrumbs items={[{ label: tCommon("home"), href: "/" }, { label: tPlay("pageTitle"), href: "/tournaments" }, { label: tPlay("tabs.live"), href: "/live" }, { label: t("heading") }]} />
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold tracking-tight text-paper sm:text-4xl">{t("heading")}</h1>
        <p className="max-w-[60ch] font-body text-base text-paper-muted">{t("description")}</p>
      </header>
      {eligibility.reason ? (
        <div className="flex flex-col items-start gap-3 rounded border border-ink-border bg-ink-surface p-4" data-live-ineligible={eligibility.reason}>
          <p className="font-body text-base text-paper">{t(`ineligible.${eligibility.reason}`, { days: LIVE_LIMITS.minAccountAgeDays })}</p>
          <Link href="/tournaments" className="font-display text-sm text-amber underline-offset-4 hover:underline">{t("backToPlay")}</Link>
        </div>
      ) : (
        <LiveCreateForm />
      )}
    </main>
  );
}

export default withClientMessages("live/new/page", NewLivePage);
