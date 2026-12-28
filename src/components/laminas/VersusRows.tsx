import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { Link } from "@/i18n/navigation";
import type { BracketDetail, VersusSideView } from "@/lib/api/schemas/laminas";
import { VERSUS_SIDES, versusState, type VersusChoice, type VersusMode, type VersusSide, type VersusVotes } from "@/lib/brackets/versus";

// «Dos listas» (openspec: add-versus-albums, spec versus-duels): el marcador de los dos discos o artistas y, debajo, cada cruce con quién ganó. Lo
// muestran la partida propia, la pública y la página del torneo, con las elecciones de una persona o con los votos de todas.

export type VersusSidesView = Record<VersusSide, VersusSideView> & { mode: VersusMode };
export interface VersusSongView {
  id: string;
  title: string;
  href?: string;
}

/** Cómo va o terminó una partida. */
export const versusOf = ({ items, picks, versus }: Pick<BracketDetail, "items" | "picks" | "versus">) =>
  versusState(
    items.map((item) => item.id),
    picks,
    versus?.tieSide ?? null,
  );

export const versusSongs = (items: BracketDetail["items"]): VersusSongView[] => items.map((item) => ({ id: item.id, title: item.target.title }));

const tone = ({ color, ink }: VersusSideView) => ({ backgroundColor: color, color: ink });

/** El marcador en grande. Sin `score`, un signo de pregunta: todavía no se puede ver. */
export function VersusScore({ sides, score, children }: { sides: VersusSidesView; score: Record<VersusSide, number> | null; children?: ReactNode }) {
  const t = useTranslations("laminas.versus");
  return (
    <div className="flex flex-col gap-2">
    <div className="overflow-hidden rounded-xl" data-versus-score={score ? `${score.a}-${score.b}` : "hidden"}>
      <p className="sr-only">{score ? t("score", { a: sides.a.name, scoreA: score.a, b: sides.b.name, scoreB: score.b }) : t("scoreHidden", { a: sides.a.name, b: sides.b.name })}</p>
      <div aria-hidden="true" className="grid grid-cols-2 gap-1">
        {VERSUS_SIDES.map((side) => (
          <div key={side} style={tone(sides[side])} className={`flex min-w-0 items-center gap-2.5 p-2.5 sm:gap-[1.125rem] sm:px-[1.125rem] sm:py-3.5 ${side === "a" ? "flex-row-reverse text-right" : ""}`}>
            <CoverThumb cover={sides[side].imageUrl} label="" className="size-12 shrink-0 rounded sm:size-[92px]" fallback={null} />
            <span className="flex min-w-0 flex-1 flex-col font-display">
              <b className="text-[2.75rem] font-bold leading-[0.95] tracking-tight tabular-nums sm:text-[4rem]">{score ? score[side] : "?"}</b>
              <span className="break-words text-sm font-semibold leading-tight sm:text-lg">{sides[side].name}</span>
            </span>
          </div>
        ))}
      </div>
      {children ? <div className="bg-ink-surface px-4 py-3 text-center font-display text-[15px] font-medium text-paper sm:text-[17px]">{children}</div> : null}
    </div>
    <PhotoCredits sides={[sides.a, sides.b]} />
    </div>
  );
}

