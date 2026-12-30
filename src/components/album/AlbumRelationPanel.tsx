"use client";

import { useRef, useState, type ReactNode } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { Link, useRouter, useSearchParams } from "@/i18n/navigation";
import { albumHref } from "@/lib/catalog-links";
import { ListenEntryForm } from "@/components/diary/ListenEntryForm";
import { CollectionAlbumAction } from "@/components/collection/CollectionAlbumAction";
import { REVIEW_COMPOSER_ANCHOR, revealReviewComposer } from "@/components/album/ReviewComposer";
import { AlbumListPicker, type PickerMembership } from "@/components/album/AlbumListPicker";
import { ScoreHelp, ScoreInput, ScoreStrip } from "@/components/ratings/ScoreField";
import { OwnShareButton } from "@/components/share/OwnShareSheet";
import { GenreVotePanel } from "@/components/genres/GenreVotePanel";
import { StarRatingInput } from "@/components/social/StarRatingInput";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { createListenEntry } from "@/lib/api/diary";
import { toggleFavorite } from "@/lib/api/favorites";
import { deleteRating, getRatings, highlightRating, saveRating, unhighlightRating } from "@/lib/api/social";
import { toggleWantToListen } from "@/lib/api/want-to-listen";
import { isScoreCoherent, starsFromScore } from "@/lib/rating-range";
import type { CollectionEntry, WantedEntry } from "@/lib/api/schemas/collection";
import type { ListenEntry } from "@/lib/api/schemas/diary";
import type { RatingsResponse } from "@/lib/api/schemas/social";
import { formatStars } from "./album-format";

// Panel "Tu relación" de la página de álbum (openspec: redesign-album-page, rehecho en
// rework-album-relation-panel). Reúne todas las acciones personales sobre el álbum y
// muestra estado en lugar de botones sueltos: cada fila dice qué hiciste y es su propia
// acción. Todas las filas están siempre visibles, también en móvil: no hay "Más acciones".

export interface AlbumRelationState {
  ratings: RatingsResponse;
  ownReviewId: string | null;
  listens: { count: number; lastAt: string | null };
  favorited: boolean;
  pending: boolean;
  collectionEntries: CollectionEntry[];
  wantedEntries: WantedEntry[];
  /** Listas y Caminos propios que contienen el álbum (sin recorridos de artista). */
  ownListMemberships: PickerMembership[];
}

interface AlbumRelationPanelProps {
  releaseGroupId: string;
  /**
   * URL canónica (con slug) de la pestaña Reseñas: sin slug la ruta redirige a la canónica y se pierde
   * `#your-review`, que abre el formulario plegado (openspec: refine-album-page-phase3). Sin ella, la URL por id.
   */
  reviewsHref?: string;
  /** `null` para visitantes anónimos. */
  state: AlbumRelationState | null;
}

/** Deep-link `?collection=have|want` desde el menú "···" de `AlbumCard`. */
function parseCollectionChoice(value: string | null): "have" | "want" | undefined {
  return value === "have" || value === "want" ? value : undefined;
}

const panelClass = "flex flex-col gap-3 rounded border border-ink-border bg-ink-surface p-4";


// Acciones de texto en gris, como en el panel del artista: el ámbar queda para los conmutadores activos y las
// estrellas (openspec: refine-album-page-phase2, D3).
export const linkButton =
  "-my-1 py-1 font-data text-xs text-paper-muted underline-offset-2 hover:text-paper hover:underline disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Fila del panel con el patrón del artista: la etiqueta y su acción en la primera línea, el estado debajo. La Nota
 * sigue en `Row` porque su control (las estrellas) es el propio estado.
 */
export function Field({ label, action, children }: { label: string; action?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-body text-sm text-paper-muted">{label}</span>
        {action}
      </div>
      {children}
    </div>
  );
}

/** Estado de una fila: atenuado cuando dice que no hay nada ("Sin escuchas"). */
export function Value({ empty, children }: { empty: boolean; children: ReactNode }) {
  return <p className={`font-body text-sm ${empty ? "text-paper-muted" : "text-paper"}`}>{children}</p>;
}

const divider = "border-t border-ink-border";

export function AlbumRelationPanel({ releaseGroupId, reviewsHref, state }: AlbumRelationPanelProps) {
  const t = useTranslations("catalog.album.relation");

  if (!state) {
    return (
      <aside aria-label={t("heading")} className={panelClass}>
        <h2 className="font-display text-sm text-paper-muted">{t("heading")}</h2>
        <p className="font-body text-sm text-paper">{t("signInPrompt")}</p>
        <Link href="/auth/login" className="self-start font-display text-sm text-amber hover:underline">
          {t("signIn")}
        </Link>
      </aside>
    );
  }

  return <AuthenticatedPanel releaseGroupId={releaseGroupId} reviewsHref={reviewsHref} state={state} />;
}

