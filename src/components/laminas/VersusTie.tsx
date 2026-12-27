import { useTranslations } from "next-intl";
import { VERSUS_SIDES, type VersusSide } from "@/lib/brackets/versus";
import type { VersusSidesView } from "./VersusRows";

/** La pregunta final de «Canción por canción» con empate (openspec: add-versus-albums, D4): con cuál se queda. */
export function VersusTie({ sides, score, busy, onAnswer }: { sides: VersusSidesView; score: number; busy: boolean; onAnswer: (side: VersusSide) => void }) {
  const t = useTranslations("laminas.versus");
  return (
    <section aria-labelledby="versus-tie" className="flex flex-col items-center gap-3.5 rounded-xl bg-ink-surface px-4 py-6 text-center">
      <h2 id="versus-tie" className="text-balance font-display text-xl font-semibold text-paper">
        {t("tie.title", { count: score, mode: sides.mode })}
      </h2>
      <div className="flex flex-wrap justify-center gap-2.5">
        {VERSUS_SIDES.map((side) => (
          <button
            key={side}
            type="button"
            disabled={busy}
            onClick={() => onAnswer(side)}
            style={{ backgroundColor: sides[side].color, color: sides[side].ink }}
            className="min-h-[3.375rem] max-w-full break-words rounded-md px-7 font-display text-lg font-medium transition-[filter] hover:brightness-110 disabled:opacity-60"
          >
            {sides[side].name}
          </button>
        ))}
      </div>
    </section>
  );
}