/** Un cruce: lo de cada lado en su columna y, al medio, su número o el reparto. */
export function VersusRow({
  sides,
  slot,
  pair,
  choice,
  vote,
  busy = false,
  onPick,
  pickLabel,
  discuss,
  children,
}: {
  sides: VersusSidesView;
  slot: number;
  pair: Record<VersusSide, VersusSongView>;
  choice: VersusChoice;
  /** Votos o porcentajes de cada lado: solo importa la proporción. */
  vote?: VersusVotes;
  busy?: boolean;
  onPick?: (side: VersusSide) => void;
  /** Nombre del botón; sin él, el título. */
  pickLabel?: (side: VersusSide) => string;
  /** Página del cruce, con sus comentarios: el medio pasa a ser un enlace. */
  discuss?: { href: string; label: string };
  /** Avisos del cruce, a lo ancho. */
  children?: ReactNode;
}) {
  const t = useTranslations("laminas.versus");
  const total = vote ? vote.a + vote.b : 0;
  const share = vote && total > 0 ? Math.round((vote.a / total) * 100) : null;
  const middle =
    share !== null ? (
      <span className="whitespace-nowrap font-display font-semibold tabular-nums text-paper">
        <span className="sr-only">{t("shareLabel", { a: share, b: 100 - share })}</span>
        <span aria-hidden="true">
          {share}
          <span className="px-0.5 text-paper-muted">–</span>
          {100 - share}
        </span>
      </span>
    ) : choice === "skip" ? (
      t("skipped")
    ) : (
      <span aria-hidden="true">{slot + 1}</span>
    );
  return (
    <li data-crossing={choice ?? "open"} className="flex flex-col gap-1">
      <div className="grid grid-cols-[minmax(0,1fr)_3.25rem_minmax(0,1fr)] items-stretch sm:grid-cols-[minmax(0,1fr)_4.5rem_minmax(0,1fr)]">
        {VERSUS_SIDES.map((side, index) => {
          const song = pair[side];
          const won = choice === side;
          const lost = choice !== null && !won;
          const cell = `flex min-h-[3.25rem] min-w-0 items-center gap-2 rounded-[7px] px-3 py-1.5 font-display text-[15px] leading-tight sm:px-4 sm:text-[17px] ${index === 0 ? "order-1 flex-row-reverse text-right" : "order-3 text-left"} ${won ? "font-semibold" : lost ? "font-medium text-paper-muted" : "bg-ink-surface font-medium text-paper"}`;
          const content = (
            <>
              <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{song.title}</span>
              {/* La marca acompaña al color: quien no lo distingue ve igual cuál ganó. */}
              {won ? (
                <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              ) : null}
              {won && !onPick ? <span className="sr-only">{t("won")}</span> : null}
            </>
          );
          const style = won ? tone(sides[side]) : undefined;
          if (onPick) {
            return (
              <button
                key={side}
                type="button"
                aria-label={pickLabel?.(side)}
                aria-pressed={won}
                aria-disabled={busy || undefined}
                onClick={() => (busy ? undefined : onPick(side))}
                style={style}
                className={`${cell} outline-offset-[-2px] hover:outline hover:outline-2 hover:outline-paper-muted`}
              >
                {content}
              </button>
            );
          }
          return song.href ? (
            <Link key={side} href={song.href} style={style} className={`${cell} underline-offset-4 hover:underline`}>
              {content}
            </Link>
          ) : (
            <span key={side} style={style} className={cell}>
              {content}
            </span>
          );
        })}
        {discuss ? (
          <Link href={discuss.href} className="order-2 grid place-items-center text-center font-data text-[13px] text-paper-muted underline decoration-dotted underline-offset-4 hover:text-paper sm:text-sm">
            {middle}
            <span className="sr-only">{discuss.label}</span>
          </Link>
        ) : (
          <span className="order-2 grid place-items-center text-center font-data text-[13px] text-paper-muted sm:text-sm">{middle}</span>
        )}
      </div>
      {children}
    </li>
  );
}

/** Los cruces en dos columnas. Con `votes` muestra el reparto; con `onPick`, cada canción es un botón. */
export function VersusRows({
  sides,
  songs,
  choices,
  votes,
  busy = false,
  onPick,
}: {
  sides: VersusSidesView;
  /** De a pares, como se guardan: A1, B1, A2, B2… */
  songs: readonly VersusSongView[];
  /** Quién ganó cada cruce. */
  choices: readonly VersusChoice[];
  votes?: readonly VersusVotes[];
  busy?: boolean;
  onPick?: (slot: number, side: VersusSide) => void;
}) {
  const t = useTranslations("laminas.versus");
  return (
    <ol className="flex flex-col gap-1" aria-label={t("rows")}>
      {choices.map((choice, slot) => (
        <VersusRow
          key={slot}
          sides={sides}
          slot={slot}
          pair={{ a: songs[slot * 2]!, b: songs[slot * 2 + 1]! }}
          choice={choice}
          vote={votes?.[slot]}
          busy={busy}
          onPick={onPick && ((side) => onPick(slot, side))}
        />
      ))}
    </ol>
  );
}
