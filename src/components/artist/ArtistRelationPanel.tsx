"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormatter, useLocale, useNow, useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { ListenEntryForm } from "@/components/diary/ListenEntryForm";
import { AlbumListPicker, type PickerMembership } from "@/components/album/AlbumListPicker";
import { HeartIcon, ToggleChip } from "@/components/album/AlbumRelationPanel";
import { ArtistJourneyStartModal } from "@/components/artist-journey/ArtistJourneyStartModal";
import { SECONDARY_LINK } from "@/components/ui/segmented";
import { ConcertFormDialog } from "@/components/concerts/ConcertFormDialog";
import { followArtist, getArtistJourneyAlbums, unfollowArtist } from "@/lib/api/catalog";
import { createListenEntry } from "@/lib/api/diary";
import { toggleFavorite } from "@/lib/api/favorites";
import { toggleWantToListen } from "@/lib/api/want-to-listen";
import type { ReleaseGroup, ReleaseGroupCategory } from "@/lib/api/schemas/catalog";
import type { ListenEntry } from "@/lib/api/schemas/diary";
import { formatStars } from "@/components/album/album-format";
import { artistHref } from "@/lib/catalog-links";
import { DISCOGRAPHY_ANCHOR, DISCOGRAPHY_FILTER_EVENT } from "./discography-filter";

// Panel "Tu relación" de la página de artista (openspec: redesign-artist-page, capability
// `artist-personal-panel`). Mismo lenguaje que el panel del álbum, con las filas que aplican
// a un artista: Siguiendo, Favorito y Pendiente como conmutadores; Escuchas y Colección
// calculadas desde sus discos (nunca con el total de la discografía, que la regla de
// recorridos prohíbe fuera de su gestión); En vivo (conciertos registrados, openspec: add-my-concerts); Listas; y Recorrido (barra sin cifras). Sin
// estrellas ni reseña del artista.

export interface ArtistRelationState {
  following: boolean;
  favorited: boolean;
  pending: boolean;
  listens: { albumCount: number; last: { title: string | null; at: string } | null };
  collection: { have: number; seeking: number };
  /** Conciertos propios registrados del artista (openspec: add-my-concerts); opcional para los tests. */
  concerts?: number;
  /** Discos suyos que valoraste y tu media (openspec: refine-artist-page-phase3); sin el total de la discografía. */
  rated?: { count: number; average: number | null };
  ownListMemberships: PickerMembership[];
  journey: { state: "in_progress" | "complete" | "archived"; progress: number } | null;
}

interface ArtistRelationPanelProps {
  artistId: string;
  artistName: string;
  /** `null` para visitantes anónimos. */
  state: ArtistRelationState | null;
  categoryLabels: Record<ReleaseGroupCategory, string>;
  /** Enlace a la discografía propia, cuando ya existe. */
  discographyHref?: string | null;
}

const panelClass = "flex h-full flex-col gap-3 rounded border border-ink-border bg-ink-surface p-4";
// Acciones de texto en gris: el ámbar del panel queda para los conmutadores activos.
const linkButton =
  "-my-1 py-1 font-data text-xs text-paper-muted underline-offset-2 hover:text-paper hover:underline disabled:cursor-not-allowed disabled:opacity-50";
// Con sesión el panel es una franja bajo la portada (openspec: refine-artist-stage): conmutadores a un lado, filas en columnas.
const stripClass =
  "grid grid-cols-1 gap-5 rounded border border-ink-border bg-ink-surface p-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8 lg:p-5";

/**
 * Fila del panel: la etiqueta y su acción en la primera línea, el valor debajo. En la columna
 * angosta del panel, un valor largo ("2 discos · Man’s Best Friend, hace 4 días") no empuja la
 * acción a una línea suelta ni desalinea las filas entre sí.
 */
