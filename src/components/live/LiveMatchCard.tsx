"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { VoteInvite } from "@/components/duels/DuelCard";
import { SideImage } from "@/components/duels/SideImage";
import { ListenMenu } from "@/components/listen/ListenMenu";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { voteDuel } from "@/lib/api/duels";
import type { Duel } from "@/lib/api/schemas/duels";
import type { DuelEntityType, DuelSide } from "@/lib/duels";
import type { LiveMatchView } from "@/services/live/live";

// Cruce de la ronda de un torneo en vivo (openspec: add-tournaments-phase6; forma de redesign-live-page): dos fotos o portadas, y se vota
// tocando una. El reparto aparece al votar. Los comentarios y retirar el voto quedan en la página del duelo. Sin sesión, tocar un lado invita
// a entrar con la intención de votarlo, como en cualquier duelo. «Escuchar» va encima de la foto pero fuera del botón: nunca vota.

const COLUMN_SIZES = "(min-width: 1248px) 300px, (min-width: 768px) 25vw, 50vw";

/** El cruce de la final, el normal y el de una ronda larga, más bajo en el teléfono. */
const SIZE = {
  final: {
    box: "h-80 md:h-[26rem]",
    cover: "size-32 md:size-56",
    name: "text-2xl md:text-5xl",
    percent: "text-4xl md:text-7xl",
    initials: "text-7xl md:text-9xl",
    sizes: "(min-width: 1248px) 608px, 50vw",
  },
  regular: {
    box: "h-52 md:h-72",
    cover: "size-24 md:size-36",
    name: "text-xl md:text-2xl",
    percent: "text-3xl md:text-4xl",
    initials: "text-6xl md:text-7xl",
    sizes: COLUMN_SIZES,
  },
  compact: {
    box: "h-40 md:h-64",
    cover: "size-16 md:size-32",
    name: "text-lg md:text-2xl",
    percent: "text-2xl md:text-4xl",
    initials: "text-5xl md:text-7xl",
    sizes: COLUMN_SIZES,
  },
} as const;

/** Cuánto manda en pantalla el voto recién emitido sobre un refresco que no lo trae: uno pedido antes de votar puede llegar después. */
const LOCAL_VOTE_MS = 10_000;

interface LiveMatchCardProps {
  match: LiveMatchView;
  entityType: DuelEntityType;
  authenticated: boolean;
  size?: keyof typeof SIZE;
  /** El voto que la página todavía no trae; `null` cuando ya lo trae. */
  onLocalVote?: (duelId: string, side: DuelSide | null) => void;
}

