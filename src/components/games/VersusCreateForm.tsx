"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { BracketFace } from "@/components/laminas/BracketFace";
import { Link, useRouter } from "@/i18n/navigation";
import { getVersusPair } from "@/lib/api/games";
import { createVersus } from "@/lib/api/laminas";
import { createLive } from "@/lib/api/live";
import type { VersusPair } from "@/lib/api/schemas/games";
import { otherSide, VERSUS_MODES, VERSUS_SIDES, versusEntryType, versusSideType, type VersusMode, type VersusSide } from "@/lib/brackets/versus";
import { versusPalette } from "@/lib/brackets/versus-palette";
import { versusStatus } from "@/lib/games/form-status";
import { LiveTimingFields, useLiveTiming } from "@/components/live/LiveTimingFields";
import { LIVE_LIMITS, liveEnd } from "@/lib/live/rules";
import { plainFace, type Entrant } from "./entrants";
import { EntrantPicker } from "./EntrantPicker";
import { Choice, GameField } from "./fields";
import { GameCreateLayout } from "./GameCreateLayout";
import { useCreateError } from "./use-create-error";
import { useEntrantDetails } from "./use-entrants";
import { useVersusDraft } from "./use-versus-draft";
import { VersusCrossings, VersusPool } from "./VersusBuilder";
import { VersusDiscs } from "./VersusDiscs";

// Alta de «Canción por canción» (openspec: add-versus-albums y add-versus-artists, spec versus-duels): qué se enfrenta, los dos discos o artistas, qué
// canciones o discos compiten, cuántos cruces y quién va contra quién. Los cruces se ven y se cambian antes de crear.
// En vivo (add-versus-live) son los mismos cruces, con cuánto dura y cuándo empieza.

/** Un disco o un artista que ya viene puesto, desde «Enfrentar con…» de su ficha. */
export interface PresetSide {
  id: string;
  name: string;
  artistName: string | null;
}

type VersusSideType = ReturnType<typeof versusSideType>;

const TITLE_MAX = 100;
/** Mientras no llega el color de las carátulas. */
const RESERVE = versusPalette(null, null);

const toEntrant = ({ id, name, artistName }: PresetSide): Entrant => ({ id, title: name, subtitle: artistName, face: plainFace(id, name), score: null, resolved: false });

type Sides = Record<VersusSide, Entrant | null>;
const NOBODY: Sides = { a: null, b: null };

