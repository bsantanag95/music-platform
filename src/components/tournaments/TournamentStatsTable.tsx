import { useTranslations } from "next-intl";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import { Link } from "@/i18n/navigation";
import type { TournamentPage } from "@/services/tournaments/tournaments";

// Estadísticas por participante de un torneo de cuadro (openspec: add-tournament-stats). Lo que se muestra ya viene ordenado y solo
// desde las jugadas mínimas: sin nombres de quienes jugaron, y sin cifras que dejen ver un cuadro privado.

const percent = (part: number, total: number) => Math.round((part / total) * 100);

export function TournamentStatsTable({
  stats,
  subtitleOf,
}: {
  stats: NonNullable<TournamentPage["stats"]>;
  subtitleOf: (side: { id: string; artistName: string | null }) => string | null;
}) {
  const t = useTranslations("laminas.tournament.stats");
  const tBracket = useTranslations("laminas.bracket");
  const { finished, finalRound } = stats;
  // 0: fase de grupos; 1..finalRound: la ronda en la que queda; finalRound + 1: campeón.
  const reach = (round: number | null) => {
    if (round === null) return "—";
    if (round > finalRound) return tBracket("champion");
    if (round === 0) return tBracket("stages.groups");
    return tBracket(`stages.${stageKey(2 ** (finalRound - round + 1))}`);
  };

  return (
    <>
      <div className="overflow-x-auto rounded border border-ink-border">
        <table className="w-full min-w-[34rem] border-collapse text-left">
          <thead>
            <tr className="border-b border-ink-border font-data text-[11px] uppercase tracking-wide text-paper-muted">
              <th scope="col" className="sticky left-0 bg-ink px-3 py-2 font-normal">
                {t("participant")}
              </th>
              <th scope="col" className="px-3 py-2 text-right font-normal">
                {t("champion")}
              </th>
              <th scope="col" className="px-3 py-2 text-right font-normal">
                {t("finals")}
              </th>
              <th scope="col" className="px-3 py-2 text-right font-normal">
                {t("matches")}
              </th>
              <th scope="col" className="px-3 py-2 font-normal">
                {t("reach")}
              </th>
            </tr>
          </thead>
          <tbody>
            {stats.rows.map((row) => (
              <tr key={row.side.id} className="border-b border-ink-border last:border-b-0">
                <th scope="row" className="sticky left-0 max-w-[14rem] bg-ink px-3 py-2 text-left font-normal">
                  <Link href={row.side.href} className="block truncate font-display text-sm text-paper hover:text-amber">
                    {row.side.name}
                  </Link>
                  {subtitleOf(row.side) ? <span className="block truncate font-data text-xs text-paper-muted">{subtitleOf(row.side)}</span> : null}
                </th>
                <td className="whitespace-nowrap px-3 py-2 text-right font-data text-sm tabular-nums text-paper">
                  {finished > 0 ? t("share", { count: row.champion, percent: percent(row.champion, finished) }) : "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-data text-sm tabular-nums text-paper">
                  {finished > 0 ? t("share", { count: row.finals, percent: percent(row.finals, finished) }) : "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-2 text-right font-data text-sm tabular-nums text-paper">
                  {row.played > 0 ? t("record", { won: row.won, played: row.played, percent: percent(row.won, row.played) }) : "—"}
                </td>
                <td className="whitespace-nowrap px-3 py-2 font-data text-sm text-paper">{reach(row.typicalRound)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="font-data text-xs text-paper-muted">{t("hint", { count: finished })}</p>
    </>
  );
}
