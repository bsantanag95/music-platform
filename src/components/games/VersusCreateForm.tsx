"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { BracketFace } from "@/components/laminas/BracketFace";
import { Link, useRouter } from "@/i18n/navigation";
import { getVersusPair } from "@/lib/api/games";
import { createVersus } from "@/lib/api/laminas";
import type { VersusPair } from "@/lib/api/schemas/games";
import { otherSide, VERSUS_SIDES, type VersusSide } from "@/lib/brackets/versus";
import { versusPalette } from "@/lib/brackets/versus-palette";
import { versusStatus } from "@/lib/games/form-status";
import { plainFace, type Entrant } from "./entrants";
import { EntrantPicker } from "./EntrantPicker";
import { GameField } from "./fields";
import { GameCreateLayout } from "./GameCreateLayout";
import { useCreateError } from "./use-create-error";
import { useEntrantDetails } from "./use-entrants";
import { useVersusDraft } from "./use-versus-draft";
import { VersusCrossings, VersusPool } from "./VersusBuilder";

// Alta de «Canción por canción» (openspec: add-versus-albums, spec versus-duels): dos discos, qué canciones compiten, cuántos cruces y quién va
// contra quién. Los cruces se ven y se cambian antes de crear.

/** Un disco que ya viene puesto, desde «Enfrentar con…» de su ficha. */
export interface PresetAlbum {
  id: string;
  name: string;
  artistName: string | null;
}

const TITLE_MAX = 100;
/** Mientras no llega el color de las carátulas. */
const RESERVE = versusPalette(null, null);

const toEntrant = ({ id, name, artistName }: PresetAlbum): Entrant => ({ id, title: name, subtitle: artistName, face: plainFace(id, name), score: null, resolved: false });

export function VersusCreateForm({ preset }: { preset: Record<VersusSide, PresetAlbum | null> }) {
  const t = useTranslations("duels.gameForm");
  const router = useRouter();
  const [chosen, setChosen] = useState<Record<VersusSide, Entrant | null>>(() => ({ a: preset.a && toEntrant(preset.a), b: preset.b && toEntrant(preset.b) }));
  const picked = useEntrantDetails(
    "release-group",
    useMemo(() => VERSUS_SIDES.flatMap((side) => chosen[side] ?? []), [chosen]),
  );
  const albums = { a: detailed("a"), b: detailed("b") };
  function detailed(side: VersusSide): Entrant | null {
    return picked.find((album) => album.id === chosen[side]?.id) ?? null;
  }
  const [idA, idB] = [chosen.a?.id ?? null, chosen.b?.id ?? null];
  const draft = useVersusDraft({ a: idA, b: idB });
  const [editedTitle, setEditedTitle] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useCreateError();

  const [pair, setPair] = useState<{ key: string; found: VersusPair } | null>(null);
  const key = `${idA}:${idB}`;
  useEffect(() => {
    if (!idA || !idB) return;
    const controller = new AbortController();
    getVersusPair(idA, idB, controller.signal).then(
      (found) => {
        if (!controller.signal.aborted) setPair({ key: `${idA}:${idB}`, found });
      },
      // Sin respuesta se arma igual, con los colores de reserva y sin aviso.
      () => undefined,
    );
    return () => controller.abort();
  }, [idA, idB]);
  const known = pair?.key === key ? pair.found : null;
  const tones = known?.tones ?? RESERVE;

  const suggestion = albums.a && albums.b ? t("versus.suggestedTitle", { a: albums.a.title, b: albums.b.title }).slice(0, TITLE_MAX) : "";
  const title = editedTitle ?? suggestion;
  const progress = (side: VersusSide) => {
    const { status, included } = draft[side];
    return status === "artist" ? "album" : status === "ready" ? included : status;
  };
  const status = versusStatus({ sides: { a: progress("a"), b: progress("b") }, crossings: draft.crossings, title });
  const values = status.values && "side" in status.values ? { ...status.values, name: albums[status.values.side]?.title ?? "" } : (status.values ?? {});

  async function submit() {
    if (!idA || !idB) return;
    setPending(true);
    setError(null);
    try {
      const created = await createVersus({ title: title.trim(), albumIds: { a: idA, b: idB }, targetIds: draft.targetIds });
      router.push(`/me/cards/${created.id}`);
    } catch (reason) {
      setError(reason);
      setPending(false);
    }
  }

  return (
    <GameCreateLayout
      kind="versus"
      title={title}
      titleMax={TITLE_MAX}
      onTitle={setEditedTitle}
      status={status}
      statusText={t(`status.${status.message}`, values)}
      visibilityHelp={t("visibilityHelp.versus")}
      pending={pending}
      error={error}
      onSubmit={() => void submit()}
      preview={
        draft.ready ? (
          <VersusCrossings draft={draft} tones={tones} />
        ) : (
          <p className="font-body text-[15px] text-paper-muted">{t("versus.previewEmpty")}</p>
        )
      }
    >
      {known?.versus ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-ink-border bg-ink-surface px-4 py-3" data-versus-existing>
          <p className="min-w-0 font-body text-[15px] text-paper">{t("versus.existing", { count: known.versus.plays })}</p>
          <Link href={`/tournaments/${known.versus.id}`} className="inline-flex min-h-11 items-center font-display text-[15px] font-medium text-amber underline-offset-4 hover:underline">
            {t("versus.playExisting")}
          </Link>
        </div>
      ) : null}
      <GameField label={t("versus.albums")} help={t("versus.albumsHelp")} name="entrants">
        <div className="grid grid-cols-1 gap-8 pt-1 sm:grid-cols-2 sm:gap-7">
          {VERSUS_SIDES.map((side) => {
            const album = albums[side];
            return (
              <section key={side} aria-label={t(`versus.side.${side}`)} className="flex min-w-0 flex-col gap-3">
                {album ? (
                  <>
                    <div className="flex min-h-[4.75rem] items-center gap-3">
                      <BracketFace face={album.face} className="size-[60px] text-lg" />
                      <p className="flex min-w-0 flex-1 flex-col">
                        <span className="line-clamp-2 break-words font-display text-lg font-semibold leading-tight text-paper">{album.title}</span>
                        {album.subtitle ? <span className="truncate font-body text-sm text-paper-muted">{album.subtitle}</span> : null}
                      </p>
                      <button
                        type="button"
                        aria-label={t("versus.changeAlbum", { name: album.title })}
                        onClick={() => setChosen({ ...chosen, [side]: null })}
                        className="min-h-11 shrink-0 px-1 font-display text-sm text-paper-muted underline-offset-4 hover:text-paper hover:underline"
                      >
                        {t("change")}
                      </button>
                    </div>
                    <VersusPool draft={draft} side={side} name={album.title} tone={tones[side]} />
                  </>
                ) : (
                  <EntrantPicker
                    entityType="release-group"
                    label={t(`versus.search.${side}`)}
                    picked={picked}
                    full={false}
                    max={1}
                    // El otro lado ya ofrece las suyas: dos veces lo mismo no ayuda.
                    suggestions={side === "a" || chosen[otherSide(side)] !== null}
                    onPick={(entrant) => setChosen({ ...chosen, [side]: entrant })}
                  />
                )}
              </section>
            );
          })}
        </div>
      </GameField>
    </GameCreateLayout>
  );
}