export function VersusCreateForm({
  mode: initialMode = "albumSongs",
  preset,
  live: initialLive = false,
  liveBlocked = null,
}: {
  mode?: VersusMode;
  preset: Record<VersusSide, PresetSide | null>;
  live?: boolean;
  /** Por qué esta cuenta no puede crear algo en vivo ahora; `null` si puede. */
  liveBlocked?: "age" | "limit" | null;
}) {
  const t = useTranslations("duels.gameForm");
  const router = useRouter();
  const tLive = useTranslations("duels.live.create");
  const [mode, setMode] = useState(initialMode);
  const [wantsLive, setWantsLive] = useState(initialLive);
  const live = wantsLive && !liveBlocked;
  const timing = useLiveTiming();
  const sideType = versusSideType(mode);
  // Los discos y los artistas elegidos se guardan aparte: cambiar de modo y volver no los pierde.
  const [byType, setByType] = useState<Record<VersusSideType, Sides>>(() => ({
    "release-group": NOBODY,
    artist: NOBODY,
    [versusSideType(initialMode)]: { a: preset.a && toEntrant(preset.a), b: preset.b && toEntrant(preset.b) },
  }));
  const chosen = byType[sideType];
  const setSide = (side: VersusSide, entrant: Entrant | null) => setByType({ ...byType, [sideType]: { ...chosen, [side]: entrant } });
  const picked = useEntrantDetails(
    sideType,
    useMemo(() => VERSUS_SIDES.flatMap((side) => chosen[side] ?? []), [chosen]),
  );
  const albums = { a: detailed("a"), b: detailed("b") };
  function detailed(side: VersusSide): Entrant | null {
    return picked.find((album) => album.id === chosen[side]?.id) ?? null;
  }
  const [idA, idB] = [chosen.a?.id ?? null, chosen.b?.id ?? null];
  const draft = useVersusDraft(mode, { a: idA, b: idB });
  const [editedTitle, setEditedTitle] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useCreateError();

  const [pair, setPair] = useState<{ key: string; found: VersusPair } | null>(null);
  const key = `${mode}:${idA}:${idB}`;
  useEffect(() => {
    if (!idA || !idB) return;
    const controller = new AbortController();
    getVersusPair(mode, idA, idB, controller.signal).then(
      (found) => {
        if (!controller.signal.aborted) setPair({ key: `${mode}:${idA}:${idB}`, found });
      },
      // Sin respuesta se arma igual, con los colores de reserva y sin aviso.
      () => undefined,
    );
    return () => controller.abort();
  }, [mode, idA, idB]);
  const known = pair?.key === key ? pair.found : null;
  const tones = known?.tones ?? RESERVE;

  const suggestion = albums.a && albums.b ? t("versus.suggestedTitle", { a: albums.a.title, b: albums.b.title }).slice(0, TITLE_MAX) : "";
  const title = editedTitle ?? suggestion;
  const progress = (side: VersusSide) => {
    const { status, included } = draft[side];
    return status === "artist" ? "album" : status === "ready" ? included : status;
  };
  const status = versusStatus({ sides: { a: progress("a"), b: progress("b") }, crossings: draft.crossings, title, start: live ? timing.problem : undefined });
  const closes = timing.start ? timing.whenShort(liveEnd(timing.start, timing.roundLength, "versus", draft.crossings * 2)) : "";
  const values = { mode, date: closes, ...status.values, ...(status.values && "side" in status.values ? { name: albums[status.values.side]?.title ?? "" } : {}) };

  async function submit() {
    if (!idA || !idB) return;
    setPending(true);
    setError(null);
    try {
      if (live) {
        const { id } = await createLive({
          title: title.trim(),
          entityType: versusEntryType(mode),
          roundLength: timing.roundLength,
          startsAt: timing.requestedIso(),
          entries: draft.targetIds,
          versus: { mode, sides: { a: idA, b: idB } },
        });
        router.push(`/live/${id}`);
        return;
      }
      const created = await createVersus({ title: title.trim(), mode, sideIds: { a: idA, b: idB }, targetIds: draft.targetIds });
      router.push(`/me/cards/${created.id}`);
    } catch (reason) {
      setError(reason);
      setPending(false);
    }
  }

  return (
    <GameCreateLayout
      kind="versus"
      copy={live ? "versusLive" : "versus"}
      title={title}
      titleMax={TITLE_MAX}
      onTitle={setEditedTitle}
      status={status}
      statusText={t(`status.${status.message}`, values)}
      visibilityHelp={t(`visibilityHelp.${live ? "live" : "versus"}`)}
      pending={pending}
      error={error}
      onSubmit={() => void submit()}
      preview={
        draft.ready ? (
          <VersusCrossings draft={draft} tones={tones} />
        ) : (
          <p className="font-body text-[15px] text-paper-muted">{t("versus.previewEmpty", { mode })}</p>
        )
      }
    >
      <GameField label={t("versus.mode")}>
        <Choice options={VERSUS_MODES.map((value) => ({ value, label: t(`versus.modes.${value}`) }))} value={mode} onChange={setMode} />
      </GameField>
      <GameField label={t("versus.how")} help={t("versus.howHelp")}>
        <Choice
          options={[
            { value: "own", label: t("versus.ownPace") },
            { value: "live", label: t("versus.live") },
          ]}
          value={wantsLive ? "live" : "own"}
          onChange={(value) => setWantsLive(value === "live")}
        />
        {wantsLive && liveBlocked ? (
          <p role="status" data-live-ineligible={liveBlocked} className="font-body text-[15px] text-paper">
            {tLive(`ineligible.${liveBlocked}`, { days: LIVE_LIMITS.minAccountAgeDays })} {t("versus.liveFallback")}
          </p>
        ) : null}
      </GameField>
      {live ? <LiveTimingFields timing={timing} label={t("versus.length")} help={t("versus.lengthHelp")} /> : null}
      {known?.versus && !live ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 rounded-lg border border-ink-border bg-ink-surface px-4 py-3" data-versus-existing>
          <p className="min-w-0 font-body text-[15px] text-paper">{t("versus.existing", { count: known.versus.plays })}</p>
          <Link href={`/tournaments/${known.versus.id}`} className="inline-flex min-h-11 items-center font-display text-[15px] font-medium text-amber underline-offset-4 hover:underline">
            {t("versus.playExisting")}
          </Link>
        </div>
      ) : null}
      <GameField label={t("versus.sides", { mode })} help={t("versus.sidesHelp", { mode })} name="entrants">
        <div className="grid grid-cols-1 gap-8 pt-1 sm:grid-cols-2 sm:gap-7">
          {VERSUS_SIDES.map((side) => {
            const album = albums[side];
            return (
              <section key={side} aria-label={t(`versus.side.${side}`, { mode })} className="flex min-w-0 flex-col gap-3">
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
                        onClick={() => setSide(side, null)}
                        className="min-h-11 shrink-0 px-1 font-display text-sm text-paper-muted underline-offset-4 hover:text-paper hover:underline"
                      >
                        {t("change")}
                      </button>
                    </div>
                    <VersusPool draft={draft} side={side} name={album.title} tone={tones[side]} />
                    {mode === "artistSongs" ? <VersusDiscs key={album.id} draft={draft} side={side} artistId={album.id} name={album.title} /> : null}
                  </>
                ) : (
                  <EntrantPicker
                    key={sideType}
                    entityType={sideType}
                    label={t(`versus.search.${side}`, { mode })}
                    picked={picked}
                    full={false}
                    max={1}
                    // El otro lado ya ofrece las suyas: dos veces lo mismo no ayuda.
                    suggestions={side === "a" || chosen[otherSide(side)] !== null}
                    onPick={(entrant) => setSide(side, entrant)}
                  />
                )}
              </section>
            );
          })}
        </div>
        {/* Con un lado por elegir, los créditos van en su buscador. */}
        {chosen.a && chosen.b ? <PhotoCredits sides={picked.map((entrant) => ({ id: entrant.id, name: entrant.title, imageCredit: entrant.face.imageCredit }))} /> : null}
      </GameField>
    </GameCreateLayout>
  );
}
