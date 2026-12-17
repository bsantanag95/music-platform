"use client";

import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { AppImage } from "@/components/ui/AppImage";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import { ListenMenu } from "@/components/listen/ListenMenu";
import { PhotoCredits } from "./PhotoCredits";
import { ApiError } from "@/lib/api/client";
import { voteDuel, withdrawDuelVote } from "@/lib/api/duels";
import type { Duel, DuelSideView } from "@/lib/api/schemas/duels";
import { DUEL_VOTE_PARAM, buildIntentAuthHref } from "@/lib/laminas/intent";
import { isDuelSide, type DuelSide } from "@/lib/duels";
import { afterRouterMount, replaceUrl } from "@/lib/router-url";
import { LazyShareSheet } from "@/components/share/LazyShareSheet";

// Duelo vertical de un toque (openspec: add-tournaments-phase1, dirección D de mockups/torneos-2026-12): un lado arriba y otro abajo,
// cada uno un botón; ↑ y ↓ votan desde el teclado. El reparto aparece solo después de votar (ADR 0082). Sin sesión, tocar un lado
// invita a entrar con la intención de votar ese lado; al volver, la página emite el voto (`?votar=<a|b>`).
// Un partido de liga (add-tournaments-phase5) solo se vota con su jornada abierta: antes y después, los lados no son botones de voto
// y, cerrado, el reparto se ve para todos.
// En la portada de Torneos (redesign-tournaments-home-phase1) va `wide`, con los lados uno junto al otro, dentro de una tanda: descartar o
// seguir pasa al siguiente duelo, y eso lo decide quien la monta (`batch`).

const TAP = "[@media(pointer:coarse)]:min-h-11";

interface DuelCardProps {
  initial: Duel;
  authenticated: boolean;
  /** Más bajo, para mostrarlo dentro de otra página (duelo destacado de Inicio, add-tournaments-phase3). */
  compact?: boolean;
  /** Los lados uno junto al otro desde `sm`; en el teléfono siguen apilados, donde las fotos de bandas se ven enteras. */
  wide?: boolean;
  /** Dentro de una tanda: qué hacer al descartar este duelo y al seguir. */
  batch?: { onSkip: () => void; onNext: () => void; /** `null` con un solo duelo: no hay adónde seguir. */ nextLabel: string | null };
}

