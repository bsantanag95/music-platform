import type { ReactNode, Ref } from "react";
import { useTranslations } from "next-intl";
import type { BracketDetail, BracketItem } from "@/lib/api/schemas/laminas";
import { winnerStaysState } from "@/lib/brackets/winner-stays";
import { ChampionView } from "./BracketChampion";
import { BracketFace } from "./BracketFace";

// Cómo va o cómo terminó una partida de «El que gana sigue» (openspec: add-winner-stays-format): el campeón con su racha y la mejor de la partida,
// y la cadena de quienes fueron ganando. Lo muestran la página del dueño y la pública.

type Game = Pick<BracketDetail, "title" | "entityType" | "items" | "picks">;

export const winnerStaysOf = ({ items, picks }: Pick<BracketDetail, "items" | "picks">) =>
  winnerStaysState(
    items.map((item) => item.id),
    picks,
  );

export function WinnerStaysChampion({ bracket, headingRef, children }: { bracket: Game; headingRef?: Ref<HTMLHeadingElement>; children?: ReactNode }) {
  const t = useTranslations("laminas.winnerStays.champion");
  const { reigns, best, resolved, total } = winnerStaysOf(bracket);
  const byId = new Map(bracket.items.map((item) => [item.id, item]));
  const last = reigns.at(-1);
  const champion = byId.get(last?.id ?? "");
  if (!last || !champion || resolved < total) return null;
  const top = best ? byId.get(best.id) : undefined;
  return (
    <ChampionView
      title={bracket.title}
      label={t("label", { title: bracket.title })}
      entityType={bracket.entityType}
      champion={{ id: champion.id, name: champion.target.title, artistName: champion.target.artistName, face: champion.face }}
      rivals={[]}
      headingRef={headingRef}
    >
      {/* Ganarle a uno solo es haber entrado en el último duelo. */}
      <p className="font-body text-lg text-paper">{last.beat.length === 1 && last.run === 1 ? t("last") : t("run", { count: last.run })}</p>
      {best && top ? (
        <div className="flex items-center gap-3.5" data-best-run={best.run}>
          <BracketFace face={top.face} className="size-14 text-lg" />
          <p className="flex min-w-0 flex-col font-body text-[15px] text-paper-muted">
            {best.id === last.id ? t("bestOwn") : t("bestOther")}
            <span className="font-display text-lg font-semibold leading-snug text-paper">
              {best.id === last.id ? null : `${top.target.title}: `}
              {t("bestCount", { count: best.run })}
            </span>
          </p>
        </div>
      ) : null}
      {children}
    </ChampionView>
  );
}

/** Quién fue ganando, en orden, y a quiénes venció cada uno. */
export function WinnerStaysChain({ bracket }: { bracket: Pick<BracketDetail, "items" | "picks"> }) {
  const t = useTranslations("laminas.winnerStays.chain");
  const { reigns, best } = winnerStaysOf(bracket);
  const byId = new Map<string, BracketItem>(bracket.items.map((item) => [item.id, item]));
  return (
    <ol className="flex flex-col">
      {reigns.map((reign, index) => {
        const item = byId.get(reign.id)!;
        const standing = index === reigns.length - 1;
        return (
          <li key={reign.id} data-reign={reign.beat.length} className="grid items-center gap-x-6 gap-y-3 border-t border-ink-border py-3.5 md:grid-cols-[17rem_minmax(0,1fr)]">
            <div className="flex min-w-0 items-center gap-3">
              <BracketFace face={item.face} className="size-14 text-lg" />
              <p className="flex min-w-0 flex-col">
                <span className={`line-clamp-2 break-words font-display text-base font-semibold leading-snug ${standing || reign === best ? "text-amber" : "text-paper"}`}>{item.target.title}</span>
                <span className="font-data text-xs text-paper-muted">
                  {t("won", { count: reign.beat.length })}
                  {standing ? `, ${t("standing")}` : null}
                </span>
              </p>
            </div>
            <ul aria-label={t("beat")} className="flex flex-wrap gap-x-2.5 gap-y-3">
              {reign.beat.map((id) => {
                const loser = byId.get(id)!;
                return (
                  <li key={id} className="flex w-[4.75rem] flex-col gap-1">
                    <BracketFace face={loser.face} className="size-[4.75rem] text-xl" />
                    <span className="line-clamp-2 break-words font-display text-xs leading-tight text-paper-muted">{loser.target.title}</span>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}

/** Quiénes participan, por nombre: el orden de entrada no se adelanta. */
export function WinnerStaysEntrants({ items }: { items: readonly BracketItem[] }) {
  return (
    <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" data-winner-stays-entrants>
      {[...items]
        .sort((a, b) => a.target.title.localeCompare(b.target.title))
        .map((item) => (
          <li key={item.id} className="flex min-w-0 items-center gap-3 rounded bg-ink-surface pr-3">
            <BracketFace face={item.face} className="size-12 rounded-l text-base" />
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-display text-[15px] font-medium text-paper">{item.target.title}</span>
              {item.target.artistName ? <span className="truncate font-data text-xs text-paper-muted">{item.target.artistName}</span> : null}
            </span>
          </li>
        ))}
    </ul>
  );
}
