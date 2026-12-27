"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { BracketFace } from "@/components/laminas/BracketFace";
import type { VersusSide } from "@/lib/brackets/versus";
import { formatTrackDuration } from "@/lib/manual-releases";
import { useAlbumSongs, useVersusEntrants } from "./use-entrants";
import type { VersusDraftState } from "./use-versus-draft";

// Agregar canciones de un artista abriendo sus discos (openspec: add-versus-artists, D4). La propuesta solo conoce los discos con pistas guardadas; aquí se
// llega a cualquiera, y las suyas se traen al abrirlo.

const NOTE = "py-2 font-body text-[15px] text-paper-muted";

interface DiscsProps {
  draft: VersusDraftState;
  side: VersusSide;
  artistId: string;
  name: string;
}

export function VersusDiscs({ draft, side, artistId, name }: DiscsProps) {
  const t = useTranslations("duels.gameForm.versus");
  const { status, songs } = draft[side];
  const [asked, setAsked] = useState<boolean | null>(null);
  // Sin ninguna canción guardada no hay propuesta: los discos quedan a la vista.
  const open = asked ?? (status === "ready" && songs.length === 0);
  if (status !== "ready") return null;
  return (
    <div className="flex flex-col gap-2" data-versus-discs={side}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setAsked(!open)}
        className="min-h-11 w-fit rounded-lg border border-ink-border px-4 font-display text-sm font-medium text-paper transition-colors hover:border-amber"
      >
        {t(open ? "discs.close" : "discs.open")}
      </button>
      {open ? <DiscList draft={draft} side={side} artistId={artistId} name={name} /> : null}
    </div>
  );
}

function DiscList({ draft, side, artistId, name }: DiscsProps) {
  const t = useTranslations("duels.gameForm.versus");
  const { status, entrants, retry } = useVersusEntrants("artistAlbums", artistId);
  const [shown, setShown] = useState<string | null>(null);
  if (status === "failed") return <Failed onRetry={retry} />;
  if (status !== "ready") return <p role="status" className={NOTE}>{t("discs.loading")}</p>;
  if (entrants.length === 0) return <p className={NOTE}>{t("discs.none")}</p>;
  return (
    <ul aria-label={t("discs.label", { name })} className="max-h-[26rem] overflow-y-auto rounded-lg border border-ink-border p-1">
      {entrants.map((disc) => (
        <li key={disc.id}>
          <button
            type="button"
            aria-expanded={shown === disc.id}
            onClick={() => setShown(shown === disc.id ? null : disc.id)}
            className="flex min-h-12 w-full items-center gap-3 rounded px-2 py-1.5 text-left font-display text-[15px] font-medium leading-tight text-paper hover:bg-ink-surface"
          >
            <BracketFace face={disc.face} className="size-9 text-xs" />
            <span className="min-w-0 flex-1 break-words">{disc.title}</span>
          </button>
          {shown === disc.id ? <DiscSongs draft={draft} side={side} artistId={artistId} discId={disc.id} title={disc.title} /> : null}
        </li>
      ))}
    </ul>
  );
}

function DiscSongs({ draft, side, artistId, discId, title }: Omit<DiscsProps, "name"> & { discId: string; title: string }) {
  const t = useTranslations("duels.gameForm.versus");
  const { status, entrants, retry } = useAlbumSongs(discId);
  if (status === "failed") return <Failed onRetry={retry} />;
  if (status !== "ready") return <p role="status" className={`${NOTE} px-2`}>{t("loading", { mode: "artistSongs" })}</p>;
  // En un disco compartido, las que no son suyas no pueden competir por él.
  const own = entrants.filter((song) => song.artistIds?.includes(artistId));
  if (own.length === 0) return <p className={`${NOTE} px-2`}>{t("discs.noSongs")}</p>;
  const playing = new Set(draft[side].songs.filter((song) => song.included).map((song) => song.id));
  return (
    <ul aria-label={t("songsOf", { name: title, mode: "artistSongs" })} className="pb-2 pl-2">
      {own.map((song) => {
        const shared = draft.isShared(side, song);
        return (
          <li key={song.id}>
            <label className={`flex min-h-11 items-center gap-2.5 py-1 font-display text-[15px] leading-tight ${shared ? "text-paper-muted" : "cursor-pointer text-paper hover:bg-ink-surface"}`}>
              <input type="checkbox" checked={playing.has(song.id)} disabled={shared} onChange={() => draft.pick(side, song)} className="size-[18px] shrink-0 accent-amber disabled:opacity-40" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="break-words">{song.title}</span>
                {shared ? <span className="text-[13px] text-paper-muted">{t("reasons.shared", { mode: "artistSongs" })}</span> : null}
              </span>
              {song.durationSec ? <span className="shrink-0 pr-1 font-data text-[13px] tabular-nums text-paper-muted max-sm:hidden">{formatTrackDuration(song.durationSec)}</span> : null}
            </label>
          </li>
        );
      })}
    </ul>
  );
}

function Failed({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("duels.gameForm.versus");
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 p-2 font-body text-[15px] text-paper">
      {t("discs.failed")}
      <button type="button" onClick={onRetry} className="min-h-11 rounded-lg border border-ink-border px-4 font-display text-sm font-medium hover:border-amber">
        {t("retry")}
      </button>
    </div>
  );
}
