"use client";

import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { useTranslations } from "next-intl";
import { ReleaseGroupCover } from "@/components/catalog/ReleaseGroupCover";
import { useTargetSearch } from "@/components/quick-actions/use-target-search";
import { removeFavorite, toggleFavorite } from "@/lib/api/favorites";
import { isRecord } from "@/lib/session-state";
import { ONBOARDING_MAX_ALBUMS, type Audience } from "@/services/social/types";
import { AudienceNote } from "./AudienceNote";
import { categoryKey } from "./ResultCategory";
import { SearchStatus } from "./SearchStatus";

export interface PickedAlbum {
  id: string;
  title: string;
  artistName: string | null;
  year: number | null;
  /** Carátula que trajo el candidato elegido; ausente en un valor guardado antes (se resuelve aparte). */
  coverThumbUrl?: string | null;
  coverResolved?: boolean;
  /**
   * El álbum ya era favorito antes de elegirlo aquí: quitarlo de la selección no borra el favorito. Ausente en lo
   * guardado antes de que la bienvenida creara los favoritos al elegir: «aún no creado» (lo crea el cierre).
   */
  preexisting?: boolean;
}

/** Forma de un álbum elegido guardado en `sessionStorage` (un valor ajeno se descarta). */
export function isPickedAlbum(value: unknown): value is PickedAlbum {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.title === "string" &&
    (value.artistName === null || typeof value.artistName === "string") &&
    (value.year === null || typeof value.year === "number") &&
    (value.coverThumbUrl === undefined || value.coverThumbUrl === null || typeof value.coverThumbUrl === "string") &&
    (value.coverResolved === undefined || typeof value.coverResolved === "boolean") &&
    (value.preexisting === undefined || typeof value.preexisting === "boolean")
  );
}

interface AlbumIdentityPickerProps {
  picked: PickedAlbum[];
  /** Setter de la selección (admite función: las elecciones terminan de forma asíncrona). */
  onChange: Dispatch<SetStateAction<PickedAlbum[]>>;
  /** Audiencia efectiva de un favorito nuevo del usuario, para el aviso. */
  audience: Audience;
}

