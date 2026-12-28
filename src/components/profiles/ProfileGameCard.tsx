import type { getFormatter, getTranslations } from "next-intl/server";
import { SideImage } from "@/components/duels/SideImage";
import { kindName, statusOf } from "@/components/play/MyGameCard";
import { Link } from "@/i18n/navigation";
import type { DuelSideView } from "@/services/duels/duels";
import type { MyGame } from "@/services/play/my-games";

// Tarjeta de un juego en el perfil y en `/users/<nombre>/games` (openspec: redesign-profile-tournaments, propuesta A «Vitrina»): una imagen con el
// estado encima, el tipo, el título y una línea de datos. Toda la tarjeta es un solo enlace a la página del juego. Los textos llegan cargados.

export interface ProfileGameTexts {
  t: Awaited<ReturnType<typeof getTranslations<"duels.games">>>;
  tLamina: Awaited<ReturnType<typeof getTranslations<"laminas">>>;
  format: Awaited<ReturnType<typeof getFormatter>>;
}

/** Ancho de la tarjeta: un tercio de 80rem en escritorio, la mitad en tableta y casi todo el teléfono. */
const SIZES = { full: "(min-width: 1024px) 400px, (min-width: 640px) 50vw, 80vw", half: "(min-width: 1024px) 200px, (min-width: 640px) 25vw, 40vw" };

/** Adónde lleva. `null` si no hay página que abrir (una liga o un torneo en vivo ocultos, que solo ve su dueña). */
export function profileGameHref(game: MyGame, username: string): string | null {
  switch (game.kind) {
    case "duel":
      return `/duels/${game.id}`;
    case "league":
      return game.hidden ? null : `/leagues/${game.id}`;
    case "live":
      return game.hidden ? null : `/live/${game.id}`;
    default:
      return game.hidden ? `/me/cards/${game.id}` : `/users/${encodeURIComponent(username)}/cards/${game.id}`;
  }
}

/** El campeón, si lo hay. */
function championOf(game: MyGame): DuelSideView | null {
  return game.kind === "bracket" || game.kind === "live" ? game.champion : null;
}

/** Las caras que se ven en la imagen: el campeón solo, los dos lados de un duelo o hasta cuatro participantes. */
export function shownFaces(game: MyGame): DuelSideView[] {
  const champion = championOf(game);
  if (champion) return [champion];
  if (game.kind === "duel") return [game.a, game.b];
  const faces = game.faces ?? [];
  return faces.length >= 4 ? faces.slice(0, 4) : faces.slice(0, 2);
}

/** Lo que va sobre la imagen: lo que más importa del estado. */
function chipOf(game: MyGame, texts: ProfileGameTexts): { text: string; tone: "champion" | "live" | "plain" } | null {
  const { t } = texts;
  const champion = championOf(game);
  if (game.kind === "bracket" && game.versus && game.remaining === 0) return { text: statusOf(game, texts), tone: champion ? "champion" : "plain" };
  if (game.kind === "live" && game.versus?.score) return { text: statusOf(game, texts), tone: champion ? "champion" : "plain" };
  if (champion) return { text: t("status.champion", { name: champion.name }), tone: "champion" };
  if (game.kind === "bracket" && game.remaining > 0) return { text: t(game.layout === "winner_stays" ? "status.duelsLeft" : "status.remaining", { count: game.remaining }), tone: "plain" };
  if (game.kind === "live" && game.calendar.state === "open") return { text: t("profile.votingNow"), tone: "live" };
  if (game.kind === "live" && game.calendar.state === "upcoming") return { text: t("profile.upcoming"), tone: "plain" };
  if (game.kind === "league" && game.matchday) return { text: t("profile.votingNow"), tone: "live" };
  return null;
}

const CHIP = {
  champion: "bg-amber text-ink",
  live: "border border-amber bg-ink/80 text-amber",
  plain: "border border-ink-border bg-ink/80 text-paper",
} as const;

