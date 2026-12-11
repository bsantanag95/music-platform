import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { TournamentEntityType } from "@/db/schema";
import { getEntityTournaments } from "@/services/tournaments/tournaments";

// Sección «Torneos» de artista, disco y canción (openspec: add-tournaments-phase2, spec entity-tournaments-section): palmarés de la
// comunidad (campeón o finalista en torneos con página y 3 jugadas o más), en cuántos torneos aparece y sus duelos con «Vota ahora».
// El reparto de un duelo solo para quien votó. Sin nada que mostrar no se renderiza. Lee lo guardado: no pide nada a MusicBrainz.

export async function EntityTournamentsSection({
  entityType,
  entityId,
  viewerId,
}: {
  entityType: TournamentEntityType;
  entityId: string;
  viewerId: string | null;
}) {
  const data = await getEntityTournaments(entityType, entityId, viewerId);
  if (data.palmares.length === 0 && data.tournamentCount === 0 && data.duels.length === 0) return null;
  const t = await getTranslations("laminas.tournament.section");
  const tTournament = await getTranslations("laminas.tournament");

  return (
    <section aria-labelledby="entity-tournaments-heading" className="flex w-full max-w-3xl flex-col gap-4 border-t border-ink-border pt-8">
      <header className="flex flex-col gap-1">
        <h2 id="entity-tournaments-heading" className="font-display text-2xl text-paper">
          {t("heading")}
        </h2>
        {data.tournamentCount > 0 ? <p className="font-body text-sm text-paper-muted">{t("presence", { count: data.tournamentCount })}</p> : null}
      </header>

      {data.palmares.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-label={t("palmares")}>
          {data.palmares.map((entry) => (
            <li key={entry.tournamentId}>
              <Link
                href={`/tournaments/${entry.tournamentId}`}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded border border-ink-border bg-ink-surface px-3 py-2 transition-colors hover:border-amber"
              >
                <span className={`font-data text-xs uppercase tracking-wider ${entry.place === "champion" ? "text-amber" : "text-paper-muted"}`}>
                  {entry.place === "champion" ? t("champion") : t("finalist")}
                </span>
                <span className="min-w-0 flex-1 truncate font-display text-sm text-paper">
                  {entry.title ?? tTournament(`generatedTitle.${entityType}`, { count: entry.size })}
                </span>
                <span className="font-data text-xs text-paper-muted">{tTournament("plays", { count: entry.plays })}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {data.duels.length > 0 ? (
        <div className="flex flex-col gap-2">
          <h3 className="font-data text-xs uppercase tracking-wider text-paper-muted">{t("duels")}</h3>
          <ul className="flex flex-col gap-2">
            {data.duels.map((duel) => (
              <li key={duel.id}>
                <Link
                  href={`/duels/${duel.id}`}
                  className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded border border-ink-border bg-ink-surface px-3 py-2 transition-colors hover:border-amber"
                >
                  <span className="min-w-0 flex-1 truncate font-display text-sm text-paper">{t("against", { rival: duel.rival.name })}</span>
                  <span className="font-data text-xs text-paper-muted">{t("votes", { count: duel.totalVotes })}</span>
                  {duel.percent !== null ? (
                    <span className="font-data text-xs text-paper">{t("percent", { percent: duel.percent })}</span>
                  ) : (
                    <span className="font-data text-xs text-amber">{t("voteNow")}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
