import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { groupLetter, groupOfSlot, type GroupTable } from "@/lib/brackets/groups";
import type { BracketMatch } from "@/lib/brackets/seed";

// Tabla de cada grupo con sus seis duelos (openspec: add-tournaments-phase4), compartida por la planilla del torneo (`BracketRoundsView`) y
// el cuadro de una persona (`BracketBoard`). Cada uno dibuja a sus participantes: aquí solo van la tabla y el orden.

export function BracketGroupTables({
  tables,
  matches,
  seedOf,
  renderName,
  renderEntrant,
  isCurrent = () => false,
  matchNote,
  className = "grid gap-3 sm:grid-cols-2 lg:grid-cols-3",
}: {
  tables: GroupTable[];
  /** Duelos de la fase de grupos; vacío si solo interesan las tablas (un cuadro sin jugar). */
  matches: BracketMatch[];
  seedOf: (id: string) => number;
  renderName: (id: string) => ReactNode;
  renderEntrant: (match: BracketMatch, id: string | null) => ReactNode;
  /** El próximo duelo por jugar, para resaltarlo. */
  isCurrent?: (match: BracketMatch) => boolean;
  matchNote?: (match: BracketMatch) => string | null;
  className?: string;
}) {
  const t = useTranslations("laminas.bracket");
  return (
    <ul className={className}>
      {tables.map((table) => {
        const letter = groupLetter(table.group);
        const own = matches.filter((match) => groupOfSlot(match.slot) === table.group);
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
                {table.standings.map((standing) => (
                  <tr key={standing.id} className={standing.qualified ? "text-paper" : "text-paper-muted"}>
                    <td className="w-6 py-0.5 text-[11px] text-paper-muted">{seedOf(standing.id)}</td>
                    <td className="max-w-0 truncate py-0.5 font-display text-sm">
                      {renderName(standing.id)}
                      {standing.qualified ? <span className="ml-2 font-data text-[11px] text-amber">{t("qualified")}</span> : null}
                    </td>
                    <td className="w-10 py-0.5 text-right" aria-label={t("wins", { count: standing.wins })}>
                      {standing.wins}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {own.length > 0 ? (
              <ul className="flex flex-col gap-1">
                {own.map((match) => (
                  <li
                    key={match.slot}
                    data-current={isCurrent(match) || undefined}
                    className="flex flex-col divide-y divide-ink-border rounded border border-ink-border data-[current]:border-amber"
                  >
                    <div className="flex divide-x divide-ink-border">
                      <span className="min-w-0 flex-1">{renderEntrant(match, match.a)}</span>
                      <span className="min-w-0 flex-1">{renderEntrant(match, match.b)}</span>
                    </div>
                    {matchNote?.(match) ? <span className="block px-2 py-1 font-data text-[11px] text-paper-muted">{matchNote(match)}</span> : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
