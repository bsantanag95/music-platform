import type { Ref } from "react";
import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { otherSide } from "@/lib/brackets/versus";
import { versusOf } from "./VersusRows";

// Cómo terminó una partida de «Canción por canción» (openspec: add-versus-albums): el disco o el artista que ganó, en su color, con el marcador. Con empate se
// dice empate y con cuál se quedó la persona. La carátula va a 250 px como máximo, por licencia.

export function VersusResult({ bracket, headingRef }: { bracket: Pick<BracketDetail, "title" | "items" | "picks" | "versus">; headingRef?: Ref<HTMLHeadingElement> }) {
  const t = useTranslations("laminas.versus.result");
  const { versus } = bracket;
  const { winner, score, tied } = versusOf(bracket);
  if (!versus || !winner) return null;
  const [side, rival] = [versus[winner], versus[otherSide(winner)]];
  return (
    <div className="flex flex-col gap-2">
    <section
      aria-label={t("label", { title: bracket.title })}
      data-versus-winner={winner}
      style={{ backgroundColor: side.color, color: side.ink }}
      className="grid items-center gap-x-12 gap-y-6 rounded-xl p-6 sm:grid-cols-[minmax(9rem,250px)_minmax(0,1fr)] sm:p-10"
    >
      <CoverThumb cover={side.imageUrl} label="" priority className="aspect-square w-36 rounded shadow-lg sm:w-full sm:max-w-[250px]" fallback={null} />
      <div className="min-w-0 font-display">
        <p className="text-lg font-medium">{tied ? t("tiedLead") : t("lead")}</p>
        <h2 ref={headingRef} tabIndex={-1} className="mb-3 mt-1 text-balance break-words text-[clamp(2.25rem,6vw,5rem)] font-bold leading-[0.97] tracking-tight outline-none">
          {side.name}
        </h2>
        <p className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1 text-[clamp(3rem,6vw,4.5rem)] font-bold leading-none tabular-nums">
          <span className="whitespace-nowrap">{t.rich("score", { own: score[winner], rival: score[otherSide(winner)], small: (chunks) => <small className="px-1.5 text-xl font-medium">{chunks}</small> })}</span>
          <span className="text-lg font-medium leading-snug">{tied ? t("tied") : t("against", { name: rival.name })}</span>
        </p>
      </div>
    </section>
    <PhotoCredits sides={[side]} />
    </div>
  );
}
