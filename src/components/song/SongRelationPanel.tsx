"use client";

import { useRef, useState, type ReactNode } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { ListenEntryForm } from "@/components/diary/ListenEntryForm";
import { AlbumListPicker, type PickerMembership } from "@/components/album/AlbumListPicker";
import { Field, HeartIcon, ToggleChip, Value, linkButton } from "@/components/album/AlbumRelationPanel";
import { ScoreHelp, ScoreInput, ScoreStrip } from "@/components/ratings/ScoreField";
import { OwnShareButton } from "@/components/share/OwnShareSheet";
import { formatStars } from "@/components/album/album-format";
import { StarRatingInput } from "@/components/social/StarRatingInput";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { createListenEntry } from "@/lib/api/diary";
import { toggleFavorite } from "@/lib/api/favorites";
import { deleteRating, getRatings, highlightRating, saveRating, unhighlightRating } from "@/lib/api/social";
import { isScoreCoherent, starsFromScore } from "@/lib/rating-range";
import type { ListenEntry, ListenReaction } from "@/lib/api/schemas/diary";
import type { RatingsResponse } from "@/lib/api/schemas/social";

// Panel "Tu relación" de la página de canción (openspec: redesign-song-page, capability
// `song-personal-panel`). Mismo lenguaje que el panel del álbum, con las filas que aplican a
// una canción: Nota (estrellas siempre visibles), Escuchas (la reacción se elige al
// registrar, en el diario; el historial es una línea), Favorita y Listas. Sin reseña,
// Pendiente ni colección. Desde refine-song-page-phase2, con las piezas del panel del álbum: Favorita arriba como
// conmutador y filas con etiqueta, acción en gris y estado debajo.

export interface SongRelationState {
  ratings: RatingsResponse;
  listens: { count: number; lastAt: string | null; lastReaction: ListenReaction | null };
  favorited: boolean;
  ownListMemberships: PickerMembership[];
}

interface SongRelationPanelProps {
  recordingId: string;
  /** `null` para visitantes anónimos. */
  state: SongRelationState | null;
}

const panelClass = "flex flex-col gap-3 rounded border border-ink-border bg-ink-surface p-4";
const divider = "border-t border-ink-border";


export function SongRelationPanel({ recordingId, state }: SongRelationPanelProps) {
  const t = useTranslations("catalog.song.relation");
  const tAlbum = useTranslations("catalog.album.relation");

  if (!state) {
    return (
      <aside aria-label={tAlbum("heading")} className={panelClass}>
        <h2 className="font-display text-sm text-paper-muted">{tAlbum("heading")}</h2>
        <p className="font-body text-sm text-paper">{t("signInPrompt")}</p>
        <Link href="/auth/login" className="self-start font-display text-sm text-amber hover:underline">
          {tAlbum("signIn")}
        </Link>
      </aside>
    );
  }

  return <AuthenticatedPanel recordingId={recordingId} state={state} />;
}

