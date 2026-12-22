import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GameCreateShell } from "@/components/games/GameCreateShell";
import { BracketCreateForm } from "@/components/laminas/BracketCreateForm";
import { PlayTournamentButton } from "@/components/laminas/PlayTournamentButton";
import { Link } from "@/i18n/navigation";
import { withClientMessages } from "@/i18n/client-messages";
import { parseLaminaIntent } from "@/lib/laminas/intent";
import { requirePageUser } from "@/services/auth/page-auth";
import { userHasPermission } from "@/services/auth/authorization";
import { getBracketInvitation } from "@/services/tournaments/tournaments";

// Editor propio del cuadro (openspec: separate-game-editors, spec game-editors). `?from=<id>` ("Arma la tuya", add-tournaments-phase2) invita a
// jugar el mismo torneo de otra persona; un id que no se ve, no es de un cuadro o es propio se ignora sin revelar nada.

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("duels.gameForm.titles");
  return { title: t("bracket"), robots: { index: false } };
}

async function NewBracketPage({ searchParams }: { searchParams?: Promise<{ from?: string }> }) {
  const [tLamina, tAwards, user, query] = await Promise.all([
    getTranslations("laminas"),
    getTranslations("awards"),
    requirePageUser(),
    searchParams,
  ]);
  // Los nombres de los premios van como dato: son del catálogo, no de la interfaz, y el formulario los muestra en su selector.
  const awardNames = tAwards.raw("names") as Record<string, string>;
  const canPublishOfficial = await userHasPermission(user.id, "editorial.publish");
  const inspirationId = parseLaminaIntent(query?.from);
  const invitation = inspirationId ? await getBracketInvitation(inspirationId, user.id) : null;
  return (
    <GameCreateShell kind="bracket">
      {invitation ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded border border-amber/40 bg-ink-surface p-4">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="font-display text-base text-paper">{tLamina("tournament.invitationTitle", { title: invitation.title })}</h2>
            <p className="font-body text-sm text-paper-muted">{tLamina("tournament.invitationText", { username: invitation.username })}</p>
          </div>
          {invitation.ownBracketId ? (
            <Link
              href={`/me/cards/${invitation.ownBracketId}`}
              className="rounded border border-amber px-4 py-2 font-display text-sm text-amber transition-colors hover:bg-amber hover:text-ink"
            >
              {tLamina("tournament.yourBracket")}
            </Link>
          ) : (
            <PlayTournamentButton tournamentId={invitation.tournamentId} title={invitation.title} fromBracketId={invitation.bracketId} />
          )}
        </section>
      ) : null}
      <BracketCreateForm canPublishOfficial={canPublishOfficial} awardNames={awardNames} />
    </GameCreateShell>
  );
}

export default withClientMessages("brackets/new/page", NewBracketPage);
