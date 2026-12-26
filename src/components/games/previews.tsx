"use client";

import { useTranslations } from "next-intl";
import { BracketFace } from "@/components/laminas/BracketFace";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import { groupLetter } from "@/lib/brackets/groups";
import type { PreviewMatch } from "@/lib/games/preview";
import { LEAGUE_LIMITS, standingZone } from "@/lib/leagues/rules";
import type { Entrant } from "./entrants";

// Cómo queda el juego que se está armando (openspec: redesign-game-creation-forms, D1). Solo dibujan: los cruces, los grupos y las zonas les
// llegan de las funciones con las que se arma el juego de verdad.

type Roster = ReadonlyMap<string, Entrant>;

const SLOT = "flex h-6 min-w-0 items-center gap-1.5 rounded px-1 font-display text-[12.5px] font-medium";

/** Un lugar: quién lo ocupa, libre o vacío hasta que se juegue la ronda anterior. */
function Slot({ entrant, empty }: { entrant: Entrant | undefined; empty?: string }) {
  if (entrant) {
    return (
      <span className={`${SLOT} bg-ink text-paper`}>
        <BracketFace face={entrant.face} className="size-[18px] rounded-sm text-[8px]" />
        <span className="truncate">{entrant.title}</span>
      </span>
    );
  }
  return <span className={`${SLOT} border border-dashed border-paper-muted/35 px-2 font-normal text-paper-muted`}>{empty}</span>;
}

