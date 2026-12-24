"use client";

import { useState, type SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import { useTargetSearch } from "@/components/quick-actions/use-target-search";
import { useRouter } from "@/i18n/navigation";
import { createTierList, type TierListSourceInput } from "@/lib/api/laminas";
import { suggestTierTitle, type TierTitleSource, type TierTitleTranslator } from "@/lib/laminas/tier-title";
import { TIER_LIST_MAX_ITEMS } from "@/lib/laminas/tiers";
import { INSTRUMENTS, type Instrument } from "@/lib/musicians";
import { FIELD as field, SEGMENT_GROUP, SEGMENT_ROW, segmentOption as segment } from "./form-parts";
import { LaminaSourcePanel } from "./LaminaSourcePanel";
import { useLaminaSource } from "./use-lamina-source";

// Alta de una tier list (spec tier-laminas): de discos o de canciones, desde la discografía de un artista, las canciones de un disco, tus
// valoraciones con filtros o una lista propia. Cada ítem cae en el nivel de tu nota y lo que no valoraste, en la bandeja. Nace privada.
// También de artistas, de músicos de un instrumento y personalizada (add-tier-list-kinds): primero el tipo, después solo sus fuentes.

type EntityType = "release-group" | "recording" | "artist" | "custom";
/** El tipo que elige la persona: un músico es un artista con instrumento. */
type TierKind = "release-group" | "recording" | "artist" | "musician" | "custom";
type TierSource = "discography" | "album" | "ratings" | "list" | "lamina" | "members" | "followed" | "instrument" | "empty";

/** Resumen de una tier list ajena para "Arma la tuya" (add-tier-list-lamina-phase3): nunca sus ítems, notas ni bandeja. */
export interface TierFormInspiration {
  id: string;
  title: string;
  entityType: EntityType;
  instrument: Instrument | null;
  itemCount: number;
  labels: string[];
  customLabels: boolean;
  ownerUsername: string;
}

const KINDS: readonly TierKind[] = ["release-group", "recording", "artist", "musician", "custom"];

const SOURCES: Record<TierKind, readonly TierSource[]> = {
  "release-group": ["discography", "ratings", "list"],
  recording: ["album", "ratings", "list"],
  artist: ["members", "followed", "empty"],
  musician: ["members", "instrument", "empty"],
  custom: ["empty"],
};

function kindOf(entityType: EntityType, instrument: Instrument | null): TierKind {
  return entityType === "artist" && instrument ? "musician" : entityType;
}

export function TierListCreateForm({ inspiration = null }: { inspiration?: TierFormInspiration | null }) {
  const t = useTranslations("laminas.tier");
  const tInstrument = useTranslations("laminas.bracket.create.musicians.instruments");
  const router = useRouter();
  const [kind, setKind] = useState<TierKind>(inspiration ? kindOf(inspiration.entityType, inspiration.instrument) : "release-group");
  const [instrument, setInstrument] = useState<Instrument>(inspiration?.instrument ?? "guitar");
  const entityType: EntityType = kind === "musician" ? "artist" : kind;
  const [source, setSourceChoice] = useState<TierSource>(inspiration ? "lamina" : "discography");
  // Copiar las etiquetas de la otra persona es una elección, apagada por defecto.
  const [copyLabels, setCopyLabels] = useState(false);
  const [query, setQuery] = useState("");
  // El artista o el disco elegido en el buscador, para las fuentes que lo piden.
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  // `null` mientras la persona no lo toca: hasta entonces sigue a la fuente.
  const [editedTitle, setEditedTitle] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  // La vista previa de valoraciones y listas solo existe para discos y canciones.
  const preview = useLaminaSource({ entityType: entityType === "recording" ? "recording" : "release-group", slots: TIER_LIST_MAX_ITEMS, limit: TIER_LIST_MAX_ITEMS });
  const searches = source === "discography" || source === "album" || source === "members";
  const { candidates, searchable } = useTargetSearch(source === "album" ? "album" : "artist", searches && !picked ? query : "");

  function chooseSource(next: TierSource) {
    setSourceChoice(next);
    setPicked(null);
    setQuery("");
    setEditedTitle(null);
    preview.setSource(next === "ratings" || next === "list" ? next : "manual");
  }

  function chooseType(next: TierKind) {
    if (next === kind) return;
    setKind(next);
    chooseSource(sourcesFor(next)[0]!);
  }

  function chooseInstrument(next: Instrument) {
    setInstrument(next);
    setEditedTitle(null);
  }

  // "Como la de @usuario" solo existe para el tipo de esa tier list (y, en músicos, para su instrumento).
  function sourcesFor(type: TierKind): readonly TierSource[] {
    const sameKind = inspiration && kindOf(inspiration.entityType, inspiration.instrument) === type && (type !== "musician" || inspiration.instrument === instrument);
    return sameKind ? ["lamina", ...SOURCES[type]] : SOURCES[type];
  }

  const instrumentName = tInstrument(instrument);
  const titleSource: TierTitleSource | null =
    source === "lamina" || source === "empty"
      ? null
      : source === "discography"
      ? picked && { type: "discography", artist: picked.name }
      : source === "album"
        ? picked && { type: "album", album: picked.name }
        : source === "members"
          ? picked && { type: "members", band: picked.name, instrument: kind === "musician" ? instrumentName : null }
          : source === "followed"
            ? { type: "followed" }
            : source === "instrument"
              ? { type: "instrument", instrument: instrumentName }
              : source === "list"
                ? { type: "list", listTitle: preview.labels.listTitle }
                : { type: "ratings", kind: entityType === "recording" ? "recording" : "release-group", ...preview.labels };
  const suggestion =
    source === "lamina" && inspiration ? inspiration.title : titleSource ? suggestTierTitle(t as unknown as TierTitleTranslator, titleSource) : "";
  const title = editedTitle ?? suggestion;
  const sourceInput: TierListSourceInput | null =
    source === "lamina" && inspiration
      ? { type: "lamina", id: inspiration.id, copyLabels: inspiration.customLabels && copyLabels }
      : source === "discography"
      ? picked && { type: "discography", artistId: picked.id }
      : source === "album"
        ? picked && { type: "album", releaseGroupId: picked.id }
        : source === "members"
          ? picked && { type: "members", artistId: picked.id }
          : source === "followed" || source === "instrument" || source === "empty"
            ? { type: source }
            : preview.selected.length > 0
              ? { type: "picked", targetIds: preview.selected.map((candidate) => candidate.target.id) }
              : null;
  const ready = Boolean(sourceInput && title.trim());

  const submit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (!sourceInput || !ready) return;
    setPending(true);
    setFailed(false);
    try {
      const created = await createTierList({ title: title.trim(), entityType, instrument: kind === "musician" ? instrument : null, source: sourceInput });
      router.push(`/me/cards/${created.id}`);
    } catch {
      setFailed(true);
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded border border-ink-border bg-ink-surface p-4">
      <header className="flex flex-col gap-1">
        <h2 className="font-display text-base text-paper">{t("create.heading")}</h2>
        <p className="font-body text-sm text-paper-muted">{t("create.description")}</p>
      </header>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("create.type")}</legend>
        <div className={SEGMENT_ROW}>
          {KINDS.map((option) => (
            <button key={option} type="button" aria-pressed={kind === option} onClick={() => chooseType(option)} className={segment(kind === option)}>
              {t(`create.types.${option}`)}
            </button>
          ))}
        </div>
      </fieldset>

      {kind === "musician" ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="font-data text-xs text-paper-muted">{t("create.instrument")}</legend>
          <div className={SEGMENT_GROUP}>
            {INSTRUMENTS.map((option) => (
              <button key={option} type="button" aria-pressed={instrument === option} onClick={() => chooseInstrument(option)} className={segment(instrument === option)}>
                {tInstrument(option)}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      {kind === "custom" ? (
        <p className="font-body text-sm text-paper-muted">{t("create.customHint")}</p>
      ) : (
        <fieldset className="flex flex-col gap-1">
          <legend className="font-data text-xs text-paper-muted">{t("create.source")}</legend>
          <div className={SEGMENT_GROUP}>
            {sourcesFor(kind).map((option) => (
              <button key={option} type="button" aria-pressed={source === option} onClick={() => chooseSource(option)} className={segment(source === option)}>
                {option === "lamina" && inspiration
                  ? t("sources.lamina", { username: inspiration.ownerUsername })
                  : option === "instrument"
                    ? t("sources.instrument", { instrument: instrumentName })
                    : t(`sources.${option}`)}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {source === "followed" || source === "instrument" || (source === "empty" && kind !== "custom") ? (
        <p className="font-body text-sm text-paper-muted">{t(`create.sourceHints.${source}`)}</p>
      ) : source === "empty" ? null : source === "lamina" && inspiration ? (
        <div className="flex flex-col gap-2">
          <p className="font-body text-sm text-paper">{t(`inspired.summary.${kind}`, { count: inspiration.itemCount })}</p>
          {inspiration.customLabels ? (
            <label className="flex items-start gap-2 font-data text-xs text-paper">
              <input type="checkbox" checked={copyLabels} onChange={(event) => setCopyLabels(event.target.checked)} className="form-check mt-0.5" />
              <span className="flex flex-col gap-0.5">
                {t("inspired.copyLabels")}
                <span className="text-paper-muted">{inspiration.labels.join(" · ")}</span>
              </span>
            </label>
          ) : null}
        </div>
      ) : searches ? (
        picked ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-display text-sm text-paper">{picked.name}</span>
            <button
              type="button"
              onClick={() => {
                setPicked(null);
                setEditedTitle(null);
              }}
              className="min-h-9 font-data text-xs text-paper-muted transition-colors hover:text-paper"
            >
              {t("create.change")}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
              {t(`create.search.${source}`)}
              <input type="search" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} className={field} />
            </label>
            {searchable && candidates.length > 0 ? (
              <ul className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
                {candidates.map((candidate) => (
                  <li key={candidate.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setPicked({ id: candidate.id, name: candidate.title });
                        setQuery("");
                      }}
                      className="flex min-h-11 w-full flex-col justify-center rounded px-2 py-1.5 text-left transition-colors hover:bg-ink"
                    >
                      <span className="truncate font-display text-sm text-paper">{candidate.title}</span>
                      {candidate.subtitle || candidate.year ? (
                        <span className="truncate font-data text-xs text-paper-muted">{[candidate.subtitle, candidate.year].filter(Boolean).join(" · ")}</span>
                      ) : null}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )
      ) : (
        <LaminaSourcePanel state={preview} rankStart={null} />
      )}

      {sourceInput ? (
        <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
          {t("fields.title")}
          <input value={title} maxLength={100} onChange={(event) => setEditedTitle(event.target.value)} className={field} />
        </label>
      ) : null}
      <p className="font-data text-xs text-paper-muted">{t("create.privateNote")}</p>
      {failed ? (
        <p role="alert" className="font-data text-xs text-danger">
          {t("create.failed")}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!ready || pending}
        className="self-start rounded bg-amber px-4 py-2 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-50"
      >
        {pending ? t("create.pending") : t("create.submit")}
      </button>
    </form>
  );
}
