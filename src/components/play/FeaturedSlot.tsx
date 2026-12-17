import { getFormatter, getTranslations } from "next-intl/server";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import { PlayTournamentButton } from "@/components/laminas/PlayTournamentButton";
import { AppImage } from "@/components/ui/AppImage";
import { Link } from "@/i18n/navigation";
import { groupLetter } from "@/lib/brackets/groups";
import type { DuelEntityType } from "@/lib/duels";
import type { DuelSideView } from "@/services/duels/duels";
import type { LivePage } from "@/services/live/live";
import type { FeaturedBracket } from "@/services/play/play";
import { tournamentDisplayTitle } from "./PlayTiles";

// Lo que acompaña a la tanda de duelos en la portada de Torneos (openspec: redesign-tournaments-home-phase1, spec play-hub): un cuadro
// dibujado con sus primeros cruces o, mientras se vota, un torneo en vivo.

const HEADING = "text-balance font-display text-2xl font-bold leading-tight tracking-tight text-paper";
const CTA = "inline-flex min-h-11 items-center rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover";
/** Cruces del torneo en vivo a la vista; el resto, en su página. */
const LIVE_MATCHES = 4;

/** Foto, carátula o iniciales de un participante, en un cuadrado. Decorativa: el nombre va al lado. */
function Thumb({ side, entityType, className }: { side: DuelSideView; entityType: DuelEntityType; className: string }) {
  const initials = <span className="absolute inset-0 grid place-items-center font-display text-[0.65rem] font-bold text-white/85">{side.initials}</span>;
  return (
    <span aria-hidden="true" className={`relative block shrink-0 overflow-hidden ${className}`} style={{ backgroundColor: side.color }}>
      {!side.imageUrl ? (
        initials
      ) : entityType === "artist" ? (
        <AppImage src={side.imageUrl} alt="" fill sizes="64px" className="object-cover object-[center_25%]" />
      ) : (
        <CoverThumb cover={side.imageUrl} label="" className="size-full" fallback={initials} />
      )}
    </span>
  );
}

function Entrant({ side, entityType, won, lost, note }: { side: DuelSideView; entityType: DuelEntityType; won?: boolean; lost?: boolean; note?: string }) {
  return (
    <span className={`flex h-7 items-center gap-2 overflow-hidden rounded bg-ink-surface pr-2 ${lost ? "opacity-55" : ""}`}>
      <Thumb side={side} entityType={entityType} className="size-7" />
      <span className={`min-w-0 truncate font-display text-[0.82rem] font-medium ${won ? "text-amber" : "text-paper"}`}>{side.name}</span>
      {note ? <span className="sr-only">, {note}</span> : null}
    </span>
  );
}