export function LiveMatchCard({ match, entityType, authenticated, size = "regular", onLocalVote }: LiveMatchCardProps) {
  const t = useTranslations("duels.live");
  const tDuel = useTranslations("duels");
  const tErrors = useTranslations("errors");
  const router = useRouter();
  // El voto recién emitido, hasta que el refresco de la página trae el cruce al día.
  const [latest, setLatest] = useState<Duel | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [invite, setInvite] = useState<DuelSide | null>(null);
  const [pending, setPending] = useState(false);
  const pendingVote = useRef(false);
  const [announcement, setAnnouncement] = useState("");

  const votedAt = useRef(0);

  // Llegó un refresco: manda el servidor, salvo que sea anterior al voto.
  useEffect(() => {
    if (!latest) return;
    if (match.state === "open" && match.viewerSide !== latest.viewerSide && Date.now() - votedAt.current < LOCAL_VOTE_MS) return;
    setLatest(null);
    onLocalVote?.(match.duelId, null);
    // Solo al llegar el cruce: `latest` cambia al votar, y ahí todavía no hay nada que comparar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match]);

  const open = match.state === "open" && latest?.window?.state !== "closed";
  const viewerSide = latest ? latest.viewerSide : match.viewerSide;
  const totalVotes = latest ? latest.totalVotes : match.totalVotes;
  const percentOf = (side: DuelSide, initial: number | null) => (latest ? (latest.results?.[side].percent ?? null) : initial);
  const nameOf = (side: DuelSide) => match.sides.find((item) => item.side === side)!.entry.name;

  async function vote(side: DuelSide) {
    if (!open || pendingVote.current || viewerSide === side) return;
    if (!authenticated) {
      setInvite(side);
      return;
    }
    pendingVote.current = true;
    setPending(true);
    setErrorCode(null);
    try {
      const { duel } = await voteDuel(match.duelId, side);
      votedAt.current = Date.now();
      setLatest(duel);
      onLocalVote?.(match.duelId, duel.viewerSide);
      if (duel.results) setAnnouncement(tDuel("announceVote", { name: nameOf(side), percent: duel.results[side].percent }));
      // Para que volver desde la página del duelo no muestre la versión de antes del voto.
      router.refresh();
    } catch (error) {
      const code = error instanceof ApiError ? error.code : "INTERNAL_ERROR";
      setErrorCode(code);
      // La ronda cerró mientras miraba: el refresco trae la siguiente.
      if (code === "DUEL_CLOSED") router.refresh();
    } finally {
      pendingVote.current = false;
      setPending(false);
    }
  }

  const styles = SIZE[size];
  const [top, bottom] = match.sides;

  return (
    <article className="flex min-w-0 flex-col" data-live-match={match.duelId} data-voted={viewerSide ?? undefined} aria-busy={pending}>
      <div role="group" aria-label={tDuel("groupLabel", { a: top.entry.name, b: bottom.entry.name })} className={`relative flex gap-0.5 ${styles.box}`}>
        {match.sides.map(({ side, entry, percent: initial, listen }, index) => {
          const percent = percentOf(side, initial);
          const chosen = viewerSide === side;
          const left = index === 0;
          const corners = left ? "rounded-l-xl" : "rounded-r-xl";
          return (
            <div key={side} className="relative min-w-0 flex-1">
              {/* El recorte va en el botón y no en el cruce: el menú de «Escuchar» sobresale. */}
              <button
                type="button"
                data-vote={side}
                aria-pressed={chosen}
                aria-label={percent === null ? tDuel("sideLabel", { name: entry.name }) : tDuel("sideLabelResult", { name: entry.name, percent })}
                disabled={!open}
                onClick={() => void vote(side)}
                className={`group absolute inset-0 flex w-full items-end overflow-hidden text-left focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[5px] focus-visible:outline-amber disabled:cursor-default ${corners}`}
                style={{ backgroundColor: entry.color }}
              >
                <SideImage
                  view={entry}
                  entityType={entityType}
                  dimmed={viewerSide !== null && !chosen}
                  sizes={styles.sizes}
                  coverClass={styles.cover}
                  initialsClass={styles.initials}
                />
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 via-45% to-transparent to-75%" />
                {chosen ? <span aria-hidden="true" className={`absolute inset-0 border-[3px] border-amber ${corners}`} /> : null}
                <span className="relative flex w-full min-w-0 flex-col items-start gap-1 px-3 pb-4 pt-2 md:px-4">
                  {chosen ? (
                    <span aria-hidden="true" className="rounded bg-amber px-2 py-0.5 font-display text-xs font-semibold text-ink">
                      ✓ {t("yourVote")}
                    </span>
                  ) : null}
                  {percent !== null ? (
                    <span className={`font-display font-bold leading-none tabular-nums tracking-tight text-white ${styles.percent}`}>{percent}%</span>
                  ) : null}
                  <span
                    className={`line-clamp-2 max-w-full break-words font-display font-bold leading-tight tracking-tight text-white ${open ? "group-hover:text-amber" : ""} ${styles.name}`}
                  >
                    {entry.name}
                  </span>
                  {entry.artistName ? <span className="max-w-full truncate font-data text-xs text-white/80">{entry.artistName}</span> : null}
                </span>
                {percent !== null ? (
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1.5 bg-white/20">
                    <span
                      className={`block h-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${chosen ? "bg-amber" : "bg-white"}`}
                      style={{ width: `${percent}%` }}
                    />
                  </span>
                ) : null}
              </button>
              {/* En las esquinas de afuera, para que el menú quepa en un teléfono. */}
              <ListenMenu
                name={entry.name}
                artistName={entry.artistName}
                link={listen}
                authenticated={authenticated}
                variant="overlay"
                align={left ? "left" : "right"}
                className={`absolute top-2 ${left ? "left-2" : "right-2"}`}
              />
            </div>
          );
        })}
        {viewerSide === null ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-[46%] grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-ink font-display text-sm font-bold text-amber"
          >
            VS
          </span>
        ) : null}
      </div>
      <p aria-live="polite" className="sr-only">{announcement}</p>
      <div className="flex min-h-9 items-center justify-between gap-2 font-data text-xs text-paper-muted">
        <span>{match.state === "upcoming" ? t("opensAtStart") : tDuel("totalVotes", { count: totalVotes })}</span>
        <Link
          href={`/duels/${match.duelId}`}
          aria-label={t("discussLabel", { a: top.entry.name, b: bottom.entry.name })}
          className="underline-offset-4 hover:text-paper hover:underline [@media(pointer:coarse)]:py-3"
        >
          {t("discuss")}
        </Link>
      </div>
      {match.sides
        .filter((item) => item.suspicious)
        .map(({ side, entry }) => (
          <p key={side} className="font-data text-xs text-danger" data-live-suspicious>
            {entry.name}: {t("suspicious")}
          </p>
        ))}
      {errorCode ? <p role="alert" className="font-data text-xs text-danger">{tErrors(`${errorCode}.description`)}</p> : null}
      {invite && !authenticated ? <VoteInvite duelId={match.duelId} side={invite} name={nameOf(invite)} /> : null}
    </article>
  );
}