function Field({ label, action, children }: { label: string; action?: ReactNode; children: ReactNode }) {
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

/** Valor de una fila: atenuado cuando dice que no hay nada ("Sin escuchas"). */
function Value({ empty, children }: { empty: boolean; children: ReactNode }) {
  return <p className={`font-body text-sm ${empty ? "text-paper-muted" : "text-paper"}`}>{children}</p>;
}

export function ArtistRelationPanel(props: ArtistRelationPanelProps) {
  const t = useTranslations("catalog.artist.relation");
  if (!props.state) {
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
  return <AuthenticatedPanel {...props} state={props.state} />;
}

function AuthenticatedPanel({
  artistId,
  artistName,
  state,
  categoryLabels,
  discographyHref = null,
}: ArtistRelationPanelProps & { state: ArtistRelationState }) {
  const t = useTranslations("catalog.artist.relation");
  const format = useFormatter();
  const locale = useLocale();
  const router = useRouter();
  const target = { type: "artist" as const, id: artistId };

  const [following, setFollowing] = useState(state.following);
  const [favorited, setFavorited] = useState(state.favorited);
  const [pending, setPending] = useState(state.pending);
  const [last, setLast] = useState(state.listens.last);
  const [loggedEntry, setLoggedEntry] = useState<ListenEntry | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [memberships, setMemberships] = useState(state.ownListMemberships);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [concerts, setConcerts] = useState(state.concerts ?? 0);
  const [concertFormOpen, setConcertFormOpen] = useState(false);
  const concertButton = useRef<HTMLButtonElement>(null);
  // Los discos del modal se piden al abrirlo (openspec: refine-artist-page-phase1, design D2).
  const [journeyAlbums, setJourneyAlbums] = useState<ReleaseGroup[] | null>(null);
  const [journeyLoading, setJourneyLoading] = useState(false);
  const listsChanged = useRef(false);
  const listsButton = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState<"follow" | "favorite" | "pending" | "listen" | null>(null);
  const [error, setError] = useState<"saveError" | "journeyLoadError" | null>(null);

  async function run(kind: NonNullable<typeof busy>, action: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch {
      setError("saveError");
    } finally {
      setBusy(null);
    }
  }

  const toggleFollow = () =>
    run("follow", async () => {
      const next = !following;
      await (next ? followArtist(artistId) : unfollowArtist(artistId));
      setFollowing(next);
      // El conteo de seguidores del bloque de comunidad sale del servidor.
      router.refresh();
    });

  const toggleFav = () =>
    run("favorite", async () => {
      setFavorited((await toggleFavorite(target)) !== null);
      router.refresh();
    });

  const togglePending = () =>
    run("pending", async () => {
      setPending((await toggleWantToListen(target)) !== null);
    });

  const logListen = () =>
    run("listen", async () => {
      const entry = await createListenEntry(target);
      setLoggedEntry(entry);
      setDetailsOpen(false);
      setLast({ title: null, at: entry.createdAt });
      // Registrar una escucha retira al artista de Pendiente (spec want-to-listen).
      setPending(false);
    });

  const closePicker = () => {
    setPickerOpen(false);
    listsButton.current?.focus();
    if (listsChanged.current) {
      listsChanged.current = false;
      router.refresh();
    }
  };

  // Hasta hidratar, el instante de referencia es el `now` de la request (src/i18n/request.ts),
  // el mismo que usó el servidor: con `new Date()` el texto ("hace 48 segundos") no coincidía y
  // React descartaba el HTML. Después de hidratar, la hora real: una escucha recién registrada
  // es posterior al `now` de la request y saldría "dentro de…".
  const requestNow = useNow();
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const relativeDate = (iso: string) => format.relativeTime(new Date(iso), hydrated ? new Date() : requestNow);
  const noListens = !last && state.listens.albumCount === 0;
  const listensSummary = (() => {
    if (noListens) return t("listensNone");
    const parts: string[] = [];
    if (state.listens.albumCount > 0) parts.push(t("listensAlbums", { count: state.listens.albumCount }));
    if (last) parts.push(last.title ? t("listensLast", { title: last.title, date: relativeDate(last.at) }) : relativeDate(last.at));
    return parts.join(" · ");
  })();

  const { have, seeking } = state.collection;
  const noCollection = have === 0 && seeking === 0;
  const collectionSummary =
    noCollection
      ? t("collectionNone")
      : [have > 0 ? t("collectionHave", { count: have }) : null, seeking > 0 ? t("collectionSeeking", { count: seeking }) : null]
          .filter(Boolean)
          .join(" · ");

  return (
    <aside aria-label={t("heading")} className={stripClass}>
      <div className="flex flex-col gap-3">
      <h2 className="font-display text-sm text-paper-muted">{t("heading")}</h2>

      <div className="grid grid-cols-3 gap-2">
        <ToggleChip
          pressed={following}
          disabled={busy === "follow"}
          onClick={() => void toggleFollow()}
          icon={<FollowIcon active={following} />}
          label={following ? t("following") : t("follow")}
          stacked
        />
        <ToggleChip
          pressed={favorited}
          disabled={busy === "favorite"}
          onClick={() => void toggleFav()}
          icon={<HeartIcon filled={favorited} />}
          label={t("favorite")}
          stacked
        />
        <ToggleChip
          pressed={pending}
          disabled={busy === "pending"}
          onClick={() => void togglePending()}
          icon={<BookmarkIcon filled={pending} />}
          label={t("pending")}
          stacked
        />
      </div>
      </div>

      {/* Filas en columnas (openspec: refine-artist-stage): cada celda guarda lo que despliega su fila. */}
      <div className="grid min-w-0 grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-2">
        <Field
          label={t("listens")}
          action={
            <button type="button" className={linkButton} disabled={busy === "listen"} onClick={() => void logListen()}>
              {busy === "listen" ? t("logging") : t("logListen")}
            </button>
          }
        >
          <Value empty={noListens}>{listensSummary}</Value>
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
        </div>
        <Field label={t("collection")}>
          <Value empty={noCollection}>{collectionSummary}</Value>
        </Field>
        <div className="flex min-w-0 flex-col">
        <Field
          label={t("live")}
          action={
            <button
              ref={concertButton}
              type="button"
              // Nombre propio: "+ Registrar" a secas ya es el botón de la fila Escuchas.
              aria-label={t("liveLogLabel")}
              className={linkButton}
              onClick={() => setConcertFormOpen(true)}
            >
              {t("liveLog")}
            </button>
          }
        >
          {concerts > 0 ? (
            <Link href={`/me/concerts?artista=${artistId}`} className={`self-start font-body text-sm ${SECONDARY_LINK}`}>
              {t("liveCount", { count: concerts })}
            </Link>
          ) : (
            <Value empty>{t("liveNone")}</Value>
          )}
        </Field>
        {concertFormOpen && (
          <ConcertFormDialog
            open
            mode="create"
            artist={{ id: artistId, name: artistName }}
            onClose={() => {
              setConcertFormOpen(false);
              concertButton.current?.focus();
            }}
            onSaved={() => {
              setConcerts((count) => count + 1);
              setConcertFormOpen(false);
              concertButton.current?.focus();
            }}
          />
        )}
        </div>
        {(state.rated || discographyHref) && (
        <div className="flex min-w-0 flex-col gap-1">
        {state.rated && (
          <Field
            label={t("rated")}
            action={
              state.rated.count > 0 ? (
                <button type="button" className={linkButton} onClick={() => showUnrated(artistName, artistId, router)}>
                  {t("showUnrated")} →
                </button>
              ) : undefined
            }
          >
            <Value empty={state.rated.count === 0}>
              {state.rated.count > 0
                ? t("ratedSummary", {
                    count: state.rated.count,
                    average: formatStars(state.rated.average ?? 0, locale),
                  })
                : t("ratedNone")}
            </Value>
          </Field>
        )}
        {discographyHref ? (
          <Link href={discographyHref} className={`${linkButton} self-start`}>
            {t("discographyLamina")} →
          </Link>
        ) : null}
        </div>
        )}
        <div className="flex min-w-0 flex-col gap-1">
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

        <div className="flex min-w-0 flex-col">
        <Field
          label={t("journey")}
          action={
            state.journey ? (
              <Link href={`/me/artist-journeys/${artistId}`} className={linkButton}>
                {t("journeyManage")} →
              </Link>
            ) : (
              <button
                type="button"
                className={linkButton}
                disabled={journeyLoading}
                aria-busy={journeyLoading || undefined}
                onClick={async () => {
                  setJourneyLoading(true);
                  setError(null);
                  try {
                    setJourneyAlbums(await getArtistJourneyAlbums(artistId));
                  } catch {
                    setError("journeyLoadError");
                  } finally {
                    setJourneyLoading(false);
                  }
                }}
              >
                {t("journeyStart")}
              </button>
            )
          }
        >
          {state.journey ? (
            <div className="flex items-center gap-3">
              <span className="font-body text-sm text-paper">{t(`journeyStates.${state.journey.state}`)}</span>
              {state.journey.state !== "archived" && (
                // Señal discreta sin fracción numérica (spec artist-journey).
                <span
                  role="progressbar"
                  aria-label={t("journeyProgress")}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(state.journey.progress * 100)}
                  className="block h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-ink-border"
                >
                  <span className="block h-full rounded-full bg-petrol" style={{ width: `${Math.round(state.journey.progress * 100)}%` }} />
                </span>
              )}
            </div>
          ) : (
            <Value empty>{t("journeyNone")}</Value>
          )}
        </Field>
        {journeyAlbums && (
          <ArtistJourneyStartModal
            artistId={artistId}
            artistName={artistName}
            albums={journeyAlbums}
            categoryLabels={categoryLabels}
            onClose={() => setJourneyAlbums(null)}
          />
        )}
        </div>
      </div>

      {error && (
        <p role="alert" className="font-data text-xs text-danger lg:col-span-2">
          {t(error)}
        </p>
      )}
    </aside>
  );
}

/**
 * "Ver sin valorar": activa el filtro de la discografía (openspec: refine-artist-page-phase3, design D3). En la pestaña
 * Discografía avisa con un evento y lleva la vista a la discografía; desde otra pestaña navega con `?filter=unrated`.
 */
function showUnrated(artistName: string, artistId: string, router: ReturnType<typeof useRouter>) {
  const discography = document.getElementById(DISCOGRAPHY_ANCHOR);
  if (discography) {
    window.dispatchEvent(new CustomEvent(DISCOGRAPHY_FILTER_EVENT, { detail: "unrated" }));
    discography.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  router.push(`${artistHref(artistName, artistId)}?filter=unrated`);
}

function FollowIcon({ active }: { active: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0">
      {active ? (
        <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      )}
    </svg>
  );
}

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4 shrink-0">
      <path d="M6.5 3.5h11v17l-5.5-4-5.5 4z" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