export async function FeaturedBracketPanel({ bracket, signedIn }: { bracket: FeaturedBracket; signedIn: boolean }) {
  const [t, title] = await Promise.all([getTranslations("duels.play"), tournamentDisplayTitle(bracket)]);
  const { preview, entityType } = bracket;
  const href = `/tournaments/${bracket.id}`;
  // Los que pasan, de a dos: el cruce siguiente de cada par.
  const nextRound = Array.from({ length: Math.ceil(preview.matches.length / 2) }, (_, index) =>
    [preview.matches[index * 2], preview.matches[index * 2 + 1]].map((match) => (match?.winner ? (match.winner === match.a.id ? match.a : match.b) : null)),
  );
  const shown = [...preview.matches.flatMap((match) => [match.a, match.b]), ...preview.groups.flat().map((entry) => entry.side)];
  return (
    <section aria-labelledby="play-bracket" data-featured-bracket className="flex min-w-0 flex-col gap-3">
      <header className="flex flex-col gap-1">
        <h2 id="play-bracket" className={HEADING}>
          <Link href={href} className="transition-colors hover:text-amber">
            {title}
          </Link>
        </h2>
        <p className="font-body text-base text-paper-muted">
          {bracket.champion ? t("bracket.champion", { name: bracket.champion.name }) : t("bracket.pending", { count: Math.max(preview.missingPlays, 1) })}
        </p>
      </header>

      {preview.groups.length > 0 ? (
        <div className="grid grid-cols-2 gap-3" role="group" aria-label={t("bracket.groupsLabel")}>
          {preview.groups.map((group, index) => (
            <div key={index} className="flex min-w-0 flex-col gap-1">
              <p className="font-data text-xs text-paper-muted">{t("bracket.group", { letter: groupLetter(index) })}</p>
              <ul className="flex flex-col gap-0.5">
                {group.map(({ side, qualified }) => (
                  <li key={side.id}>
                    <Entrant side={side} entityType={entityType} won={qualified} note={qualified ? t("bracket.qualified") : undefined} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] gap-x-6" role="group" aria-label={t("bracket.previewLabel")}>
          <ul className="flex flex-col gap-3">
            {preview.matches.map((match, index) => (
              // En el teléfono, dos cruces: lo de abajo no queda tan lejos.
              <li
                key={match.a.id}
                className={`relative flex flex-col gap-0.5 after:absolute after:left-full after:top-1/2 after:w-6 after:border-t after:border-ink-border ${index >= 2 ? "max-sm:hidden" : ""}`}
              >
                {[match.a, match.b].map((side) => (
                  <Entrant
                    key={side.id}
                    side={side}
                    entityType={entityType}
                    lost={match.winner !== null && match.winner !== side.id}
                    note={match.winner === side.id ? t("bracket.advances") : undefined}
                  />
                ))}
              </li>
            ))}
          </ul>
          {/* Repite a quienes pasan, ya dichos en su cruce. */}
          <ul aria-hidden="true" className="flex flex-col justify-around gap-3">
            {nextRound.map((pair, index) => (
              <li key={index} className={`flex flex-col gap-0.5 ${index >= 1 ? "max-sm:hidden" : ""}`}>
                {pair.map((side, position) =>
                  side ? (
                    <Entrant key={side.id} side={side} entityType={entityType} />
                  ) : (
                    <span key={position} className="flex h-7 items-center rounded border border-dashed border-ink-border px-2 font-data text-xs text-paper-muted">
                      ?
                    </span>
                  ),
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {bracket.played || !signedIn ? (
          <Link href={href} className={CTA}>
            {bracket.played ? t("bracket.see") : t("bracket.play")}
          </Link>
        ) : (
          <PlayTournamentButton tournamentId={bracket.id} title={title} label={t("bracket.play")} />
        )}
        <span className="font-data text-xs text-paper-muted">
          {bracket.recentPlays ? t("bracket.playsWeek", { count: bracket.recentPlays }) : t("plays", { count: bracket.plays })}
        </span>
      </div>
      <PhotoCredits sides={shown} collapsed />
    </section>
  );
}

export async function FeaturedLivePanel({ live }: { live: LivePage & { current: NonNullable<LivePage["current"]> } }) {
  const [t, tBracket, format] = await Promise.all([getTranslations("duels.play"), getTranslations("laminas.bracket"), getFormatter()]);
  const { round, closesAt } = live.current;
  const matches = live.matches.filter((match) => match.round === round && match.state === "open").slice(0, LIVE_MATCHES);
  return (
    <section aria-labelledby="play-live" data-featured-live className="flex min-w-0 flex-col gap-3">
      <header className="flex flex-col gap-1">
        <h2 id="play-live" className={HEADING}>
          {live.title}
        </h2>
        <p className="font-data text-xs text-paper-muted">
          <span className="text-amber">{t("liveNow")}</span> · {tBracket(`stages.${stageKey(live.size / 2 ** (round - 1))}`)} ·{" "}
          {t("liveCloses", { date: format.dateTime(new Date(closesAt), { dateStyle: "medium", timeStyle: "short" }) })}
        </p>
      </header>
      <ul className="flex flex-col">
        {matches.map((match) => {
          const [a, b] = match.sides;
          return (
            <li key={match.duelId} className="flex items-center gap-3 border-t border-ink-border py-2">
              <span className="flex shrink-0 gap-0.5 overflow-hidden rounded">
                {[a, b].map(({ entry }) => (
                  <Thumb key={entry.id} side={entry} entityType={live.entityType} className="size-11" />
                ))}
              </span>
              <span className="min-w-0 flex-1 font-display text-sm font-medium leading-snug text-paper">{t("versus", { a: a.entry.name, b: b.entry.name })}</span>
              {match.viewerSide ? <span className="shrink-0 font-data text-xs text-paper-muted">{t("voted")}</span> : null}
            </li>
          );
        })}
      </ul>
      <Link href={`/live/${live.id}`} className={`${CTA} self-start`}>
        {t("liveVote")}
      </Link>
      <PhotoCredits sides={matches.flatMap((match) => match.sides.map(({ entry }) => entry))} collapsed />
    </section>
  );
}
