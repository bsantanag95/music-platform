import type { getFormatter, getTranslations } from "next-intl/server";
import { stageKey } from "@/components/laminas/BracketRoundsView";
import { Link } from "@/i18n/navigation";
import { otherSide } from "@/lib/brackets/versus";
import type { MyGame } from "@/services/play/my-games";

// Tarjeta de Mis juegos (openspec: split-play-hub-phase2, spec my-games): qué es, cómo va, quién la ve y una sola acción. Solo texto, como las
// fichas de Torneos. Los textos llegan cargados desde la página.

export interface MyGameTexts {
  t: Awaited<ReturnType<typeof getTranslations<"duels.games">>>;
  tLamina: Awaited<ReturnType<typeof getTranslations<"laminas">>>;
  format: Awaited<ReturnType<typeof getFormatter>>;
}

type ActionKey = "continue" | "continueTier" | "share" | "edit" | "table" | "follow" | "crossings" | "view" | "votes";

const CARD = "flex h-full flex-col gap-2 rounded-xl border border-ink-border bg-ink-surface p-4";
const LINK = "transition-colors hover:border-amber focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber";

/** Adónde lleva y con qué palabra: lo que falta terminar, a su editor; lo terminado, donde se comparte. `null` si no se puede abrir. */
function actionOf(game: MyGame, username: string): { href: string; key: ActionKey } | null {
  if (game.kind === "duel") return { href: `/duels/${game.id}`, key: "votes" };
  if (game.kind === "league") return game.hidden ? null : { href: `/leagues/${game.id}`, key: "table" };
  if (game.kind === "live") return game.hidden ? null : { href: `/live/${game.id}`, key: game.calendar.state !== "open" ? "view" : game.versus ? "crossings" : "follow" };
  const editor = `/me/cards/${game.id}`;
  if (game.kind === "tier" && (game.tray > 0 || game.placed === 0)) return { href: editor, key: "continueTier" };
  if (game.kind === "bracket" && (game.remaining > 0 || (game.versus && !game.versus.winnerSide))) return { href: editor, key: "continue" };
  if (game.kind === "top" && game.filled < game.capacity) return { href: editor, key: "continue" };
  return game.hidden ? { href: editor, key: "edit" } : { href: `/users/${encodeURIComponent(username)}/cards/${game.id}`, key: "share" };
}

const versusKey = (game: MyGame) => (game.entityType === "release-group" ? "versusAlbums" : "versus");

/** El tipo, ya escrito. Un «Canción por canción» en vivo dice las dos cosas. */
export const kindName = (game: MyGame, t: MyGameTexts["t"]) =>
  game.kind === "live" && game.versus ? `${t("kinds.live")} · ${t(`kinds.${versusKey(game)}`)}` : t(`kinds.${kindKey(game)}`);

/** Cómo se llama el juego: «El que gana sigue» y «Canción por canción» son un cuadro por dentro, no para quien los lee. */
const kindKey = (game: MyGame) => (game.kind !== "bracket" ? game.kind : game.layout === "winner_stays" ? "winnerStays" : game.layout === "versus" ? versusKey(game) : "bracket");

export function statusOf(game: MyGame, { t, tLamina, format }: MyGameTexts): string {
  const when = (iso: string) => format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short" });
  switch (game.kind) {
    case "bracket":
      if (game.versus && game.remaining === 0) {
        const { score, winnerSide, tied } = game.versus;
        if (!winnerSide) return t("status.tie");
        return t(tied ? "status.versusTied" : "status.versusWon", { name: game.champion?.name ?? "—", own: score[winnerSide], rival: score[otherSide(winnerSide)] });
      }
      return game.remaining > 0 ? t(game.layout === "winner_stays" ? "status.duelsLeft" : "status.remaining", { count: game.remaining }) : t("status.champion", { name: game.champion?.name ?? "—" });
    case "tier":
      return game.tray > 0 ? t("status.tierTray", { placed: game.placed, tray: game.tray }) : t("status.tier", { placed: game.placed });
    case "top":
      return t("status.top", { filled: game.filled, capacity: game.capacity });
    case "league": {
      if (game.finished) return t("status.seasonFinished", { number: game.season });
      const season = t("status.season", { number: game.season });
      return game.matchday ? `${season} · ${t("status.matchday", { number: game.matchday.number, total: game.matchday.total })}` : season;
    }
    case "live": {
      const { versus } = game;
      if (versus?.score) {
        const { score, winnerSide } = versus;
        if (!winnerSide || !game.champion) return t("status.versusDraw", { own: score.a });
        const [own, rival] = [score[winnerSide], score[otherSide(winnerSide)]];
        return t(own === rival ? "status.versusByVotes" : "status.versusWon", { name: game.champion.name, own, rival });
      }
      if (game.champion) return t("status.champion", { name: game.champion.name });
      const { state, participants, startsAt, closesAt } = game.calendar;
      if (state === "finished") return t("status.ended", { date: when(closesAt) });
      if (state === "upcoming") return t("status.starts", { date: when(startsAt) });
      return `${participants === null ? t("profile.crossings", { count: versus?.crossings ?? 0 }) : tLamina(`bracket.stages.${stageKey(participants)}`)} · ${t("status.closes", { date: when(closesAt) })}`;
    }
    case "duel":
      return t("status.votes", { count: game.votes });
  }
}

export function MyGameCard({ game, username, texts }: { game: MyGame; username: string; texts: MyGameTexts }) {
  const { t, tLamina } = texts;
  const action = actionOf(game, username);
  const hidden = game.kind !== "duel" && game.hidden;
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-2 font-data text-[0.7rem] uppercase tracking-wider text-paper-muted">
        <span>{game.kind === "top" ? tLamina(`formats.${game.format}`) : kindName(game, t)}
          {game.kind === "bracket" && game.instrument ? ` · ${tLamina(`bracket.summary.${game.instrument}`, { count: game.size })}` : null}
        </span>
        {/* Ligas, en vivo y duelos son siempre públicos; una Lámina tiene la audiencia que eligió su dueño. Oculta, no la ve nadie más. */}
        {hidden ? null : <span className="shrink-0">{tLamina(`audience.${"audience" in game ? game.audience : "public"}`)}</span>}
      </span>
      <span className="break-words font-display text-lg font-semibold leading-snug text-paper">
        {game.kind === "duel" ? t("duelTitle", { a: game.a.name, b: game.b.name }) : game.title}
      </span>
      <span className="font-data text-xs text-paper-muted">{statusOf(game, texts)}</span>
      {hidden ? <span className="font-data text-xs text-paper">{t("hidden")}</span> : null}
      {action ? <span className="mt-auto pt-1 font-display text-sm text-amber">{t(`actions.${action.key}`)}</span> : null}
    </>
  );
  return action ? (
    <Link href={action.href} className={`${CARD} ${LINK}`} data-game={game.kind}>
      {body}
    </Link>
  ) : (
    <div className={CARD} data-game={game.kind}>
      {body}
    </div>
  );
}