function AuthenticatedPanel({
  releaseGroupId,
  reviewsHref,
  state,
}: AlbumRelationPanelProps & { state: AlbumRelationState }) {
  const t = useTranslations("catalog.album.relation");
  const tCollection = useTranslations("collection");
  const format = useFormatter();
  const locale = useLocale();
  const router = useRouter();
  const initialCollectionChoice = parseCollectionChoice(useSearchParams().get("collection"));
  const target = { type: "release-group" as const, id: releaseGroupId };

  const [own, setOwn] = useState(state.ratings.own);
  const [stars, setStars] = useState(state.ratings.own?.stars ?? null);
  const [ratingBusy, setRatingBusy] = useState(false);
  // `router.refresh()` entrega `state` nuevo pero no reinicia el estado local: una valoración
  // creada fuera del panel (publicar una reseña con estrellas) no se vería hasta recargar.
  // Se compara lo que llega del servidor con lo último visto y, si cambió y no hay una
  // valoración propia en vuelo, se adopta (openspec: fix-review-rating-sync, D3). Sin `key`
  // (remontaría el panel y perdería avisos y diálogos) ni `useEffect` (un render con el valor viejo).
  const serverOwn = state.ratings.own;
  const serverRatingKey = `${serverOwn?.id ?? ""}|${serverOwn?.stars ?? ""}|${serverOwn?.detailedScore ?? ""}`;
  const [seenRatingKey, setSeenRatingKey] = useState(serverRatingKey);
  if (serverRatingKey !== seenRatingKey) {
    setSeenRatingKey(serverRatingKey);
    if (!ratingBusy) {
      setOwn(serverOwn);
      setStars(serverOwn?.stars ?? null);
    }
  }
  const [ratingNotice, setRatingNotice] = useState<string | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  // Escuchas, favorito, Pendiente, colección y listas solo los cambia este panel, así que su
  // estado local no necesita resincronizarse con el servidor (a diferencia de la valoración,
  // que también escribe el compositor de reseñas). `state.ownReviewId` se lee directo de la prop.
  const [listens, setListens] = useState(state.listens);
  const [loggedEntry, setLoggedEntry] = useState<ListenEntry | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [favorited, setFavorited] = useState(state.favorited);
  const [pending, setPending] = useState(state.pending);
  const [entries, setEntries] = useState(state.collectionEntries);
  const [wanted, setWanted] = useState(state.wantedEntries);
  const [collectionOpen, setCollectionOpen] = useState(initialCollectionChoice !== undefined);
  const [memberships, setMemberships] = useState(state.ownListMemberships);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [genresOpen, setGenresOpen] = useState(false);
  const listsChanged = useRef(false);
  // Solo la última valoración enviada aplica su respuesta: las estrellas no se deshabilitan
  // mientras se guarda (perderían el foco del teclado), así que puede haber varias en vuelo.
  const ratingSeq = useRef(0);
  const listsButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState<"listen" | "favorite" | "pending" | null>(null);
  const [error, setError] = useState(false);

  async function run(kind: "listen" | "favorite" | "pending", action: () => Promise<void>) {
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
    // La media y el histograma del bloque de comunidad se recalculan en el servidor.
    router.refresh();
  };

  // Un clic guarda (spec: valoración en línea). Si el puntaje detallado vigente deja de
  // caer en el tramo de las nuevas estrellas, se guarda sin él y se avisa: el `CHECK` de
  // `rating` rechazaría la combinación.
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
      await saveRating("release-group", releaseGroupId, {
        stars: value,
        ...(keepScore ? { detailedScore: score } : {}),
      });
      const updated = await getRatings("release-group", releaseGroupId);
      if (seq !== ratingSeq.current) return;
      applyRatings(updated);
      if (score !== null && !keepScore) {
        setRatingNotice(t("scoreDropped", { score, stars: formatStars(value, locale) }));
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
      await saveRating("release-group", releaseGroupId, { detailedScore: score });
      const updated = await getRatings("release-group", releaseGroupId);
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
      const updated = await getRatings("release-group", releaseGroupId);
      if (seq !== ratingSeq.current) return;
      applyRatings(updated);
    } catch {
      if (seq !== ratingSeq.current) return;
      setError(true);
    } finally {
      if (seq === ratingSeq.current) setRatingBusy(false);
    }
  }

  // Borra la valoración propia (estrellas y puntuación detallada) como si nunca se hubiera
  // hecho. La reseña, si existe, se conserva: el rating es un objeto con lifecycle propio.
  function clearRating() {
    setClearOpen(false);
    const seq = ++ratingSeq.current;
    setRatingBusy(true);
    setRatingNotice(null);
    setError(false);
    void (async () => {
      try {
        await deleteRating("release-group", releaseGroupId);
        const updated = await getRatings("release-group", releaseGroupId);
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

  const logListen = () =>
    run("listen", async () => {
      const entry = await createListenEntry(target);
      setLoggedEntry(entry);
      setDetailsOpen(false);
      setListens((current) => ({ count: current.count + 1, lastAt: entry.createdAt }));
      // Registrar una escucha retira el álbum de Pendiente (spec want-to-listen).
      setPending(false);
    });

  const toggleFav = () =>
    run("favorite", async () => {
      setFavorited((await toggleFavorite(target)) !== null);
    });

  const togglePending = () =>
    run("pending", async () => {
      setPending((await toggleWantToListen(target)) !== null);
    });

  const closePicker = () => {
    setPickerOpen(false);
    listsButton.current?.focus();
    // El conteo de listas visibles del bloque de comunidad sale del servidor.
    if (listsChanged.current) {
      listsChanged.current = false;
      router.refresh();
    }
  };

  const hasCollection = entries.length > 0 || wanted.length > 0;
  const formats = [...new Set(entries.map((entry) => tCollection(`format.${entry.format}`)))].join(", ");
  // Un puntaje que ya no cabe en las estrellas elegidas (guardándose) no se muestra.
  const detailedScore =
    stars !== null && own?.detailedScore != null && isScoreCoherent(stars, own.detailedScore) ? own.detailedScore : null;
  // Quien puede votar los géneros: valoró, escuchó o coleccionó el álbum (la búsqueda no cuenta). El
  // servidor decide; esto solo hace que el panel de géneros vuelva a pedir su acceso al cambiar.
  const interacted = own !== null || listens.count > 0 || entries.length > 0;

  return (
    <aside aria-label={t("heading")} className={panelClass}>
      <h2 className="font-display text-sm text-paper-muted">{t("heading")}</h2>

      <div className="grid grid-cols-2 gap-2">
        <ToggleChip
          pressed={favorited}
          disabled={busy === "favorite"}
          onClick={() => void toggleFav()}
          icon={<HeartIcon filled={favorited} />}
          label={t("favorite")}
        />
        <ToggleChip
          pressed={pending}
          disabled={busy === "pending"}
          onClick={() => void togglePending()}
          icon={<BookmarkIcon filled={pending} />}
          label={t("pending")}
        />
      </div>

      <div className={`flex flex-col gap-1 pt-3 ${divider}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="font-body text-sm text-paper-muted">{t("rating")}</span>
          <ScoreHelp stars={stars} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <StarRatingInput
            value={stars}
            onChange={(value) => void rate(value)}
            legend={t("starsLegend")}
            valueLabel={(value) => t("starsValue", { stars: formatStars(value, locale) })}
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
              {own.isHighlighted ? t("detail.unhighlight") : t("detail.highlight")}
            </button>
            <button
              type="button"
              disabled={ratingBusy}
              onClick={() => setClearOpen(true)}
              className="-my-1 py-1 font-data text-xs text-danger underline-offset-2 hover:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t("clearRating")}
            </button>
            <OwnShareButton kind="rating" refId={own.id} />
          </div>
        )}
        <ConfirmDialog
          open={clearOpen}
          title={t("clearRatingTitle")}
          message={t("clearRatingMessage")}
          confirmLabel={t("clearRatingConfirm")}
          cancelLabel={t("detail.cancel")}
          danger
          onConfirm={clearRating}
          onCancel={() => setClearOpen(false)}
        />
      </div>

      <div className={`flex flex-col gap-3 pt-3 ${divider}`}>
        <Field
          label={t("review")}
          action={
            <Link
              href={`${reviewsHref ?? `${albumHref(null, "", releaseGroupId)}/reviews`}#${REVIEW_COMPOSER_ANCHOR}`}
              scroll={false}
              onClick={(event) => {
                if (revealReviewComposer()) event.preventDefault();
              }}
              className={linkButton}
            >
              {state.ownReviewId ? t("editReview") : t("writeReview")}
            </Link>
          }
        >
          <Value empty={!state.ownReviewId}>{state.ownReviewId ? t("reviewWritten") : t("reviewNone")}</Value>
        </Field>

        <Field
          label={t("listens")}
          action={
            <button type="button" className={linkButton} disabled={busy === "listen"} onClick={() => void logListen()}>
              {busy === "listen" ? t("logging") : t("logListen")}
            </button>
          }
        >
          <Value empty={listens.count === 0}>
            {listens.count === 0
              ? t("listensEmpty")
              : listens.lastAt
                ? t("listensSummary", {
                    count: listens.count,
                    date: format.dateTime(new Date(listens.lastAt), { day: "numeric", month: "short" }),
                  })
                : listens.count}
          </Value>
        </Field>
        {loggedEntry && !detailsOpen && (
          <p role="status" className="font-data text-xs text-paper-muted">
            {t("listenLogged")} ·{" "}
            <button type="button" className={linkButton} onClick={() => setDetailsOpen(true)}>
              {t("addDetails")}
            </button>
          </p>
        )}
        {loggedEntry && detailsOpen && (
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
              setLoggedEntry(saved);
              setDetailsOpen(false);
            }}
          />
        )}

        <div className="flex flex-col gap-1">
          <Field
            label={t("collection")}
            action={
              <button
                type="button"
                className={linkButton}
                aria-expanded={collectionOpen}
                onClick={() => setCollectionOpen((open) => !open)}
              >
                {collectionOpen ? t("close") : hasCollection ? t("manageCollection") : t("addToCollection")}
              </button>
            }
          >
            {hasCollection ? (
              <>
                {entries.length > 0 && <Value empty={false}>{t("haveFormats", { formats })}</Value>}
                {wanted.length > 0 && <Value empty={false}>{t("seeking")}</Value>}
              </>
            ) : (
              <Value empty>{t("collectionNone")}</Value>
            )}
          </Field>
          {collectionOpen && (
            <CollectionAlbumAction
              releaseGroupId={releaseGroupId}
              authenticated
              initialEntries={entries}
              initialWantedEntries={wanted}
              initialChoice={initialCollectionChoice}
              onEntriesChange={(nextEntries, nextWanted) => {
                setEntries(nextEntries);
                setWanted(nextWanted);
              }}
            />
          )}
        </div>
      </div>

      <div className={`flex flex-col gap-3 pt-3 ${divider}`}>
        <div className="flex flex-col gap-1">
          <Field
            label={t("listsLabel")}
            action={
              <button
                ref={listsButton}
                type="button"
                className={linkButton}
                aria-expanded={pickerOpen}
                onClick={() => (pickerOpen ? closePicker() : setPickerOpen(true))}
              >
                {pickerOpen ? t("close") : t("chooseLists")}
              </button>
            }
          >
            <Value empty={memberships.length === 0}>{t("lists", { count: memberships.length })}</Value>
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

        <div className="flex flex-col gap-2">
          <Field
            label={t("genres")}
            action={
              <button
                type="button"
                className={linkButton}
                aria-expanded={genresOpen}
                onClick={() => setGenresOpen((open) => !open)}
              >
                {genresOpen ? t("close") : t("voteGenres")}
              </button>
            }
          />
          {genresOpen && <GenreVotePanel releaseGroupId={releaseGroupId} interacted={interacted} />}
        </div>
      </div>

      {error && (
        <p role="alert" className="font-data text-xs text-danger">
          {t("saveError")}
        </p>
      )}
    </aside>
  );
}

export function ToggleChip({
  pressed,
  disabled,
  onClick,
  icon,
  label,
  stacked = false,
}: {
  pressed: boolean;
  disabled: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
  /** Icono sobre la etiqueta: tres conmutadores caben en la columna del panel (artista). */
  stacked?: boolean;
}) {
  const layout = stacked ? "min-h-14 flex-col gap-1 px-1 py-2 text-center leading-tight" : "min-h-10 gap-2 px-3";
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-w-0 items-center justify-center rounded border border-ink-border font-body text-sm text-paper-muted transition-colors hover:border-amber hover:text-paper aria-pressed:border-amber aria-pressed:bg-amber/10 aria-pressed:text-amber disabled:cursor-wait disabled:opacity-60 ${layout}`}
    >
      {icon}
      {label}
    </button>
  );
}

export function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0">
      <path
        d="M12 20.5s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.5 2.8c0 5.5-7.5 10.1-7.5 10.1z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0">
      <path
        d="M6.5 3.5h11v17l-5.5-4-5.5 4z"
        fill={filled ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