export function ProfileGameCard({ game, username, own, texts }: { game: MyGame; username: string; own: boolean; texts: ProfileGameTexts }) {
  const { t, tLamina } = texts;
  const href = profileGameHref(game, username);
  const hidden = game.kind !== "duel" && game.hidden;
  const faces = shownFaces(game);
  const chip = chipOf(game, texts);
  const single = faces.length === 1;
  // «Canción por canción» se ve por sus dos lados.
  const versus = (game.kind === "bracket" || game.kind === "live") && game.versus !== null;
  const title = game.kind === "duel" ? t("duelTitle", { a: game.a.name, b: game.b.name }) : game.title;
  // Un cuadro dice cuántos participantes tiene; lo demás, su estado (ronda, jornada, votos).
  // Un cuadro de músicos ya dice cuántos e instrumento en el tipo («32 guitarristas»).
  const meta =
    game.kind === "bracket" ? (game.instrument ? null : game.versus ? t("profile.crossings", { count: game.size / 2 }) : t(`profile.entrants.${game.entityType}`, { count: game.size })) : game.kind === "live" && game.versus?.score ? t("profile.crossings", { count: game.versus.crossings }) : statusOf(game, texts);
  const kind =
    game.kind === "bracket" && game.instrument ? tLamina(`bracket.summary.${game.instrument}`, { count: game.size }) : kindName(game, t);

  const body = (
    <>
      <span className="relative block">
        <span
          aria-hidden="true"
          className={`grid aspect-video gap-0.5 bg-ink ${single ? "grid-cols-1" : "grid-cols-2"} ${faces.length === 4 ? "grid-rows-2" : ""}`}
        >
          {faces.length === 0 ? (
            <span className="flex items-center justify-center bg-ink-border font-display text-4xl font-bold text-white/40">{title.slice(0, 2).toUpperCase()}</span>
          ) : (
            faces.map((face, index) => (
              <span key={`${face.id}-${index}`} className="relative overflow-hidden" style={{ backgroundColor: face.color }}>
                <SideImage
                  view={face}
                  entityType={((game.kind === "bracket" || game.kind === "live") && game.versus?.sideType) || game.entityType}
                  dimmed={false}
                  sizes={single ? SIZES.full : SIZES.half}
                  coverClass={single ? "size-28 sm:size-32" : faces.length === 4 ? "size-12 sm:size-14" : "size-20 sm:size-24"}
                  initialsClass={single ? "text-6xl" : "text-3xl"}
                />
              </span>
            ))
          )}
        </span>
        {game.kind === "duel" || (versus && faces.length === 2) ? (
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink font-display text-xs font-bold text-amber"
          >
            VS
          </span>
        ) : null}
        {chip ? (
          <span className={`absolute bottom-2.5 left-2.5 max-w-[calc(100%-1.25rem)] truncate rounded px-2 py-0.5 font-display text-xs font-semibold ${CHIP[chip.tone]}`}>
            {chip.tone === "champion" ? <span aria-hidden="true">♛ </span> : null}
            {chip.text}
          </span>
        ) : null}
      </span>
      <span className="flex flex-col gap-1 px-3.5 pb-3.5 pt-3">
        <span className="flex items-baseline justify-between gap-2 font-data text-xs text-paper-muted">
          <span className="truncate">{kind}</span>
          {own && game.kind === "bracket" && !hidden ? <span className="shrink-0">{tLamina(`audience.${game.audience}`)}</span> : null}
        </span>
        <span className="line-clamp-2 break-words font-display text-base font-semibold leading-snug text-paper group-hover:text-amber">{title}</span>
        {meta ? <span className="font-data text-xs text-paper-muted">{meta}</span> : null}
        {hidden ? <span className="font-data text-xs text-paper">{t("hidden")}</span> : null}
      </span>
    </>
  );
  const card = "group flex h-full flex-col overflow-hidden rounded-xl border border-ink-border bg-ink-surface";
  return href ? (
    <Link
      href={href}
      data-game={game.kind}
      className={`${card} transition-colors hover:border-paper-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber`}
    >
      {body}
    </Link>
  ) : (
    <div data-game={game.kind} className={card}>
      {body}
    </div>
  );
}

/** Las caras con crédito que se ven en estas tarjetas, para «Créditos de las fotos». */
export function creditedFaces(games: readonly MyGame[]): DuelSideView[] {
  return games.flatMap(shownFaces).filter((face) => face.imageCredit !== null);
}
