"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useTargetSearch } from "@/components/quick-actions/use-target-search";
import type { BracketDetail } from "@/lib/api/schemas/laminas";
import { BRACKET_MAX_SIZE, fittingBracketSize } from "@/lib/brackets/seed";
import { FIELD as field } from "./form-parts";
import { useBracketCount } from "./use-bracket-count";

// Editar los participantes de un cuadro antes de jugarlo (openspec: add-bracket-byes, spec bracket-laminas, design D4): quitar, reemplazar
// y agregar con el buscador de las Láminas. El reemplazo toma la siembra del que sale; lo agregado va al final. El tamaño y los pases
// directos se recalculan con lo que quede. En grupos solo se reemplaza: quitar o agregar cambiaría los grupos. En «El que gana sigue» van por
// nombre y sin número, salvo el orden a mano: el de entrada se decide de nuevo al guardar y no se adelanta.

const PICKER = { artist: "artist", "release-group": "album", recording: "song" } as const;

interface Entry {
  id: string;
  title: string;
  subtitle: string | null;
}

export function BracketParticipantsEditor({
  bracket,
  busy,
  onSave,
  onCancel,
}: {
  bracket: BracketDetail;
  busy: boolean;
  onSave: (targetIds: string[]) => Promise<boolean>;
  onCancel: () => void;
}) {
  const t = useTranslations("laminas.bracket.participants");
  const tCreate = useTranslations("laminas.bracket.create");
  const tLaminas = useTranslations("laminas");
  const tChain = useTranslations("laminas.winnerStays");
  const groups = bracket.layout === "groups";
  const chain = bracket.layout === "winner_stays";
  const numbered = !chain || bracket.entryOrder === "manual";
  const [initial] = useState<Entry[]>(() => {
    const own = bracket.items.map((item) => ({ id: item.target.id, title: item.target.title, subtitle: item.target.artistName ?? (item.bands.join(" · ") || null) }));
    return numbered ? own : own.sort((a, b) => a.title.localeCompare(b.title));
  });
  const [entries, setEntries] = useState(initial);
  // Índice del participante que se reemplaza; `null` agrega al final.
  const [replacing, setReplacing] = useState<number | null>(null);
  const [query, setQuery] = useState("");
  const full = entries.length >= BRACKET_MAX_SIZE;
  const searching = replacing !== null || (!groups && !full);
  const { candidates: found, searchable } = useTargetSearch(PICKER[bracket.entityType], searching ? query : "");
  const musicians = bracket.instrument !== null;
  const candidates = found.filter(
    (candidate) => !entries.some((entry) => entry.id === candidate.id) && (!musicians || (candidate.artistType !== "group" && candidate.artistType !== "various")),
  );
  const count = useBracketCount(entries.length, bracket.layout);
  const changed = entries.length !== initial.length || entries.some((entry, index) => entry.id !== initial[index]!.id);
  const valid = groups ? entries.length === bracket.items.length : fittingBracketSize(entries.length, bracket.layout) !== null;

  function choose(candidate: { id: string; title: string; subtitle?: string | null }) {
    const entry = { id: candidate.id, title: candidate.title, subtitle: candidate.subtitle ?? null };
    setEntries((current) => (replacing === null ? [...current, entry] : current.map((other, index) => (index === replacing ? entry : other))));
    setReplacing(null);
    setQuery("");
  }

  return (
    <div className="flex flex-col gap-4 rounded border border-ink-border bg-ink-surface p-4">
      <p className="font-body text-sm text-paper-muted">{bracket.entryOrder ? tChain(`editHintOrder.${bracket.entryOrder}`) : groups ? t("hintGroups") : t("hint")}</p>
      <p role="status" className={`font-data text-xs ${count.missing > 0 ? "text-danger" : "text-paper-muted"}`}>
        {count.text}
      </p>
      <ol className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((entry, index) => (
          <li key={entry.id} className={`flex min-h-11 items-center gap-2 rounded border px-2 ${replacing === index ? "border-amber" : "border-ink-border"}`}>
            {numbered ? <span className="w-6 shrink-0 font-data text-[11px] text-paper-muted">{index + 1}</span> : null}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate font-display text-sm text-paper">{entry.title}</span>
              {entry.subtitle ? <span className="truncate font-data text-[11px] text-paper-muted">{entry.subtitle}</span> : null}
            </span>
            <button
              type="button"
              aria-pressed={replacing === index}
              aria-label={t("replaceLabel", { name: entry.title })}
              onClick={() => {
                setReplacing(replacing === index ? null : index);
                setQuery("");
              }}
              className="min-h-9 shrink-0 rounded px-2 font-data text-xs text-paper-muted transition-colors hover:text-paper [@media(pointer:coarse)]:min-h-11"
            >
              {t("replace")}
            </button>
            {groups ? null : (
              <button
                type="button"
                aria-label={t("remove", { name: entry.title })}
                onClick={() => {
                  setEntries(entries.filter((_, other) => other !== index));
                  setReplacing(null);
                }}
                className="flex size-9 shrink-0 items-center justify-center rounded text-paper-muted transition-colors hover:text-danger [@media(pointer:coarse)]:size-11"
              >
                <span aria-hidden="true">×</span>
              </button>
            )}
          </li>
        ))}
      </ol>

      {searching ? (
        <div className="flex flex-col gap-2">
          <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
            {replacing !== null ? t("replacing", { name: entries[replacing]!.title }) : t("add")}
            <input
              type="search"
              autoComplete="off"
              placeholder={tCreate(`search.manual.${musicians ? "musician" : bracket.entityType}`)}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className={field}
            />
          </label>
          {searchable && candidates.length > 0 ? (
            <ul className="flex max-h-64 flex-col gap-0.5 overflow-y-auto">
              {candidates.map((candidate) => (
                <li key={candidate.id}>
                  <button
                    type="button"
                    onClick={() => choose(candidate)}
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
      ) : full ? (
        <p className="font-data text-xs text-paper-muted">{tCreate("full", { max: BRACKET_MAX_SIZE })}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          disabled={busy || !changed || !valid}
          onClick={() => void onSave(entries.map((entry) => entry.id))}
          className="inline-flex min-h-11 items-center rounded bg-amber px-4 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-50"
        >
          {t("save")}
        </button>
        <button type="button" disabled={busy} onClick={onCancel} className="inline-flex min-h-11 items-center font-data text-xs text-paper-muted underline-offset-4 hover:underline">
          {tLaminas("cancel")}
        </button>
      </div>
    </div>
  );
}

