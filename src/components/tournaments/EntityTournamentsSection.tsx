import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { VERSUS_MODES, type VersusMode } from "@/lib/brackets/versus";
import type { TournamentEntityType } from "@/db/schema";
import { participantKind } from "@/lib/musicians";
import { getEntityTournaments, type EntityTournaments } from "@/services/tournaments/tournaments";

// Sección «Torneos» de artista, disco y canción (openspec: add-tournaments-phase2, spec entity-tournaments-section): palmarés de la
// comunidad (campeón o finalista en torneos con página y 3 jugadas o más), en cuántos torneos aparece y sus duelos con «Vota ahora».
// En el artista va como un bloque de la sección Comunidad (openspec: redesign-artist-community-board): mismo contenido, otro marco.
// Suma lo que dicen los cuadros de quienes jugaron, todos y sin nombres, y «Lo coronaron» solo con los cuadros que quien mira puede ver
// (openspec: add-entity-tournament-stats). El reparto de un duelo solo para quien votó. Sin nada que mostrar no se renderiza. Lee lo guardado: no pide nada a MusicBrainz.

interface EntityRef {
  entityType: TournamentEntityType;
  entityId: string;
  viewerId: string | null;
}

const isEmpty = (data: EntityTournaments) =>
  data.palmares.length === 0 && data.tournamentCount === 0 && data.duels.length === 0 && data.versus.length === 0 && data.players === null;

/** Sección propia, en disco y canción. */
export async function EntityTournamentsSection({ entityType, entityId, viewerId }: EntityRef) {
  const data = await getEntityTournaments(entityType, entityId, viewerId);
  if (isEmpty(data)) return null;
  const t = await getTranslations("laminas.tournament.section");
  return (
    <section aria-labelledby="entity-tournaments-heading" className="flex w-full max-w-3xl flex-col gap-4 border-t border-ink-border pt-8">
      <header className="flex flex-col gap-1">
        <h2 id="entity-tournaments-heading" className="font-display text-2xl text-paper">
          {t("heading")}
        </h2>
        <Presence count={data.tournamentCount} />
      </header>
      <TournamentsContent entityType={entityType} data={data} />
    </section>
  );
}

/** Lo mismo como bloque de la sección Comunidad del artista. `null` si no hay nada: la sección lo usa para saber si mostrarse. */
export async function loadArtistTournamentsBlock(artistId: string, viewerId: string | null) {
  const data = await getEntityTournaments("artist", artistId, viewerId);
  if (isEmpty(data)) return null;
  const t = await getTranslations("laminas.tournament.section");
  return (
    <section aria-labelledby="entity-tournaments-heading" className="flex flex-col gap-3">
      <header className="flex flex-col gap-1">
        <h3 id="entity-tournaments-heading" className="font-display text-lg text-paper">
          {t("blockHeading")}
        </h3>
        <Presence count={data.tournamentCount} />
      </header>
      <TournamentsContent entityType="artist" data={data} nested />
    </section>
  );
}

async function Presence({ count }: { count: number }) {
  if (count === 0) return null;
  const t = await getTranslations("laminas.tournament.section");
  return <p className="font-body text-sm text-paper-muted">{t("presence", { count })}</p>;
}

