"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { EmptyState } from "@/components/ui/EmptyState";
import { UndoToast } from "@/components/ui/UndoToast";
import { useProgressFilters } from "@/components/progress/use-progress-filters";
import { FollowedArtistToolbar } from "./FollowedArtistToolbar";
import { FollowedArtistSegments } from "./FollowedArtistSegments";
import {
  countBySegment,
  inSegment,
  parseFollowedArtistFilters,
  sortByLatestRelease,
  type FollowedArtistSegment,
  type FollowedArtistSort,
} from "./followed-artist-filters";
import { OWN_DATA_CHANGED_EVENT } from "@/components/quick-actions/quick-actions-changes";
import { FollowedArtistModeSwitcher } from "./FollowedArtistModeSwitcher";
import { useFollowedArtistViewMode } from "./use-followed-artist-view-mode";
import { FollowedArtistRow } from "./FollowedArtistRow";
import { followArtist, unfollowArtist } from "@/lib/api/catalog";
import type { FollowedArtistDto } from "@/lib/api/schemas/profiles";

interface FollowedArtistListProps {
  initial: FollowedArtistDto[];
  // Filtros leídos de la URL por la página, ya validados (refine-artists-page-phase1, D4).
  initialFilters?: { q?: string; sort?: FollowedArtistSort; segment?: FollowedArtistSegment };
}

const FILTER_DEFAULTS: { q: string; sort: FollowedArtistSort; segment: FollowedArtistSegment } = {
  q: "",
  sort: "recent",
  segment: "all",
};

interface Unfollowed {
  artist: FollowedArtistDto;
  index: number;
  undoing: boolean;
  failed: boolean;
}

