import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GameCreateShell } from "@/components/games/GameCreateShell";
import { LiveCreateForm } from "@/components/live/LiveCreateForm";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { LIVE_LIMITS } from "@/lib/live/rules";
import { requirePageUser } from "@/services/auth/page-auth";
import { getLiveEligibility } from "@/services/live/live";

// Alta de un torneo en vivo (openspec: add-tournaments-phase6): con sesión y con permiso (equipo editorial o 30 días de antigüedad, y uno
// a la vez). Sin permiso, el motivo en lugar del formulario.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.gameForm.titles");
  return { title: t("live") };
}

async function NewLivePage() {
  const user = await requirePageUser();
  const t = await getTranslations("duels.live.create");
  const eligibility = await getLiveEligibility(user.id);
  return (
    <GameCreateShell kind="live">
      {eligibility.reason ? (
        <div className="flex flex-col items-start gap-3 rounded border border-ink-border bg-ink-surface p-4" data-live-ineligible={eligibility.reason}>
          <p className="font-body text-base text-paper">{t(`ineligible.${eligibility.reason}`, { days: LIVE_LIMITS.minAccountAgeDays })}</p>
          <Link href="/tournaments" className="font-display text-sm text-amber underline-offset-4 hover:underline">{t("backToPlay")}</Link>
        </div>
      ) : (
        <>
          <p className="font-body text-base text-paper-muted">
            {t("versusText")}{" "}
            <Link href="/versus/new?live=1" className="font-display text-amber underline-offset-4 hover:underline [@media(pointer:coarse)]:py-3">
              {t("versusLink")}
            </Link>
          </p>
          <LiveCreateForm />
        </>
      )}
    </GameCreateShell>
  );
}

export default withClientMessages("live/new/page", NewLivePage);
