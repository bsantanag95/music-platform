import { useTranslations } from "next-intl";
import { groupLetter, groupOfSlot, groupTables } from "@/lib/brackets/groups";
import { bracketChampion, bracketRounds, type BracketLayout, type BracketMatch, type BracketPick } from "@/lib/brackets/seed";

// Rondas de un cuadro como planilla (openspec: add-tournaments-phase1 tramo B, dirección D): una columna por ronda, cada cruce con sus
// dos participantes; el ganador resaltado y el eliminado atenuado, también para el lector de pantalla. Arriba, el campeón o «En juego».
// Sin imágenes. `onMatch`, si llega, vuelve elegible cada participante (el editor lo usa para cambiar una elección).
// En grupos (add-tournaments-phase4) van primero las tablas de cada grupo con sus seis duelos y después la eliminación.

export interface BracketViewItem {
  id: string;
  seed: number;
  title: string;
  artistName: string | null;
}

const STAGE_KEYS: Record<number, "final" | "semi" | "quarter" | "r16" | "r32" | "r64"> = {
  2: "final",
  4: "semi",
  8: "quarter",
  16: "r16",
  32: "r32",
  64: "r64",
};

export function stageKey(participants: number) {
  return STAGE_KEYS[participants] ?? "r64";
}

export function BracketRoundsView({
  items,
  picks,
  onPick,
  matchNote,
  championLabel,
  showChampion = true,
  layout = "knockout",
}: {
  items: BracketViewItem[];
  picks: BracketPick[];
  layout?: BracketLayout;
  onPick?: (match: BracketMatch, winner: string) => void;
  /** Nota bajo cada cruce: en el cuadro de la comunidad, cuántos votos lo respaldan y con qué criterio se resolvió. */
  matchNote?: (match: BracketMatch) => string | null;
  /** Etiqueta del campeón ("Campeón de la comunidad"); sin ella, "Campeón". */
  championLabel?: string;
  /** `false` si la página ya muestra al campeón aparte (torneos en vivo). */
  showChampion?: boolean;
}) {
  const t = useTranslations("laminas.bracket");
  const byId = new Map(items.map((item) => [item.id, item]));
  const ids = items.map((item) => item.id);
  const allRounds = bracketRounds(ids, picks, layout);
  const rounds = allRounds.filter((matches) => matches[0]!.round >= 1);
  const groupMatches = allRounds.find((matches) => matches[0]!.round === 0) ?? [];
  const tables = layout === "groups" ? groupTables(ids, picks) : [];
  const knockoutPending = layout === "groups" && tables.some((table) => !table.complete);
  const champion = bracketChampion(allRounds);
  const championItem = champion ? byId.get(champion) : null;

  function entrant(match: BracketMatch, id: string | null) {
    const item = id ? byId.get(id) : null;
    if (!item) return <span className="block px-2 py-1.5 font-data text-xs text-paper-muted/60">{t("tbd")}</span>;
    const won = match.winner === item.id;
    const lost = match.winner !== null && !won;
    // En un duelo de grupo perder no elimina.
    const status = won ? t("winner") : lost ? (match.round === 0 ? t("lostMatch") : t("eliminated")) : null;
    const content = (
      <>
        <span className="w-6 shrink-0 font-data text-[11px] text-paper-muted">{item.seed}</span>
        <span className={`min-w-0 flex-1 truncate font-display text-sm ${won ? "text-amber" : "text-paper"}`}>{item.title}</span>
        {status ? <span className="sr-only">, {status}</span> : null}
      </>
    );
    const className = `flex w-full items-center gap-1.5 px-2 py-1.5 text-left ${lost ? "opacity-45" : ""}`;
    if (onPick && match.a !== null && match.b !== null) {
      return (
        <button type="button" aria-pressed={won} onClick={() => onPick(match, item.id)} className={`${className} min-h-9 rounded transition-colors hover:bg-ink`}>
          {content}
        </button>
      );
    }
    return <span className={className}>{content}</span>;
  }

  return (
    <div className="flex flex-col gap-4">
      {showChampion ? (
        <p className="flex flex-col gap-0.5">
          <span className="font-data text-xs uppercase tracking-wider text-paper-muted">{championItem ? (championLabel ?? t("champion")) : t("inPlay")}</span>
          <span className={`font-display text-2xl ${championItem ? "text-amber" : "text-paper-muted"}`}>{championItem ? championItem.title : "?"}</span>
        </p>
      ) : null}
      {tables.length > 0 ? (
        <section className="flex flex-col gap-2">
          <h3 className="font-display text-lg text-paper">{t("groupsTitle")}</h3>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tables.map((table) => {
              const letter = groupLetter(table.group);
              return (
                <li key={table.group} className="flex flex-col gap-2 rounded border border-ink-border bg-ink-surface p-3">
                  <table className="w-full font-data text-xs">
                    <caption className="pb-1 text-left font-display text-sm text-paper">{t("group", { letter })}</caption>
                    <thead className="sr-only">
                      <tr>
                        <th scope="col">{t("seed", { seed: "" }).trim()}</th>
                        <th scope="col">{t("standingsLabel", { letter })}</th>
                        <th scope="col">{t("winsShort")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {table.standings.map((standing) => {
                        const item = byId.get(standing.id)!;
                        return (
                          <tr key={standing.id} className={standing.qualified ? "text-paper" : "text-paper-muted"}>
                            <td className="w-6 py-0.5 text-[11px] text-paper-muted">{item.seed}</td>
                            <td className="max-w-0 truncate py-0.5 font-display text-sm">
                              {item.title}
                              {standing.qualified ? <span className="ml-2 font-data text-[11px] text-amber">{t("qualified")}</span> : null}
                            </td>
                            <td className="w-16 py-0.5 text-right" aria-label={t("wins", { count: standing.wins })}>
                              {standing.wins}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <ul className="flex flex-col gap-1">
                    {groupMatches
                      .filter((match) => groupOfSlot(match.slot) === table.group)
                      .map((match) => (
                        <li key={match.slot} className="flex flex-col divide-y divide-ink-border rounded border border-ink-border">
                          <div className="flex divide-x divide-ink-border">
                            <span className="min-w-0 flex-1">{entrant(match, match.a)}</span>
                            <span className="min-w-0 flex-1">{entrant(match, match.b)}</span>
                          </div>
                          {matchNote?.(match) ? (
                            <span className="block px-2 py-1 font-data text-[11px] text-paper-muted">{matchNote(match)}</span>
                          ) : null}
                        </li>
                      ))}
                  </ul>
                </li>
              );
            })}
          </ul>
          <h3 className="pt-2 font-display text-lg text-paper">{t("knockoutTitle")}</h3>
          {knockoutPending ? <p className="font-data text-xs text-paper-muted">{t("knockoutPending")}</p> : null}
        </section>
      ) : null}
      <div className="relative -mx-4 overflow-x-auto px-4 pb-2">
        <ol className="flex min-w-max gap-3">
          {rounds.map((matches) => (
            <li key={matches[0]!.round} className="flex w-52 shrink-0 flex-col gap-2">
              <h3 className="font-data text-xs uppercase tracking-wider text-paper-muted">{t(`stages.${stageKey(matches.length * 2)}`)}</h3>
              <ul className="flex flex-1 flex-col justify-around gap-2">
                {matches.map((match) => (
                  <li
                    key={match.slot}
                    className="divide-y divide-ink-border rounded border border-ink-border bg-ink-surface"
                  >
                    {entrant(match, match.a)}
                    {entrant(match, match.b)}
                    {matchNote?.(match) ? (
                      <span className="block px-2 py-1 font-data text-[11px] text-paper-muted">{matchNote(match)}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