// Puerta 1 del onboarding: elegir hasta 6 álbumes (sugerencia 3–5) que son
// favoritos de álbum del usuario desde el momento de elegirlos, como lo que se
// hace en los demás pasos (redesign-welcome-phase1): cerrar la pestaña no pierde
// nada. Quitar borra el favorito solo si lo creó la bienvenida; el cierre
// (`POST /api/me/onboarding`) vuelve a enviar los ids y crea los que falten. Busca con el mismo motor
// que el diálogo "Añadir" (coincidencias locales primero, búsqueda completa
// después, con cancelación) y acota la búsqueda completa a álbumes de estudio:
// "los álbumes que te definen" no son sencillos ni versiones de desconocidos.
export function AlbumIdentityPicker({ picked, onChange, audience }: AlbumIdentityPickerProps) {
  const t = useTranslations("onboarding");
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const maxRef = useRef<HTMLParagraphElement>(null);
  const search = useTargetSearch("album", query, { category: "studio" });
  const [busyIds, setBusyIds] = useState<string[]>([]);
  const [errored, setErrored] = useState(false);
  // Fuera del estado: dos clics seguidos llegan antes de que React vuelva a pintar el botón.
  const inFlight = useRef(new Set<string>());
  // Adónde va el foco tras el próximo render. El campo se desmonta al llegar al tope y reaparece al
  // quitar desde él: enfocarlo en el clic no alcanza (el foco caía al <body>).
  const pendingFocus = useRef<"input" | "max" | null>(null);

  const pickedIds = new Set(picked.map((a) => a.id));
  const atMax = picked.length >= ONBOARDING_MAX_ALBUMS;
  const albums = search.candidates.filter((c) => !pickedIds.has(c.id));

  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    (target === "max" ? maxRef.current : inputRef.current)?.focus();
  });

  function setBusy(id: string, busy: boolean) {
    if (busy) inFlight.current.add(id);
    else inFlight.current.delete(id);
    setBusyIds([...inFlight.current]);
  }

  async function pick(album: (typeof albums)[number]) {
    if (inFlight.current.has(album.id) || pickedIds.has(album.id) || atMax) return;
    const queryAtClick = query;
    setBusy(album.id, true);
    setErrored(false);
    try {
      const target = { type: "release-group" as const, id: album.id };
      // `POST /api/me/favorites` alterna: `null` es que ya era favorito y se acaba de quitar. Se deja como
      // estaba y la elección queda marcada como preexistente (quitarla aquí no lo borra).
      let preexisting = false;
      if ((await toggleFavorite(target)) === null) {
        await toggleFavorite(target);
        preexisting = true;
      }
      const chosen: PickedAlbum = {
        id: album.id,
        title: album.title,
        artistName: album.subtitle,
        year: album.year,
        coverThumbUrl: album.coverThumbUrl,
        coverResolved: album.coverResolved,
        preexisting,
      };
      onChange((prev) => (prev.some((a) => a.id === album.id) ? prev : [...prev, chosen]));
      // El resultado elegido sale de la lista: se limpia el texto (salvo que ya se haya escrito otra búsqueda
      // mientras se guardaba) y el foco vuelve al campo, o al aviso del tope si el campo desaparece.
      setQuery((current) => (current === queryAtClick ? "" : current));
      pendingFocus.current = picked.length + 1 >= ONBOARDING_MAX_ALBUMS ? "max" : "input";
    } catch {
      setErrored(true);
    } finally {
      setBusy(album.id, false);
    }
  }

  async function remove(album: PickedAlbum) {
    if (inFlight.current.has(album.id)) return;
    setErrored(false);
    // Solo se borra el favorito que creó la bienvenida. Uno previo —o uno guardado en la pestaña antes de que
    // la bienvenida creara favoritos al elegir, que aún no existe— solo sale de la selección.
    if (album.preexisting === false) {
      setBusy(album.id, true);
      try {
        await removeFavorite({ type: "release-group", id: album.id });
      } catch {
        setErrored(true);
        return;
      } finally {
        setBusy(album.id, false);
      }
    }
    onChange((prev) => prev.filter((a) => a.id !== album.id));
    pendingFocus.current = "input";
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-ink-border bg-ink-surface p-6">
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-xl text-paper">{t("door1.heading")}</h2>
        <p className="font-body text-sm text-paper-muted">{t("door1.intro")}</p>
      </div>

      {picked.length > 0 && (
        <ul className="flex flex-col gap-2">
          {picked.map((album) => (
            <li
              key={album.id}
              className="flex items-center gap-3 rounded border border-ink-border bg-ink p-2"
            >
              <span aria-hidden="true" className="contents">
                <ReleaseGroupCover
                  releaseGroupId={album.id}
                  coverThumbUrl={album.coverThumbUrl}
                  coverResolved={album.coverResolved}
                  className="size-10"
                />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-display text-sm text-paper">{album.title}</span>
                <span className="block truncate font-data text-xs text-paper-muted">
                  {[album.artistName, album.year].filter(Boolean).join(" · ")}
                </span>
              </span>
              <button
                type="button"
                disabled={busyIds.includes(album.id)}
                aria-label={t("door1.removeLabel", { title: album.title })}
                onClick={() => void remove(album)}
                className="min-h-11 rounded px-2 font-data text-xs text-danger underline disabled:opacity-50"
              >
                {t("door1.remove")}
              </button>
            </li>
          ))}
        </ul>
      )}

      <p aria-live="polite" className="font-data text-xs text-paper-muted">
        {t("door1.selected", { count: picked.length })} · {t("door1.suggestion")}
      </p>

      {errored && (
        <p role="alert" className="font-data text-xs text-danger">
          {t("error")}
        </p>
      )}

      {atMax ? (
        <p ref={maxRef} tabIndex={-1} className="font-data text-xs text-paper-muted">
          {t("door1.max")}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 font-data text-xs text-paper">
            {t("door1.searchLabel")}
            <input
              ref={inputRef}
              type="search"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("door1.searchPlaceholder")}
              className="rounded border border-ink-border bg-ink px-3 py-2 font-body text-base text-paper placeholder:text-paper-muted sm:text-sm"
            />
          </label>
          <SearchStatus
            searchable={search.searchable}
            pending={search.pending}
            failed={search.failed}
            resultCount={albums.length}
            labels={{ searching: t("door1.searching"), noResults: t("door1.noResults"), error: t("searchError") }}
          />
          {albums.length > 0 && (
            <ul className="themed-scrollbar flex max-h-72 flex-col gap-1 overflow-y-auto">
              {albums.map((album) => {
                const category = categoryKey(album.category);
                const detail = [album.subtitle, album.year, category && t(`categories.${category}`)]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <li key={album.id}>
                    <button
                      type="button"
                      disabled={busyIds.includes(album.id)}
                      onClick={() => void pick(album)}
                      className="flex min-h-11 w-full items-center gap-2 rounded border border-ink-border bg-ink px-2 py-1.5 text-left transition-colors hover:border-amber disabled:opacity-50"
                    >
                      <span aria-hidden="true" className="contents">
                        <ReleaseGroupCover
                          releaseGroupId={album.id}
                          coverThumbUrl={album.coverThumbUrl}
                          coverResolved={album.coverResolved}
                          className="size-8 shrink-0"
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate font-body text-sm text-paper">{album.title}</span>
                        {detail && (
                          <span className="block truncate font-data text-xs text-paper-muted">{detail}</span>
                        )}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <AudienceNote kind="favorites" audience={audience} />
    </section>
  );
}
