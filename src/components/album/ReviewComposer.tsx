"use client";

import { useEffect, useRef, useState } from "react";
import { languageOptions } from "@/lib/content-languages";
import { userTextProps } from "@/lib/user-text";
import { ShareOfferToast } from "@/components/share/ShareOfferToast";
import type { SubmitEventHandler } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { SECONDARY_LINK } from "@/components/ui/segmented";
import { reviewHref } from "@/lib/catalog-links";
import { ApiError } from "@/lib/api/client";
import { deleteReview, saveReview, updateReview } from "@/lib/api/social";
import { StarRatingInput } from "@/components/social/StarRatingInput";
import { formatStars } from "./album-format";
import type { Review } from "@/lib/api/schemas/social";

// Editor de la reseña propia en la pestaña Reseñas del álbum (openspec: redesign-album-page).
// Mismas reglas que antes (spec album-review): cuerpo obligatorio, título opcional y
// estrellas solo si el usuario todavía no valoró el álbum. El índice de la comunidad
// vive aparte (`ReviewIndex`). Las estrellas se eligen con `StarRatingInput`, el mismo
// control del panel "Tu relación" (openspec: unify-rating-representation, D5). Sin reseña propia empieza plegado tras
// una invitación (openspec: refine-album-page-phase3, D2): el panel ya ofrece "Escribir reseña".

/** Ancla del editor; el panel "Tu relación" enlaza a `/album/<id>/reviews#your-review`. */
export const REVIEW_COMPOSER_ANCHOR = "your-review";
const REVEAL_EVENT = "review-composer:reveal";

/**
 * Si el editor ya está montado (el usuario está en la pestaña Reseñas), le pide que se
 * muestre y devuelve `true` para que el enlace no navegue: la navegación de Next solo
 * cambia el hash con `pushState` (no dispara `hashchange`) y además corta el scroll suave.
 * Devuelve `false` si no está montado; entonces el enlace navega y el editor se muestra
 * al montarse por el hash.
 */
export function revealReviewComposer(): boolean {
  if (!document.getElementById(REVIEW_COMPOSER_ANCHOR)) return false;
  // A propósito con el estado de Next, sin avisar al router: el ancla solo sirve para este salto. Que un `router.refresh()`
  // (al publicar) la quite evita que recargar vuelva a abrir el editor.
  // eslint-disable-next-line no-restricted-syntax
  window.history.replaceState(window.history.state, "", `#${REVIEW_COMPOSER_ANCHOR}`);
  window.dispatchEvent(new Event(REVEAL_EVENT));
  return true;
}

interface ReviewComposerProps {
  releaseGroupId: string;
  authenticated: boolean;
  /** Estrellas vigentes del usuario sobre el álbum (0 si no valoró). */
  ownStars: number;
  ownReview: Review | null;
  /** Título del álbum, para el enlace canónico de la reseña. */
  albumTitle?: string;
  /**
   * El álbum no tiene reseñas: la invitación la dibuja el bloque vacío del índice (openspec: modernize-album-page-phase3) y
   * aquí no se repite. Con sesión queda el ancla, para que «Escribir reseña» abra el formulario.
   */
  inviteInEmptyState?: boolean;
}

/** Invitación a escribir: una franja discreta con su acción, en el ancho de lectura. */
const invite =
  "flex w-full max-w-3xl scroll-mt-32 flex-wrap items-center justify-between gap-3 rounded border border-dashed border-ink-border px-4 py-3";

/** Valor del selector: solo repone un idioma elegido por la persona; uno detectado se vuelve a detectar al guardar. */
function chosenLanguage(review: Review | null): string {
  return review?.languageSource === "author" && review.language ? review.language : "auto";
}