function AuthenticatedPanel({ recordingId, state }: { recordingId: string; state: SongRelationState }) {
  const t = useTranslations("catalog.song.relation");
  const tAlbum = useTranslations("catalog.album.relation");
  const tReaction = useTranslations("diary.reaction");
  const format = useFormatter();
  const locale = useLocale();
  const router = useRouter();
  const target = { type: "recording" as const, id: recordingId };

  const [own, setOwn] = useState(state.ratings.own);
  const [stars, setStars] = useState(state.ratings.own?.stars ?? null);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingNotice, setRatingNotice] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [listens, setListens] = useState(state.listens);
  const [loggedEntry, setLoggedEntry] = useState<ListenEntry | null>(null);
  const [favorited, setFavorited] = useState(state.favorited);
  const [memberships, setMemberships] = useState(state.ownListMemberships);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState<"listen" | "favorite" | null>(null);
  const [error, setError] = useState(false);
  const listsChanged = useRef(false);
  const listsButton = useRef<HTMLButtonElement>(null);
  // Solo la última valoración enviada aplica su respuesta (como en el panel del álbum).
  const ratingSeq = useRef(0);

  async function run(kind: "listen" | "favorite", action: () => Promise<void>) {
    setBusy(kind);
    setError(false);
    try {
      await action();
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  const applyRatings = (updated: RatingsResponse) => {
    setOwn(updated.own);
    setStars(updated.own?.stars ?? null);
    // La media del bloque de comunidad se recalcula en el servidor.
    router.refresh();
  };

  async function rate(value: number) {
    const seq = ++ratingSeq.current;
    const previous = own?.stars ?? null;
    const score = own?.detailedScore ?? null;
    const keepScore = score !== null && isScoreCoherent(value, score);
    setStars(value);
    setRatingBusy(true);
    setRatingNotice(null);
    setError(false);
    try {
      await saveRating("recording", recordingId, { stars: value, ...(keepScore ? { detailedScore: score } : {}) });
      const updated = await getRatings("recording", recordingId);
      if (seq !== ratingSeq.current) return;
      applyRatings(updated);
      if (score !== null && !keepScore) {
        setRatingNotice(tAlbum("scoreDropped", { score, stars: formatStars(value, locale) }));
      }
    } catch {
      if (seq !== ratingSeq.current) return;
      setStars(previous);
      setError(true);
    } finally {
      if (seq === ratingSeq.current) setRatingBusy(false);
    }
  }

  // El puntaje se guarda solo: el servidor deriva las estrellas (openspec: surface-detailed-score-input, D2).
  async function rateScore(score: number) {
    const seq = ++ratingSeq.current;
    const previous = own?.stars ?? null;
    setStars(starsFromScore(score));
    setRatingBusy(true);
    setRatingNotice(null);
    setError(false);
    try {
      await saveRating("recording", recordingId, { detailedScore: score });
      const updated = await getRatings("recording", recordingId);
      if (seq !== ratingSeq.current) return;
      applyRatings(updated);
    } catch {
      if (seq !== ratingSeq.current) return;
      setStars(previous);
      setError(true);
    } finally {
      if (seq === ratingSeq.current) setRatingBusy(false);
    }
  }

  async function toggleHighlight() {
    if (!own) return;
    const seq = ++ratingSeq.current;
    setRatingBusy(true);
    setError(false);
    try {
      await (own.isHighlighted ? unhighlightRating(own.id) : highlightRating(own.id));
      const updated = await getRatings("recording", recordingId);
      if (seq !== ratingSeq.current) return;
      applyRatings(updated);
    } catch {
      if (seq !== ratingSeq.current) return;
      setError(true);
    } finally {
      if (seq === ratingSeq.current) setRatingBusy(false);
    }
  }

  // Borra la valoración propia (estrellas y puntuación detallada) como si nunca se hubiera hecho.
  function clearRating() {
    setClearOpen(false);
    const seq = ++ratingSeq.current;
    setRatingBusy(true);
    setRatingNotice(null);
    setError(false);
    void (async () => {
      try {
        await deleteRating("recording", recordingId);
        const updated = await getRatings("recording", recordingId);
        if (seq !== ratingSeq.current) return;
        applyRatings(updated);
      } catch {
        if (seq !== ratingSeq.current) return;
        setError(true);
      } finally {
        if (seq === ratingSeq.current) setRatingBusy(false);
      }
    })();
  }

  // Registrar abre el formulario del diario en seguida: ahí se elige la reacción.
  const logListen = () =>
    run("listen", async () => {
      const entry = await createListenEntry(target);
      setLoggedEntry(entry);
      setListens((current) => ({ count: current.count + 1, lastAt: entry.createdAt, lastReaction: entry.reaction }));
    });

  const toggleFav = () =>
    run("favorite", async () => {
      setFavorited((await toggleFavorite(target)) !== null);
    });

  const closePicker = () => {
    setPickerOpen(false);
    listsButton.current?.focus();
    if (listsChanged.current) {
      listsChanged.current = false;
      router.refresh();
    }
  };

  // Un puntaje que ya no cabe en las estrellas elegidas (guardándose) no se muestra.
  const detailedScore =
    stars !== null && own?.detailedScore != null && isScoreCoherent(stars, own.detailedScore) ? own.detailedScore : null;
  const lastDate = listens.lastAt
    ? format.dateTime(new Date(listens.lastAt), { day: "numeric", month: "short" })
    : null;

  return (
    <aside aria-label={tAlbum("heading")} className={panelClass}>
      <h2 className="font-display text-sm text-paper-muted">{tAlbum("heading")}</h2>

      {/* Sin Pendiente en la canción: Favorita va sola, a todo el ancho (openspec: refine-song-page-phase2, D3). */}
      <ToggleChip
        pressed={favorited}
        disabled={busy === "favorite"}
        onClick={() => void toggleFav()}
        icon={<HeartIcon filled={favorited} />}
        label={t("favorite")}
      />

      <div className={`flex flex-col gap-1 pt-3 ${divider}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="font-body text-sm text-paper-muted">{tAlbum("rating")}</span>
          <ScoreHelp stars={stars} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StarRatingInput
            value={stars}
            onChange={(value) => void rate(value)}
            legend={tAlbum("starsLegend")}
            valueLabel={(value) => tAlbum("starsValue", { stars: formatStars(value, locale) })}
          />
          <ScoreInput score={detailedScore} onSave={rateScore} />
        </div>
        {ratingNotice && (
          <p role="status" className="font-data text-xs text-paper-muted">
            {ratingNotice}
          </p>
        )}
        {stars !== null && detailedScore === null && (
          <ScoreStrip stars={stars} onPick={(score) => void rateScore(score)} disabled={ratingBusy} />
        )}
        {own && (
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2">
            <button
              type="button"
              disabled={ratingBusy}
              aria-pressed={own.isHighlighted ?? false}
              onClick={() => void toggleHighlight()}
              className="-my-1 py-1 font-data text-xs text-paper-muted underline-offset-2 hover:text-paper hover:underline aria-pressed:text-amber disabled:opacity-50"
            >
              {own.isHighlighted ? tAlbum("detail.unhighlight") : tAlbum("detail.highlight")}
            </button>
            <button
              type="button"
              disabled={ratingBusy}
              onClick={() => setClearOpen(true)}
              className="-my-1 py-1 font-data text-xs text-danger underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {tAlbum("clearRating")}
            </button>
            <OwnShareButton kind="rating" refId={own.id} />
          </div>
        )}
        <ConfirmDialog
          open={clearOpen}
          title={tAlbum("clearRatingTitle")}
          message={tAlbum("clearRatingMessage")}
          confirmLabel={tAlbum("clearRatingConfirm")}
          cancelLabel={tAlbum("detail.cancel")}
          danger
          onConfirm={clearRating}
          onCancel={() => setClearOpen(false)}
        />
      </div>

      <div className={`flex flex-col gap-3 pt-3 ${divider}`}>
        <Field
          label={tAlbum("listens")}
          action={
            <button type="button" className={linkButton} disabled={busy === "listen"} onClick={() => void logListen()}>
              {busy === "listen" ? tAlbum("logging") : t("logListen")}
            </button>
          }
        >
          {/* Segunda línea fija: el historial a la izquierda y el diario a la derecha. */}
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <Value empty={listens.count === 0}>
              {listens.count === 0
                ? tAlbum("listensEmpty")
                : listens.lastReaction && lastDate
                  ? t("historyWithReaction", {
                      count: listens.count,
                      reaction: tReaction(listens.lastReaction),
                      date: lastDate,
                    })
                  : lastDate
                    ? t("history", { count: listens.count, date: lastDate })
                    : t("historyCount", { count: listens.count })}
            </Value>
            {listens.count > 0 && (
              <Link href="/me/diary" className={linkButton}>
                {t("diaryLink")} →
              </Link>
            )}
          </div>
        </Field>
        {loggedEntry && (
          <ListenEntryForm
            entryId={loggedEntry.id}
            target={loggedEntry.target}
            initial={{
              listenContext: loggedEntry.listenContext,
              body: loggedEntry.body,
              reaction: loggedEntry.reaction,
              audience: loggedEntry.audience,
            }}
            onSaved={(saved) => {
              setLoggedEntry(null);
              setListens((current) => ({ ...current, lastReaction: saved.reaction }));
            }}
          />
        )}

      </div>

      <div className={`flex flex-col gap-1 pt-3 ${divider}`}>
        <Field
          label={tAlbum("listsLabel")}
          action={
            <button
              ref={listsButton}
              type="button"
              className={linkButton}
              aria-expanded={pickerOpen}
              onClick={() => (pickerOpen ? closePicker() : setPickerOpen(true))}
            >
              {pickerOpen ? tAlbum("close") : tAlbum("chooseLists")}
            </button>
          }
        >
          <Value empty={memberships.length === 0}>{tAlbum("lists", { count: memberships.length })}</Value>
        </Field>
        {pickerOpen && (
          <AlbumListPicker
            target={target}
            memberships={memberships}
            onMembershipsChange={(update) => {
              listsChanged.current = true;
              setMemberships(update);
            }}
            onClose={closePicker}
          />
        )}
      </div>

      {error && (
        <p role="alert" className="font-data text-xs text-danger">
          {tAlbum("saveError")}
        </p>
      )}
    </aside>
  );
}
