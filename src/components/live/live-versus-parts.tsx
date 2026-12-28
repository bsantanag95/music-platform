import { useTranslations } from "next-intl";
import type { LiveMatchView } from "@/services/live/live";

// Piezas de un «Canción por canción» en vivo que usan la votación (cliente) y el resultado (servidor). Openspec: add-versus-live.

/** Lo de cada lado de un cruce: `match.sides` va en el orden de los lados del duelo (A, B). */
export const crossingPair = (match: LiveMatchView) => {
  const song = ({ entry }: LiveMatchView["sides"][number]) => ({ id: entry.id, title: entry.name, href: entry.href });
  return { a: song(match.sides[0]), b: song(match.sides[1]) };
};

/** Señal de voto inflado de un cruce: el servidor solo la manda a quien modera. */
export function SuspiciousNote({ match }: { match: LiveMatchView }) {
  const t = useTranslations("duels.live");
  return match.sides
    .filter((side) => side.suspicious)
    .map(({ side, entry }) => (
      <p key={side} className="text-center font-data text-xs text-danger" data-live-suspicious>
        {entry.name}: {t("suspicious")}
      </p>
    ));
}