async function TournamentsContent({
  entityType,
  data,
  nested = false,
}: {
  entityType: TournamentEntityType;
  data: EntityTournaments;
  /** Dentro de un bloque con h3: el subtítulo de los duelos baja un nivel. */
  nested?: boolean;
}) {
  const t = await getTranslations("laminas.tournament.section");
  const tTournament = await getTranslations("laminas.tournament");
  const tChain = await getTranslations("laminas.winnerStays");
  const SubHeading = nested ? "h4" : "h3";
  return (
    <>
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
                  {entry.title ?? tTournament(`generatedTitle.${participantKind(entityType, entry.instrument)}`, { count: entry.size })}
                </span>
                <span className="font-data text-xs text-paper-muted">{tTournament("plays", { count: entry.plays })}</span>
                {entry.layout === "winner_stays" ? <span className="basis-full font-data text-xs text-paper-muted">{tChain("name")}</span> : null}
                {/* El título propio puede no decir el instrumento; el generado ya lo dice. En su propia línea: la columna es angosta. */}
                {entry.instrument && entry.title ? (
                  <span className="basis-full font-data text-xs text-paper-muted">{tTournament(`generatedTitle.${entry.instrument}`, { count: entry.size })}</span>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {VERSUS_MODES.map((mode) => {
        const duels = data.versus.filter((versus) => versus.mode === mode);
        return duels.length > 0 ? <VersusBlock key={mode} mode={mode} duels={duels} SubHeading={SubHeading} /> : null;
      })}

      {data.players ? <PlayersBlock data={data} SubHeading={SubHeading} /> : null}

      {data.duels.length > 0 ? (
        <div className="flex flex-col gap-2">
          <SubHeading className="font-data text-xs uppercase tracking-wider text-paper-muted">{t("duels")}</SubHeading>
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
    </>
  );
}

/** Los duelos «Canción por canción» de un disco o un artista, con el marcador de la comunidad visto desde él (add-versus-albums, add-versus-artists). */
async function VersusBlock({ mode, duels, SubHeading }: { mode: VersusMode; duels: EntityTournaments["versus"]; SubHeading: "h3" | "h4" }) {
  const [t, tVersus, tTournament] = await Promise.all([getTranslations("laminas.tournament.section"), getTranslations("laminas.versus"), getTranslations("laminas.tournament")]);
  return (
    <div className="flex flex-col gap-2">
      <SubHeading className="font-data text-xs uppercase tracking-wider text-paper-muted">{tVersus("name", { mode })}</SubHeading>
      <ul className="flex flex-col gap-2">
        {duels.map(({ tournamentId, rival, plays, community }) => (
          <li key={tournamentId}>
            <Link
              href={`/tournaments/${tournamentId}`}
              className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 rounded border border-ink-border bg-ink-surface px-3 py-2 transition-colors hover:border-amber"
            >
              <span className="min-w-0 flex-1 truncate font-display text-sm text-paper">{t("against", { rival })}</span>
              <span className="font-data text-xs text-paper-muted">{tTournament("plays", { count: plays })}</span>
              {community ? (
                <span className="font-data text-xs text-paper">{tVersus(community.won === null ? "album.tied" : community.won ? "album.won" : "album.lost", { own: community.own, rival: community.rival })}</span>
              ) : (
                <span className="font-data text-xs text-amber">{tVersus("play")}</span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** «Lo que dicen los cuadros» y «Lo coronaron». Exportado para los tests. */
export async function PlayersBlock({ data, SubHeading }: { data: EntityTournaments; SubHeading: "h3" | "h4" }) {
  const players = data.players!;
  const t = await getTranslations("laminas.tournament.section");
  const parts = [
    t("playersChampion", { count: players.champion, finished: players.finished }),
    t("playersFinals", { count: players.finals }),
    ...(players.played > 0 ? [t("playersWon", { percent: Math.round((players.won / players.played) * 100) })] : []),
    t("playersTournaments", { count: players.tournaments }),
  ];
  const crowned = data.crownedBy;
  return (
    <div className="flex flex-col gap-2">
      <SubHeading className="font-data text-xs uppercase tracking-wider text-paper-muted">{t("players")}</SubHeading>
      <p className="font-body text-sm text-paper">{parts.join(" · ")}</p>
      {crowned ? (
        <div className="flex flex-col gap-2">
          <p className="flex flex-wrap items-baseline gap-x-2 font-data text-xs text-paper-muted">
            <span className="uppercase tracking-wider">{t("crownedBy")}</span>
            <span>{crowned.visible > 0 ? t("crownedCount", { visible: crowned.visible, total: players.champion }) : t("crownedHidden", { count: players.champion })}</span>
          </p>
          {crowned.brackets.length > 0 ? (
            <ul className="flex flex-col gap-1.5" aria-label={t("crownedBy")}>
              {crowned.brackets.map((bracket) => (
                <li key={bracket.id}>
                  <Link
                    href={`/users/${bracket.username}/cards/${bracket.id}`}
                    className="flex flex-wrap items-baseline gap-x-3 rounded border border-ink-border bg-ink-surface px-3 py-1.5 transition-colors hover:border-amber"
                  >
                    <span className="font-data text-xs text-amber">@{bracket.username}</span>
                    <span className="min-w-0 flex-1 truncate font-display text-sm text-paper">{bracket.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
