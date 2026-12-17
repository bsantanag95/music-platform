"use client";

import { useState, type SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import { useTargetSearch } from "@/components/quick-actions/use-target-search";
import { useRouter } from "@/i18n/navigation";
import { createBracket, type BracketSourceInput } from "@/lib/api/laminas";
import { layoutSizes, type BracketLayout, type BracketSize } from "@/lib/brackets/seed";
import { INSTRUMENTS, participantKind, type Instrument } from "@/lib/musicians";
import { FIELD as field, SEGMENT_GROUP, SEGMENT_ROW, segmentOption as segment } from "./form-parts";
import { LaminaSourcePanel } from "./LaminaSourcePanel";
import { MusicianSuggestions } from "./MusicianSuggestions";
import { useLaminaSource } from "./use-lamina-source";

// Alta de un cuadro (spec bracket-laminas, openspec: add-tournaments-phase1 tramo B): de artistas, discos o canciones, desde la
// discografía de un artista (sus discos o sus canciones), tus valoraciones, favoritos o una lista (discos y canciones), o eligiendo a mano. Con menos
// participantes que el tamaño, el servidor arma el mayor cuadro que cabe; la siembra sale de tus notas. Nace privado.
// Formato (add-tournaments-phase4): eliminación directa o grupos de 4 + eliminación (desde 8).
// Músicos (add-musician-tournaments): un cuadro de artistas con un instrumento, obligatorio. Se eligen entre las sugerencias o con el
// buscador, que no ofrece grupos, y la siembra es el orden en que se eligieron.

type EntityType = "artist" | "release-group" | "recording";
/** Lo que se elige en el formulario: los músicos son artistas con instrumento. */
type Kind = EntityType | "musician";
const KINDS = ["artist", "musician", "release-group", "recording"] as const satisfies readonly Kind[];
type BracketSourceChoice = "discography" | "ratings" | "favorites" | "list" | "manual";

const SOURCES: Record<Kind, readonly BracketSourceChoice[]> = {
  artist: ["manual"],
  musician: ["manual"],
  "release-group": ["discography", "ratings", "favorites", "list", "manual"],
  recording: ["discography", "ratings", "favorites", "list", "manual"],
};

const PICKER: Record<EntityType, "artist" | "album" | "song"> = { artist: "artist", "release-group": "album", recording: "song" };
/** Lo más que devuelve el pedido de candidatos de una fuente. */
const SOURCE_LIMIT = 50;

export function BracketCreateForm() {
  const t = useTranslations("laminas.bracket.create");
  const tFields = useTranslations("laminas.fields");
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("release-group");
  const [instrument, setInstrument] = useState<Instrument | null>(null);
  const musicians = kind === "musician";
  const entityType: EntityType = musicians ? "artist" : kind;
  const [layout, setLayout] = useState<BracketLayout>("knockout");
  const [size, setSize] = useState<BracketSize>(16);
  const sizes = layoutSizes(layout);
  const minSize = sizes[0]!;
  const [source, setSourceChoice] = useState<BracketSourceChoice>("discography");
  const [query, setQuery] = useState("");
  const [artist, setArtist] = useState<{ id: string; name: string } | null>(null);
  const [manual, setManual] = useState<Array<{ id: string; title: string }>>([]);
  const [editedTitle, setEditedTitle] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const fromSource = source === "ratings" || source === "favorites" || source === "list";
  const preview = useLaminaSource({
    entityType: entityType === "artist" ? "release-group" : entityType,
    slots: size,
    limit: Math.min(size, SOURCE_LIMIT),
  });
  const searchType = source === "discography" ? "artist" : PICKER[entityType];
  const searching = (source === "discography" && !artist) || (source === "manual" && manual.length < size);
  const { candidates: found, searchable } = useTargetSearch(searchType, searching ? query : "");
  const candidates = musicians ? found.filter((candidate) => candidate.artistType !== "group" && candidate.artistType !== "various") : found;

  function chooseSource(next: BracketSourceChoice) {
    setSourceChoice(next);
    setArtist(null);
    setManual([]);
    setQuery("");
    setEditedTitle(null);
    preview.setSource(next === "ratings" || next === "favorites" || next === "list" ? next : "manual");
  }

  function chooseType(next: Kind) {
    if (next === kind) return;
    setKind(next);
    setInstrument(null);
    setSourceChoice(SOURCES[next][0]!);
    setArtist(null);
    setManual([]);
    setQuery("");
    setEditedTitle(null);
    preview.setSource(SOURCES[next][0] === "manual" || SOURCES[next][0] === "discography" ? "manual" : SOURCES[next][0]!);
  }

  const targetIds = fromSource ? preview.selected.map((candidate) => candidate.target.id) : manual.map((item) => item.id);
  const sourceInput: BracketSourceInput | null =
    source === "discography"
      ? artist && { type: "discography", artistId: artist.id }
      : targetIds.length >= minSize
        ? { type: "picked", targetIds }
        : null;
  const suggestion =
    source === "discography"
      ? artist
        ? t("suggestedTitle.discography", { artist: artist.name })
        : ""
      : t("suggestedTitle.generic", { kind: t(`kinds.${participantKind(entityType, instrument)}`) });
  const title = editedTitle ?? suggestion;
  const ready = Boolean(sourceInput && title.trim() && (!musicians || instrument));
  const tooFew = source !== "discography" && targetIds.length > 0 && targetIds.length < minSize;

  function chooseLayout(next: BracketLayout) {
    setLayout(next);
    if (!layoutSizes(next).includes(size)) setSize(layoutSizes(next)[0]!);
  }

  const submit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (!sourceInput || !ready) return;
    setPending(true);
    setFailed(false);
    try {
      const created = await createBracket({ title: title.trim(), entityType, ...(musicians && instrument ? { instrument } : {}), size, layout, source: sourceInput });
      router.push(`/me/cards/${created.id}`);
    } catch {
      setFailed(true);
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded border border-ink-border bg-ink-surface p-4">
      <header className="flex flex-col gap-1">
        <h2 className="font-display text-base text-paper">{t("heading")}</h2>
        <p className="font-body text-sm text-paper-muted">{t("description")}</p>
      </header>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("type")}</legend>
        <div className={SEGMENT_GROUP}>
          {KINDS.map((option) => (
            <button key={option} type="button" aria-pressed={kind === option} onClick={() => chooseType(option)} className={segment(kind === option)}>
              {t(`types.${option}`)}
            </button>
          ))}
        </div>
      </fieldset>

      {musicians ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="font-data text-xs text-paper-muted">{t("musicians.instrument")}</legend>
          <div className={SEGMENT_GROUP}>
            {INSTRUMENTS.map((option) => (
              <button key={option} type="button" aria-pressed={instrument === option} onClick={() => setInstrument(option)} className={segment(instrument === option)}>
                {t(`musicians.instruments.${option}`)}
              </button>
            ))}
          </div>
          <p className="font-data text-xs text-paper-muted">{t("musicians.instrumentHint")}</p>
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("layout")}</legend>
        <div className={SEGMENT_ROW}>
          {(["knockout", "groups"] as const).map((option) => (
            <button key={option} type="button" aria-pressed={layout === option} onClick={() => chooseLayout(option)} className={segment(layout === option)}>
              {t(`layouts.${option}`)}
            </button>
          ))}
        </div>
        <p className="font-data text-xs text-paper-muted">{t(`layoutHint.${layout}`)}</p>
      </fieldset>

      <fieldset className="flex flex-col gap-1">
        <legend className="font-data text-xs text-paper-muted">{t("size")}</legend>
        <div className={SEGMENT_ROW}>
          {sizes.map((option) => (
            <button key={option} type="button" aria-pressed={size === option} onClick={() => setSize(option)} className={segment(size === option)}>
              {t("sizeOption", { size: option })}
            </button>
          ))}
        </div>
      </fieldset>

      {SOURCES[kind].length > 1 ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="font-data text-xs text-paper-muted">{t("source")}</legend>
          <div className={SEGMENT_GROUP}>
            {SOURCES[kind].map((option) => (
              <button key={option} type="button" aria-pressed={source === option} onClick={() => chooseSource(option)} className={segment(source === option)}>
                {t(`sources.${option}`)}
              </button>
            ))}
          </div>
        </fieldset>
      ) : null}

      {source === "discography" && artist ? (
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-display text-sm text-paper">{artist.name}</span>
          <button
            type="button"
            onClick={() => {
              setArtist(null);
              setEditedTitle(null);
            }}
            className="min-h-9 font-data text-xs text-paper-muted transition-colors hover:text-paper"
          >
            {t("change")}
          </button>
        </div>
      ) : null}

      {source === "manual" && manual.length > 0 ? (
        <div className="flex flex-col gap-1">
          <p className="font-data text-xs text-paper-muted">{t("picked", { count: manual.length, size })}</p>
          <ul className="flex flex-wrap gap-1.5">
            {manual.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setManual(manual.filter((other) => other.id !== item.id))}
                  aria-label={t("remove", { name: item.title })}
                  className="flex min-h-9 items-center gap-1 rounded-full border border-ink-border px-3 font-data text-xs text-paper hover:border-danger"
                >
                  {item.title}
                  <span aria-hidden>×</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {instrument ? (
        <MusicianSuggestions
          key={instrument}
          instrument={instrument}
          picked={new Set(manual.map((item) => item.id))}
          full={manual.length >= size}
          onPick={(musician) => setManual([...manual, musician])}
        />
      ) : null}

      {searching && (!musicians || instrument) ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
            {source === "discography" ? t("search.discography") : t(`search.manual.${kind}`)}
            <input type="search" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} className={field} />
          </label>
          {searchable && candidates.length > 0 ? (
            <ul className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
              {candidates
                .filter((candidate) => !manual.some((item) => item.id === candidate.id))
                .map((candidate) => (
                  <li key={candidate.id}>
                    <button
                      type="button"
                      onClick={() => {
                        if (source === "discography") setArtist({ id: candidate.id, name: candidate.title });
                        else setManual([...manual, { id: candidate.id, title: candidate.title }]);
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
      ) : null}

      {fromSource ? <LaminaSourcePanel state={preview} rankStart={null} /> : null}

      <p className="font-data text-xs text-paper-muted">{t(musicians ? "musicians.fitNote" : "fitNote", { min: minSize })}</p>
      {tooFew ? <p className="font-data text-xs text-danger">{t("tooFew", { min: minSize })}</p> : null}

      {sourceInput ? (
        <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
          {tFields("title")}
          <input value={title} maxLength={100} onChange={(event) => setEditedTitle(event.target.value)} className={field} />
        </label>
      ) : null}
      <p className="font-data text-xs text-paper-muted">{t("privateNote")}</p>
      {failed ? (
        <p role="alert" className="font-data text-xs text-danger">
          {t("failed")}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={!ready || pending}
        className="self-start rounded bg-amber px-4 py-2 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-50"
      >
        {pending ? t("pending") : t("submit")}
      </button>
    </form>
  );
}