// Lista de gestión de `/me/artists` (openspec: add-artist-following), con buscador + orden + modos de vista. Opera
// sobre la lista completa que trae la página (`listAllFollowedArtists`), así que buscar y ordenar es filtrado/orden en
// memoria; búsqueda y orden se reflejan en la URL. Dejar de seguir quita la fila y ofrece Deshacer
// (refine-artists-page-phase1, D2).
export function FollowedArtistList({ initial, initialFilters }: FollowedArtistListProps) {
  const t = useTranslations("users.artistsFollowed");
  const [mode, setMode, ready] = useFollowedArtistViewMode();
  const [filters, setFilter] = useProgressFilters(FILTER_DEFAULTS, parseFollowedArtistFilters, initialFilters);
  const [items, setItems] = useState(initial);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [unfollowed, setUnfollowed] = useState<Unfollowed | null>(null);
  const router = useRouter();

  // Lo que se sigue desde "+ Seguir artista" (o cualquier acción rápida) llega como evento: se vuelve a pedir la página
  // y la lista se sincroniza con lo que trae el servidor (redesign-artists-toolbar, D1).
  useEffect(() => setItems(initial), [initial]);
  useEffect(() => {
    const onChanged = () => router.refresh();
    window.addEventListener(OWN_DATA_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(OWN_DATA_CHANGED_EVENT, onChanged);
  }, [router]);

  const counts = useMemo(() => countBySegment(items), [items]);

  const filtered = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const list = items.filter(
      (artist) => inSegment(artist, filters.segment) && (!q || artist.name.toLowerCase().includes(q)),
    );
    // "recent": el servicio ya entrega desc(createdAt) — no hay que reordenar.
    if (filters.sort === "alpha") return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (filters.sort === "release") return sortByLatestRelease(list);
    return list;
  }, [items, filters]);

  // Con el segmento Todos y alguna novedad, "Con novedades" arriba y "El resto" debajo, con el orden elegido dentro de
  // cada una (redesign-artists-rows, D3). En los demás segmentos, una sola lista sin título.
  const sections = useMemo(() => {
    const withNews = filtered.filter((artist) => artist.news);
    if (filters.segment !== "all" || withNews.length === 0) {
      return [{ key: "all", title: null as string | null, artists: filtered }];
    }
    const rest = filtered.filter((artist) => !artist.news);
    return [
      { key: "news", title: t("sectionNews") as string | null, artists: withNews },
      ...(rest.length > 0 ? [{ key: "rest", title: t("sectionRest") as string | null, artists: rest }] : []),
    ];
  }, [filtered, filters.segment, t]);

  async function handleUnfollow(artist: FollowedArtistDto) {
    setBusyId(artist.id);
    setError(false);
    try {
      await unfollowArtist(artist.id);
      const index = items.findIndex((item) => item.id === artist.id);
      setItems((current) => current.filter((item) => item.id !== artist.id));
      setUnfollowed({ artist, index, undoing: false, failed: false });
    } catch {
      setError(true);
    } finally {
      setBusyId(null);
    }
  }

  async function handleUndo() {
    if (!unfollowed) return;
    const { artist, index } = unfollowed;
    setUnfollowed({ ...unfollowed, undoing: true });
    try {
      await followArtist(artist.id);
      setItems((current) => {
        const next = [...current];
        next.splice(Math.min(index, next.length), 0, artist);
        return next;
      });
      setUnfollowed(null);
    } catch {
      setUnfollowed({ ...unfollowed, undoing: false, failed: true });
    }
  }

  const dismissToast = useCallback(() => setUnfollowed(null), []);

  const toast = unfollowed ? (
    <UndoToast
      key={unfollowed.artist.id}
      message={unfollowed.failed ? t("undoError") : t("unfollowed", { name: unfollowed.artist.name })}
      undoLabel={t("undo")}
      onUndo={unfollowed.failed ? undefined : () => void handleUndo()}
      onExpire={dismissToast}
      undoing={unfollowed.undoing}
    />
  ) : null;

  if (items.length === 0) {
    return (
      <>
        <EmptyState
          title={t("emptyTitle")}
          description={t("emptyDescription")}
          action={
            <Link
              href="/search?type=artist"
              className="rounded-md border border-ink-border bg-ink-surface px-4 py-2 font-data text-sm text-paper transition-colors hover:border-amber"
            >
              {t("emptyCta")}
            </Link>
          }
        />
        {toast}
      </>
    );
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <FollowedArtistToolbar
          searchInput={filters.q}
          onSearchInput={(value) => setFilter("q", value)}
          sort={filters.sort}
          onSortChange={(value) => setFilter("sort", value)}
        />
        <div className="flex justify-end">
          <FollowedArtistModeSwitcher mode={mode} onChange={setMode} />
        </div>
      </div>

      <FollowedArtistSegments
        value={filters.segment}
        onChange={(value) => setFilter("segment", value)}
        counts={counts}
      />

      {error ? (
        <p role="alert" className="font-data text-xs text-danger">
          {t("unfollowError")}
        </p>
      ) : null}

      {!ready ? (
        // Marcador mientras se lee el modo guardado: no se pinta Índice para saltar a Gráfico (D4).
        <div aria-hidden data-testid="followed-artists-placeholder" className="flex flex-col gap-2">
          {Array.from({ length: Math.min(Math.max(filtered.length, 1), 4) }, (_, index) => (
            <div key={index} className="h-14 rounded-lg bg-ink-surface motion-safe:animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState title={t("noResultsTitle")} description={t("noResultsDescription")} />
      ) : (
        sections.map((section) => (
          <section key={section.key} aria-labelledby={section.title ? `followed-section-${section.key}` : undefined}>
            {section.title ? (
              <h2
                id={`followed-section-${section.key}`}
                className={`mb-2 font-data text-[11px] uppercase tracking-wider ${section.key === "news" ? "text-amber" : "text-paper-muted"}`}
              >
                {section.title} <span className="text-paper-muted/70">{section.artists.length}</span>
              </h2>
            ) : null}
            <ul
              className={
                mode === "graphic"
                  ? "grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5"
                  : "flex flex-col divide-y divide-ink-border rounded-lg border border-ink-border"
              }
            >
              {section.artists.map((artist) => (
                <FollowedArtistRow
                  key={artist.id}
                  artist={artist}
                  mode={mode}
                  onUnfollow={(target) => void handleUnfollow(target)}
                  busy={busyId === artist.id}
                />
              ))}
            </ul>
          </section>
        ))
      )}
      {toast}
    </div>
  );
}
