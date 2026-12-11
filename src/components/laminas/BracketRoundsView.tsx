import { useTranslations } from "next-intl";
import { bracketChampion, bracketRounds, type BracketMatch, type BracketPick } from "@/lib/brackets/seed";

// Rondas de un cuadro como planilla (openspec: add-tournaments-phase1 tramo B, dirección D): una columna por ronda, cada cruce con sus
// dos participantes; el ganador resaltado y el eliminado atenuado, también para el lector de pantalla. Arriba, el campeón o «En juego».
// Sin imágenes. `onMatch`, si llega, vuelve elegible cada participante (el editor lo usa para cambiar una elección).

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
}: {
  items: BracketViewItem[];
  picks: BracketPick[];
  onPick?: (match: BracketMatch, winner: string) => void;
  /** Nota bajo cada cruce: en el cuadro de la comunidad, cuántos votos lo respaldan y con qué criterio se resolvió. */
  matchNote?: (match: BracketMatch) => string | null;
  /** Etiqueta del campeón ("Campeón de la comunidad"); sin ella, "Campeón". */
  championLabel?: string;
}) {
  const t = useTranslations("laminas.bracket");
  const byId = new Map(items.map((item) => [item.id, item]));
  const rounds = bracketRounds(
    items.map((item) => item.id),
    picks,
  );
  const champion = bracketChampion(rounds);
  const championItem = champion ? byId.get(champion) : null;

  function entrant(match: BracketMatch, id: string | null) {
    const item = id ? byId.get(id) : null;
    if (!item) return <span className="block px-2 py-1.5 font-data text-xs text-paper-muted/60">{t("tbd")}</span>;
    const won = match.winner === item.id;
    const lost = match.winner !== null && !won;
    const status = won ? t("winner") : lost ? t("eliminated") : null;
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
      <p className="flex flex-col gap-0.5">
        <span className="font-data text-xs uppercase tracking-wider text-paper-muted">{championItem ? (championLabel ?? t("champion")) : t("inPlay")}</span>
        <span className={`font-display text-2xl ${championItem ? "text-amber" : "text-paper-muted"}`}>{championItem ? championItem.title : "?"}</span>
      </p>
      <div className="-mx-4 overflow-x-auto px-4 pb-2">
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