export function ReviewComposer({
  releaseGroupId,
  authenticated,
  ownStars,
  ownReview,
  albumTitle,
  inviteInEmptyState = false,
}: ReviewComposerProps) {
  const t = useTranslations("catalog.social");
  const tAlbum = useTranslations("catalog.album.reviews");
  const tRelation = useTranslations("catalog.album.relation");
  const tErrors = useTranslations("errors");
  const locale = useLocale();
  const router = useRouter();

  const [review, setReview] = useState(ownReview);
  const [editing, setEditing] = useState(ownReview === null);
  const [title, setTitle] = useState(ownReview?.title ?? "");
  const [body, setBody] = useState(ownReview?.body ?? "");
  // `auto`, o el código que eligió su autor (openspec: add-content-language, D5).
  const [language, setLanguage] = useState(chosenLanguage(ownReview));
  const [stars, setStars] = useState(0);
  const [offerId, setOfferId] = useState<string | null>(null);
  const tShare = useTranslations("share");
  const [pending, setPending] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [revealRequest, setRevealRequest] = useState(0);
  // Sin reseña propia, el formulario está plegado hasta que se pide (invitación, panel o `#your-review`).
  const [open, setOpen] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  // El editor vive al final de la pestaña, debajo del índice: al llegar desde "Escribir
  // reseña"/"Editar" del panel la URL cambiaba pero la pantalla no. Se abre en modo edición,
  // se desplaza hasta él y se enfoca el cuerpo.
  useEffect(() => {
    const reveal = () => {
      setEditing(true);
      setOpen(true);
      setRevealRequest((count) => count + 1);
    };
    if (window.location.hash === `#${REVIEW_COMPOSER_ANCHOR}`) reveal();
    window.addEventListener(REVEAL_EVENT, reveal);
    return () => window.removeEventListener(REVEAL_EVENT, reveal);
  }, []);

  useEffect(() => {
    if (revealRequest === 0) return;
    sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    bodyRef.current?.focus({ preventScroll: true });
  }, [revealRequest]);

  // El selector solo existe mientras no hay reseña ni valoración vigente. Es la misma condición
  // para pintarlo, exigirlo y enviarlo: `ownStars` cambia cuando el usuario valora en el panel
  // (`router.refresh`), pero el `stars` local sigue vivo y no debe pisar esa valoración
  // (openspec: fix-review-rating-sync, D2).
  const showStarPicker = !review && ownStars === 0;
  const needsStars = showStarPicker && !stars;

  if (!authenticated) {
    if (inviteInEmptyState) return null;
    return (
      <div className={invite}>
        <p className="font-body text-sm text-paper-muted">{tAlbum("invite")}</p>
        <Link href="/auth/login" className={`shrink-0 font-data text-xs ${SECONDARY_LINK}`}>
          {t("loginToReview")}
        </Link>
      </div>
    );
  }

  if (!review && !open) {
    if (inviteInEmptyState) {
      return <section ref={sectionRef} id={REVIEW_COMPOSER_ANCHOR} aria-label={tAlbum("writeHeading")} className="scroll-mt-32" />;
    }
    return (
      <section ref={sectionRef} id={REVIEW_COMPOSER_ANCHOR} aria-label={tAlbum("writeHeading")} className={invite}>
        <p className="font-body text-sm text-paper-muted">{tAlbum("invite")}</p>
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setRevealRequest((count) => count + 1);
          }}
          className="shrink-0 rounded bg-amber px-3 py-1.5 font-display text-sm text-ink transition-colors hover:bg-amber-hover"
        >
          {tAlbum("writeAction")}
        </button>
      </section>
    );
  }

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (!body.trim() || needsStars) return;
    setPending(true);
    setErrorCode(null);
    try {
      const saved = review
        ? await updateReview(review.id, { body, title: title.trim() || null, language })
        : await saveReview("release-group", releaseGroupId, {
            body,
            title: title.trim() || null,
            language,
            ...(showStarPicker && stars ? { stars } : {}),
          });
      if (!review) setOfferId(saved.id);
      setReview(saved);
      setLanguage(chosenLanguage(saved));
      setEditing(false);
      router.refresh();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setPending(false);
    }
  };

  async function handleDelete() {
    if (!review || !window.confirm(t("deleteReviewConfirm"))) return;
    setPending(true);
    setErrorCode(null);
    try {
      await deleteReview(review.id);
      setReview(null);
      setTitle("");
      setBody("");
      setLanguage("auto");
      setEditing(true);
      setOpen(false);
      router.refresh();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      ref={sectionRef}
      id={REVIEW_COMPOSER_ANCHOR}
      aria-labelledby="your-review-heading"
      className="flex w-full max-w-3xl scroll-mt-32 flex-col gap-3"
    >
      <h3 id="your-review-heading" className="font-display text-lg text-paper">
        {tAlbum("writeHeading")}
      </h3>

      {review && !editing ? (
        <div className="flex flex-col gap-2 rounded border border-ink-border bg-ink-surface p-4">
          {review.title && <p className="font-display text-paper">{review.title}</p>}
          <p className="line-clamp-4 whitespace-pre-wrap font-body text-sm text-paper" {...userTextProps(review.language)}>{review.body}</p>
          <div className="flex gap-3">
            <Link href={reviewHref(review.user.username, albumTitle ?? "", review.id)} className={`font-data text-xs ${SECONDARY_LINK}`}>
              {t("reviewShowMore")}
            </Link>
            <button type="button" onClick={() => setEditing(true)} className={`font-data text-xs ${SECONDARY_LINK}`}>
              {t("edit")}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => void handleDelete()}
              className="font-data text-xs text-danger underline disabled:opacity-50"
            >
              {t("delete")}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3" aria-label={t("reviewFormLabel")}>
          {showStarPicker && (
            <div className="flex flex-col gap-1">
              <StarRatingInput
                value={stars || null}
                onChange={setStars}
                legend={t("starsLabel")}
                valueLabel={(value) => tRelation("starsValue", { stars: formatStars(value, locale) })}
              />
              <p className="font-data text-xs text-paper-muted">{t("reviewStarsHint")}</p>
            </div>
          )}
          <label htmlFor={`review-title-${releaseGroupId}`} className="font-data text-sm text-paper">
            {t("reviewTitleLabel")}
          </label>
          <input
            id={`review-title-${releaseGroupId}`}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={120}
            placeholder={t("reviewTitlePlaceholder")}
            className="rounded border border-ink-border bg-ink-surface px-3 py-2"
          />
          <label htmlFor={`review-body-${releaseGroupId}`} className="font-data text-sm text-paper">
            {t("reviewBodyLabel")}
          </label>
          <textarea
            ref={bodyRef}
            id={`review-body-${releaseGroupId}`}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            maxLength={10000}
            rows={6}
            className="rounded border border-ink-border bg-ink-surface px-3 py-2"
          />
          <label htmlFor={`review-language-${releaseGroupId}`} className="font-data text-sm text-paper">
            {t("reviewLanguageLabel")}
          </label>
          <select
            id={`review-language-${releaseGroupId}`}
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
            className="w-fit max-w-full rounded border border-ink-border bg-ink-surface px-3 py-2 font-body text-sm text-paper"
          >
            <option value="auto">{t("reviewLanguageAuto")}</option>
            {languageOptions(locale).map((option) => (
              <option key={option.code} value={option.code}>
                {option.name}
              </option>
            ))}
          </select>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={pending || !body.trim() || needsStars}
              className="rounded bg-amber px-4 py-2 font-display text-sm text-ink disabled:opacity-50"
            >
              {pending ? t("saving") : review ? t("reviewUpdate") : t("reviewSubmit")}
            </button>
            {(review || open) && (
              <button
                type="button"
                onClick={() => (review ? setEditing(false) : setOpen(false))}
                className="rounded border border-ink-border px-4 py-2 font-display text-sm text-paper"
              >
                {t("cancel")}
              </button>
            )}
          </div>
        </form>
      )}

      {errorCode && (
        <p role="alert" className="font-data text-sm text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}

      {offerId ? <ShareOfferToast message={tShare("offer.review")} kind="review" refId={offerId} onDone={() => setOfferId(null)} /> : null}
    </section>
  );
}