/** Cruces de eliminación, ronda por ronda. `closes`: cuándo cierra cada una, en un torneo en vivo. */
export function BracketPreview({ rounds, roster, closes }: { rounds: readonly PreviewMatch[][]; roster: Roster; closes?: readonly string[] }) {
  const t = useTranslations("duels.gameForm");
  const tBracket = useTranslations("laminas.bracket");
  const long = (rounds[0]?.length ?? 0) > 8;
  return (
    // Con 32 o más, la zona se desplaza sola en vez de achicar el texto.
    <div
      className={`flex gap-2.5 overflow-x-auto ${long ? "max-h-[26rem] overflow-y-auto" : ""}`}
      {...(long ? { tabIndex: 0, role: "region", "aria-label": t("preview.label") } : {})}
      data-bracket-preview
    >
      {rounds.map((matches, index) => (
        <div key={index} className={`flex min-w-0 flex-col ${index === 0 ? "flex-[2.4_0_160px]" : "flex-[1_0_76px]"}`}>
          <p className="min-h-10 font-display text-xs font-medium leading-tight text-paper">
            {tBracket(`stages.${stageKey(matches.length * 2)}`)}
            {closes?.[index] ? <span className="block font-data text-[11px] font-normal text-paper-muted">{t("preview.closes", { date: closes[index] })}</span> : null}
          </p>
          <div className="flex flex-1 flex-col justify-around gap-1.5">
            {matches.map((match) => (
              <div key={match.slot} className="grid gap-0.5 border-l-2 border-ink-border pl-1.5" data-preview-match>
                <Slot entrant={match.a ? roster.get(match.a) : undefined} empty={index === 0 ? t("preview.free") : undefined} />
                {match.bye ? (
                  <span className="flex h-6 items-center pl-1 font-data text-[11.5px] text-paper-muted">{t("preview.bye")}</span>
                ) : (
                  <Slot entrant={match.b ? roster.get(match.b) : undefined} empty={index === 0 ? t("preview.free") : undefined} />
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** «El que gana sigue»: el primer duelo y quiénes van entrando. Sin `sequence` (al azar) nadie sabe el orden: lugares tapados. */
export function EntryPreview({ sequence, roster }: { sequence: readonly string[] | null; roster: Roster }) {
  const t = useTranslations("duels.gameForm.preview");
  const side = (index: number) => {
    const entrant = roster.get(sequence?.[index] ?? "");
    return (
      <div className="flex min-w-0 flex-col items-center gap-2 text-center font-display text-[15px] font-semibold leading-tight text-paper">
        {entrant ? (
          <BracketFace face={entrant.face} className="size-28 text-4xl sm:size-32" />
        ) : (
          <span aria-hidden="true" className="flex size-28 items-center justify-center rounded border border-dashed border-paper-muted/50 text-4xl text-paper-muted sm:size-32">
            ?
          </span>
        )}
        <span className={`line-clamp-2 max-w-full break-words ${entrant ? "" : "text-paper-muted"}`}>{entrant ? entrant.title : t(sequence ? "free" : "surprise")}</span>
      </div>
    );
  };
  return (
    <div className="flex flex-col gap-4" data-entry-preview>
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
        {side(0)}
        <span aria-hidden="true" className="mt-12 font-display text-lg font-bold text-amber">
          {t("or")}
        </span>
        {side(1)}
      </div>
      {!sequence ? (
        <p className="font-body text-[15px] text-paper-muted">{t("shuffled")}</p>
      ) : sequence.length > 2 ? (
        <div className="flex flex-col gap-2">
          <p className="font-data text-[13px] text-paper-muted">{t("then")}</p>
          <ol start={3} className="flex flex-col gap-0.5">
            {sequence.slice(2).map((id, index) => (
              <li key={id} className="flex items-center gap-2">
                <span className="w-5 shrink-0 text-right font-data text-xs text-paper-muted">{index + 3}</span>
                <span className="min-w-0 flex-1">
                  <Slot entrant={roster.get(id)} />
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : null}
    </div>
  );
}

export function GroupsPreview({ groups, roster }: { groups: ReadonlyArray<ReadonlyArray<string | null>>; roster: Roster }) {
  const t = useTranslations("duels.gameForm");
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        {groups.map((members, group) => (
          <div key={group} className="flex min-w-0 flex-col gap-0.5">
            <h3 className="mb-0.5 font-display text-[13px] font-semibold text-paper">{t("preview.group", { letter: groupLetter(group) })}</h3>
            {members.map((id, position) => (
              <Slot key={position} entrant={id ? roster.get(id) : undefined} empty={t("preview.free")} />
            ))}
          </div>
        ))}
      </div>
      <p className="font-data text-[13px] text-paper-muted">{t("preview.groupsPass")}</p>
    </div>
  );
}

/** La tabla de cada división, en cero, con los puestos que suben y bajan. */
export function LeaguePreview({ divisions, names, spots }: { divisions: ReadonlyArray<readonly Entrant[]>; names: readonly string[]; spots: number }) {
  const t = useTranslations("duels.gameForm");
  return (
    <div className="flex flex-col gap-4">
      {divisions.map((entrants, index) => {
        const size = Math.max(entrants.length, LEAGUE_LIMITS.minDivisionSize);
        return (
          <div key={index} className="flex flex-col gap-0.5" data-preview-division>
            {divisions.length > 1 ? <h3 className="mb-0.5 font-display text-[13px] font-semibold text-paper">{names[index]}</h3> : null}
            <ol className="flex flex-col gap-0.5">
              {Array.from({ length: size }, (_, position) => {
                const entrant = entrants[position];
                const zone = standingZone(position + 1, size, index + 1, divisions.length, spots);
                return (
                  <li key={entrant?.id ?? position} className="flex items-center gap-2">
                    <span className="w-5 shrink-0 text-right font-data text-xs text-paper-muted">{position + 1}</span>
                    <span className="min-w-0 flex-1">
                      <Slot entrant={entrant} empty={t("preview.free")} />
                    </span>
                    <span className={`shrink-0 text-right font-data text-xs ${zone === "promotion" ? "text-amber" : zone === "relegation" ? "text-danger" : "text-paper-muted"}`}>
                      {zone ? `${zone === "promotion" ? "↑" : "↓"} ${t(zone === "promotion" ? "preview.up" : "preview.down")}` : t("preview.points")}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        );
      })}
    </div>
  );
}
