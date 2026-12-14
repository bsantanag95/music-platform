import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { getLocale, getTimeZone, getTranslations } from "next-intl/server";
import { BracketCreateForm } from "@/components/laminas/BracketCreateForm";
import { LaminaCreateForm } from "@/components/laminas/LaminaCreateForm";
import { TierListCreateForm } from "@/components/laminas/TierListCreateForm";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { parseLaminaIntent } from "@/lib/laminas/intent";
import { parseListingChoice } from "@/lib/listing";
import { requirePageUser } from "@/services/auth/page-auth";
import { getLaminaInspiration } from "@/services/laminas/laminas";
import { currentYearIn } from "@/services/laminas/year";
import { getTierInspiration } from "@/services/laminas/tiers";
import { getBracketInvitation } from "@/services/tournaments/tournaments";
import { PlayTournamentButton } from "@/components/laminas/PlayTournamentButton";

/** Qué se quiere armar (`?nueva=`, openspec: split-play-hub-phase1): lo piden «Crear» de Torneos y la pestaña de tier lists. */
const NEW_FORMS = ["cuadro", "tier", "top"] as const;
const FORM_LABEL = { cuadro: "bracket", tier: "tier", top: "top" } as const;

// Las altas de Láminas (specs top-laminas, tier-laminas y bracket-laminas). Lo ya armado vive en Mis juegos: sin `nueva` ni `desde` válidos
// se va allí, con una redirección temporal porque la dirección sigue viva con parámetros (openspec: split-play-hub-phase2, D1).
async function LaminasPage({ searchParams }: { searchParams?: Promise<{ desde?: string; nueva?: string }> }) {
  const t = await getTranslations("laminas");
  const user = await requirePageUser();
  const query = await searchParams;
  const inspirationId = parseLaminaIntent(query?.desde);
  const requested = parseListingChoice(query?.nueva, NEW_FORMS);
  if (!inspirationId && !requested) redirect(`/${await getLocale()}/me/games`);
  // `desde` puede ser un Top N o una tier list: cada lectura devuelve `null` si no es de su tipo, no se puede ver o es propia.
  const [inspiration, tierInspiration, bracketInvitation] = await Promise.all([
    inspirationId ? getLaminaInspiration(inspirationId, user.id) : null,
    inspirationId ? getTierInspiration(inspirationId, user.id) : null,
    // Un cuadro: "Arma la tuya" juega el mismo torneo (add-tournaments-phase2).
    inspirationId ? getBracketInvitation(inspirationId, user.id) : null,
  ]);
  const currentYear = currentYearIn(await getTimeZone());

  // «Arma la tuya» (`desde`) manda sobre `nueva`.
  const chosen = inspirationId || !requested ? (tierInspiration ? "tier" : bracketInvitation ? "cuadro" : "top") : requested;
  const forms: Record<(typeof NEW_FORMS)[number], ReactNode> = {
    cuadro: <BracketCreateForm />,
    tier: <TierListCreateForm inspiration={tierInspiration} />,
    top: <LaminaCreateForm currentYear={currentYear} inspiration={inspiration} />,
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col gap-6 px-4 py-12">
      <header className="flex flex-col gap-1.5">
        <Link href="/me/games" className="self-start font-data text-xs text-paper-muted transition-colors hover:text-amber">
          {t("back")}
        </Link>
        <h1 className="font-display text-2xl text-paper">{t("title")}</h1>
        <p className="font-body text-sm text-paper-muted">{t("description")}</p>
      </header>
      {bracketInvitation ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded border border-amber/40 bg-ink-surface p-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="font-display text-base text-paper">{t("tournament.invitationTitle", { title: bracketInvitation.title })}</h2>
            <p className="font-body text-sm text-paper-muted">{t("tournament.invitationText", { username: bracketInvitation.username })}</p>
          </div>
          {bracketInvitation.ownBracketId ? (
            <Link
              href={`/me/cards/${bracketInvitation.ownBracketId}`}
              className="rounded border border-amber px-4 py-2 font-display text-sm text-amber transition-colors hover:bg-amber hover:text-ink"
            >
              {t("tournament.yourBracket")}
            </Link>
          ) : (
            <PlayTournamentButton
              tournamentId={bracketInvitation.tournamentId}
              title={bracketInvitation.title}
              fromBracketId={bracketInvitation.bracketId}
            />
          )}
        </section>
      ) : null}
      {forms[chosen]}
      {/* Los demás siguen a mano, plegados: quien llegó a armar una cosa no tiene que pasar por las otras. */}
      {NEW_FORMS.filter((key) => key !== chosen).map((key) => (
        <details key={key} className="group rounded border border-ink-border">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 font-display text-sm text-paper-muted transition-colors hover:text-paper">
            {t(`community.otherForms.${FORM_LABEL[key]}`)}
          </summary>
          {forms[key]}
        </details>
      ))}
    </main>
  );
}

export default withClientMessages("me/cards/page", LaminasPage);
