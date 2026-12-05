"use client";

import { useTranslations } from "next-intl";
import { ReleaseGroupCover } from "@/components/catalog/ReleaseGroupCover";
import { ONBOARDING_MAX_ALBUMS } from "@/services/social/types";
import type { PickedAlbum } from "./AlbumIdentityPicker";
import { PanelHeading } from "./WelcomeStepLayout";

/** Sugerencia del paso 1: entre 3 y 5 (el tope es `ONBOARDING_MAX_ALBUMS`). */
const SUGGESTED_MAX = 5;

interface WelcomeShelfProps {
  picked: PickedAlbum[];
  busyIds: string[];
  onRemove: (album: PickedAlbum) => void;
}

// «Tu estantería» (redesign-welcome-phase2): seis huecos que se llenan con la carátula de cada álbum elegido, con
// «Quitar» en cada uno; el sexto es opcional (punteado). Debajo, un medidor hacia la sugerencia de 3–5.
export function WelcomeShelf({ picked, busyIds, onRemove }: WelcomeShelfProps) {
  const t = useTranslations("onboarding");
  const slots = Array.from({ length: ONBOARDING_MAX_ALBUMS }, (_, index) => picked[index] ?? null);

  return (
    <>
      <PanelHeading title={t("shelf.heading")} count={t("shelf.count", { count: picked.length })} />
      <ul className="grid grid-cols-3 gap-2.5">
        {slots.map((album, index) =>
          album ? (
            <li key={album.id} className="relative aspect-square overflow-hidden rounded-md bg-ink">
              <span aria-hidden="true" className="absolute inset-0 [&>*]:size-full">
                <ReleaseGroupCover
                  releaseGroupId={album.id}
                  coverThumbUrl={album.coverThumbUrl}
                  coverResolved={album.coverResolved}
                  className="size-full"
                />
              </span>
              <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/85 to-transparent px-1.5 pb-1 pt-4 font-display text-[0.6875rem] text-white">
                {album.title}
              </span>
              <button
                type="button"
                disabled={busyIds.includes(album.id)}
                aria-label={t("door1.removeLabel", { title: album.title })}
                onClick={() => onRemove(album)}
                className="absolute right-0 top-0 grid size-11 place-items-center disabled:opacity-50"
              >
                <span
                  aria-hidden="true"
                  className="grid size-7 place-items-center rounded-full border border-white/25 bg-ink/85 font-display text-sm text-paper"
                >
                  ×
                </span>
              </button>
            </li>
          ) : (
            <li
              key={`empty-${index}`}
              aria-hidden="true"
              className={`grid aspect-square place-items-center rounded-md border border-paper-muted/25 font-data text-xs text-paper-muted/60 ${
                index >= SUGGESTED_MAX ? "border-dotted" : "border-dashed"
              }`}
            >
              {index + 1}
            </li>
          ),
        )}
      </ul>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-ink">
        <div
          className="h-full rounded-full bg-amber transition-[width] duration-300"
          style={{ width: `${Math.min(100, (picked.length / SUGGESTED_MAX) * 100)}%` }}
        />
      </div>
    </>
  );
}