export function DuelCard({ initial, authenticated, compact = false, wide = false, batch }: DuelCardProps) {
  const t = useTranslations("duels");
  const tErrors = useTranslations("errors");
  const [duel, setDuel] = useState(initial);
  const [pending, setPending] = useState(false);
  // Mientras la página se refresca la tarjeta sigue ocupada: navegar antes descartaría el refresco (ver `refreshParent`).
  const [refreshing, startRefresh] = useTransition();
  const [errorCode, setErrorCode] = useState<string | null>(null);
  // Lado tocado sin sesión: muestra la invitación a entrar para votarlo.
  const [inviteSide, setInviteSide] = useState<DuelSide | null>(null);
  const [skipped, setSkipped] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  // «Compartir mi voto» (add-tournaments-phase3): la hoja pide el objetivo `duel` con `<id>.<lado>` al abrirse.
  const [sharingVote, setSharingVote] = useState(false);
  const pendingVote = useRef(false);
  const router = useRouter();

  // Partido de liga o cruce en vivo: la página de su liga o torneo lista el voto de quien mira. Refrescar invalida la caché del router
  // del cliente, para que volver a ella no muestre la versión de antes del voto.
  function refreshParent() {
    if (duel.window) startRefresh(() => router.refresh());
  }

  const locked = duel.window !== null && duel.window.state !== "open";

  async function vote(side: DuelSide) {
    if (locked) return;
    if (!authenticated) {
      setInviteSide(side);
      return;
    }
    if (pendingVote.current || duel.viewerSide === side) return;
    pendingVote.current = true;
    setPending(true);
    setErrorCode(null);
    try {
      const { duel: next } = await voteDuel(duel.id, side);
      setDuel(next);
      setSkipped(false);
      refreshParent();
      if (next.results) {
        setAnnouncement(t("announceVote", { name: next[side].name, percent: next.results[side].percent }));
      }
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      pendingVote.current = false;
      setPending(false);
    }
  }

  async function withdraw() {
    setPending(true);
    setErrorCode(null);
    try {
      const { duel: next } = await withdrawDuelVote(duel.id);
      setDuel(next);
      setAnnouncement(t("announceWithdrawn"));
      refreshParent();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setPending(false);
    }
  }

  // Vuelta tras autenticarse con la intención de votar (ADR 0082): se emite una sola vez y se quita el parámetro, para que recargar
  // no vuelva a votar.
  useEffect(() => {
    return afterRouterMount(() => {
      const url = new URL(window.location.href);
      const requested = url.searchParams.get(DUEL_VOTE_PARAM);
      if (requested === null) return;
      url.searchParams.delete(DUEL_VOTE_PARAM);
      replaceUrl(`${url.pathname}${url.search}${url.hash}`);
      if (authenticated && isDuelSide(requested)) void vote(requested);
    });
    // Solo al montar: el parámetro cuenta al llegar a la página.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const side: DuelSide | null =
      event.key === "ArrowUp" || (wide && event.key === "ArrowLeft") ? "a" : event.key === "ArrowDown" || (wide && event.key === "ArrowRight") ? "b" : null;
    if (!side) return;
    event.preventDefault();
    void vote(side);
  }

  const voted = duel.viewerSide !== null;

  return (
    <div className="flex w-full flex-col gap-3">
      <div
        role="group"
        aria-label={t("groupLabel", { a: duel.a.name, b: duel.b.name })}
        aria-describedby="duel-keys-hint"
        onKeyDown={handleKeyDown}
        data-duel
        aria-busy={pending || refreshing}
        data-voted={voted ? duel.viewerSide : undefined}
        className={`relative flex flex-col overflow-hidden rounded-2xl border border-ink-border ${wide ? "h-[26rem] sm:h-[21rem] sm:flex-row" : compact ? "h-[28rem]" : "h-[34rem] sm:h-[37.5rem]"}`}
      >
        <SideButton duel={duel} side="a" pending={pending} locked={locked} onVote={vote} />
        <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-amber bg-ink px-3 py-1 font-display text-sm font-bold text-amber">
          VS
        </span>
        <SideButton duel={duel} side="b" pending={pending} locked={locked} onVote={vote} />
      </div>
      <p id="duel-keys-hint" className="sr-only">{t(wide ? "keysHintWide" : "keysHint")}</p>
      <p aria-live="polite" className="sr-only">{announcement}</p>

      {/* Escuchar antes de elegir, junto a «No conozco a ninguno»: fuera de los lados, para que nunca vote. */}
      <div role="group" aria-labelledby="duel-listen" className="flex flex-col gap-1.5">
        <p id="duel-listen" className="font-data text-xs text-paper-muted">{t("listen.group")}</p>
        <div className="grid grid-cols-2 gap-2">
          {(["a", "b"] as const).map((side) => (
            <ListenMenu key={side} name={duel[side].name} artistName={duel[side].artistName} link={duel.listen[side]} authenticated={authenticated} variant="name" align={side === "a" ? "left" : "right"} />
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 font-data text-xs text-paper-muted">
        <span>{t("totalVotes", { count: duel.totalVotes })}</span>
        {locked ? (
          <span data-duel-locked>{duel.window?.state === "closed" ? t("league.closed") : t("league.upcoming")}</span>
        ) : voted ? (
          <button type="button" onClick={() => void withdraw()} disabled={pending} className={`underline-offset-4 hover:text-paper hover:underline disabled:opacity-50 ${TAP}`}>
            {t("withdraw")}
          </button>
        ) : batch && !authenticated && !batch.nextLabel ? null : batch ? (
          // Sin sesión no hay nada que guardar: solo se pasa al siguiente.
          <button type="button" onClick={authenticated ? batch.onSkip : batch.onNext} disabled={pending} className={`underline-offset-4 hover:text-paper hover:underline disabled:opacity-50 ${TAP}`}>
            {authenticated ? t("dontKnow") : batch.nextLabel}
          </button>
        ) : (
          <button type="button" onClick={() => { setSkipped(true); setInviteSide(null); }} className={`underline-offset-4 hover:text-paper hover:underline ${TAP}`}>
            {t("dontKnow")}
          </button>
        )}
      </div>
      <PhotoCredits sides={[duel.a, duel.b]} />
      {voted && !locked ? <p className="font-data text-xs text-paper-muted">{t(duel.kind === "live" ? "live.changeHint" : duel.window ? "league.changeHint" : "changeHint")}</p> : null}
      {duel.viewerSide ? (
        <>
          <div className="flex flex-wrap gap-2">
            {batch?.nextLabel ? (
              <button
                type="button"
                onClick={batch.onNext}
                disabled={pending}
                className={`inline-flex items-center justify-center rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover disabled:opacity-60 ${TAP}`}
              >
                {batch.nextLabel}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setSharingVote(true)}
              className={`inline-flex items-center justify-center rounded border border-ink-border px-4 py-2 font-display text-sm text-paper transition-colors hover:border-amber ${TAP}`}
            >
              {t("shareVote")}
            </button>
          </div>
          <LazyShareSheet open={sharingVote} onClose={() => setSharingVote(false)} kind="duel" refId={`${duel.id}.${duel.viewerSide}`} />
        </>
      ) : null}
      {skipped && !voted ? <p role="status" className="font-body text-sm text-paper-muted">{t("skipped")}</p> : null}
      {errorCode ? <p role="alert" className="font-data text-sm text-danger">{tErrors(`${errorCode}.description`)}</p> : null}
      {inviteSide && !authenticated ? <VoteInvite duelId={duel.id} side={inviteSide} name={duel[inviteSide].name} /> : null}
    </div>
  );
}

function SideButton({ duel, side, pending, locked, onVote }: { duel: Duel; side: DuelSide; pending: boolean; locked: boolean; onVote: (side: DuelSide) => void }) {
  const t = useTranslations("duels");
  const view = duel[side];
  const chosen = duel.viewerSide === side;
  const other = duel.viewerSide !== null && !chosen;
  const result = duel.results?.[side] ?? null;
  return (
    <button
      type="button"
      aria-pressed={chosen}
      aria-label={result ? t("sideLabelResult", { name: view.name, percent: result.percent }) : t("sideLabel", { name: view.name })}
      onClick={() => onVote(side)}
      disabled={pending || locked}
      data-side={side}
      data-locked={locked || undefined}
      className="group relative flex w-full flex-1 items-end overflow-hidden text-left focus-visible:z-20 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-amber disabled:cursor-wait data-[locked]:cursor-default"
      style={{ backgroundColor: view.color }}
    >
      <SideImage view={view} entityType={duel.entityType} dimmed={other} />
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-transparent from-35% to-black/80" />
      <span className="relative flex w-full items-end justify-between gap-3 px-4 py-4">
        <span className="min-w-0">
          <span className="block truncate font-display text-2xl font-bold leading-tight text-white">
            {view.name}
            {chosen ? <span aria-hidden="true" className="text-amber"> ✓</span> : null}
          </span>
          {view.artistName ? <span className="block truncate font-data text-xs text-white/80">{view.artistName}</span> : null}
          {duel.viewerSide === null && !locked ? (
            <span className="mt-1.5 block font-data text-[0.7rem] text-white/75 group-hover:text-amber">{t("tapToVote")}</span>
          ) : null}
        </span>
        {result ? <span className="shrink-0 font-display text-4xl font-bold tabular-nums text-white">{result.percent}%</span> : null}
      </span>
      {result ? (
        <span aria-hidden="true" className="absolute bottom-0 left-0 h-1 bg-amber transition-[width] duration-700 ease-out motion-reduce:transition-none" style={{ width: `${result.percent}%` }} />
      ) : null}
    </button>
  );
}

function SideImage({ view, entityType, dimmed }: { view: DuelSideView; entityType: Duel["entityType"]; dimmed: boolean }) {
  const dim = dimmed ? "saturate-[.3] brightness-[.55]" : "";
  if (entityType === "artist") {
    return view.imageUrl ? (
      <AppImage src={view.imageUrl} alt="" fill sizes="(min-width: 640px) 400px, 100vw" className={`object-cover object-[center_25%] ${dim}`} />
    ) : (
      <span aria-hidden="true" className={`absolute inset-0 flex items-center justify-center font-display text-8xl font-bold text-white/85 ${dim}`}>
        {view.initials}
      </span>
    );
  }
  // Disco o canción: la carátula a su tamaño de miniatura (nunca ampliada) sobre el color de su mitad.
  return (
    <span aria-hidden="true" className={`absolute inset-0 flex items-center justify-center pb-10 ${dim}`}>
      <CoverThumb
        cover={view.imageUrl}
        label=""
        className="size-36 rounded shadow-lg sm:size-40"
        fallback={<span className="flex size-36 items-center justify-center rounded bg-black/25 font-display text-5xl font-bold text-white/85 sm:size-40">{view.initials}</span>}
      />
    </span>
  );
}

/** Invitación a entrar para votar un lado; también la usan los cruces de un torneo en vivo. */
export function VoteInvite({ duelId, side, name }: { duelId: string; side: DuelSide; name: string }) {
  const t = useTranslations("duels.invite");
  const intent = { kind: "duel", id: duelId, side } as const;
  return (
    <div data-duel-invite className="flex flex-col gap-3 rounded-xl border border-dashed border-ink-border px-4 py-4">
      <p className="font-body text-[0.95rem] leading-relaxed text-paper-muted">
        <span className="block font-display text-base font-semibold text-paper">{t("title", { name })}</span>
        {t("text")}
      </p>
      <div className="flex gap-2">
        <Link href={buildIntentAuthHref("/auth/login", intent)} className={`inline-flex flex-1 items-center justify-center rounded border border-ink-border px-4 py-2 font-display text-sm text-paper transition-colors hover:border-amber ${TAP}`}>
          {t("login")}
        </Link>
        <Link href={buildIntentAuthHref("/auth/register", intent)} className={`inline-flex flex-1 items-center justify-center rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover ${TAP}`}>
          {t("register")}
        </Link>
      </div>
    </div>
  );
}
