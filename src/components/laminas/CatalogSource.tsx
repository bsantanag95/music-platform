"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { GAME_INPUT } from "@/components/games/fields";
import { listAwardCategories, listAwardSources, listListSources, resolveGameEntrants } from "@/lib/api/games";
import type { AwardSourceCategory, AwardSourcesResponse, GameEntrant, ListSource } from "@/lib/api/schemas/games";

// Fuentes del catálogo del editor de cuadros (openspec: add-tournament-entrant-sources): cargan participantes de un premio o de una lista
// oficial en la selección del formulario, que sigue siendo editable. Quien lo muestra decide qué hace con lo cargado.

type EntityType = "artist" | "release-group" | "recording";
const WINNERS = "winners";

export interface LoadedSource {
  entityType: EntityType;
  entrants: GameEntrant[];
  /** Nombre propuesto para el cuadro. */
  title: string;
}

type Status = "idle" | "loading" | "failed";

function SelectField({ label, value, onChange, children, disabled }: { label: string; value: string; onChange: (value: string) => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <label className="flex min-w-0 flex-col gap-1 font-data text-xs text-paper-muted">
      {label}
      <select value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className={GAME_INPUT}>
        {children}
      </select>
    </label>
  );
}

/** Carga los participantes y avisa; un pedido nuevo cancela el anterior. */
function useLoadEntrants(onLoad: (loaded: LoadedSource) => void) {
  const [status, setStatus] = useState<Status>("idle");
  const [count, setCount] = useState<number | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  function load(request: Parameters<typeof resolveGameEntrants>[0], title: string) {
    controller.current?.abort();
    const next = new AbortController();
    controller.current = next;
    setStatus("loading");
    setCount(null);
    resolveGameEntrants(request, next.signal).then(
      (entrants) => {
        if (next.signal.aborted) return;
        setStatus("idle");
        setCount(entrants.length);
        onLoad({ entityType: request.entityType, entrants, title });
      },
      () => {
        if (!next.signal.aborted) setStatus("failed");
      },
    );
  }
  return { status, count, load };
}

function Feedback({ status, count }: { status: Status; count: number | null }) {
  const t = useTranslations("duels.gameForm.catalog");
  if (status === "loading") return <p aria-live="polite" className="font-data text-sm text-paper-muted">{t("loading")}</p>;
  if (status === "failed") return <p role="alert" className="font-data text-sm text-amber">{t("failed")}</p>;
  return count === null ? null : <p aria-live="polite" className="font-data text-sm text-paper-muted">{t("loaded", { count })}</p>;
}

export function AwardSource({ awardNames, onLoad }: { awardNames: Readonly<Record<string, string>>; onLoad: (loaded: LoadedSource) => void }) {
  const t = useTranslations("duels.gameForm.catalog");
  const locale = useLocale();
  const [awards, setAwards] = useState<AwardSourcesResponse["awards"] | "failed" | null>(null);
  const [slug, setSlug] = useState("");
  const [edition, setEdition] = useState("");
  const [categories, setCategories] = useState<{ key: string; list: AwardSourceCategory[] | "failed" } | null>(null);
  const [category, setCategory] = useState("");
  const { status, count, load } = useLoadEntrants(onLoad);

  useEffect(() => {
    const controller = new AbortController();
    listAwardSources(controller.signal).then(
      (found) => !controller.signal.aborted && setAwards(found),
      () => !controller.signal.aborted && setAwards("failed"),
    );
    return () => controller.abort();
  }, []);

  const scopeKey = slug && edition ? `${slug}:${edition}` : null;
  useEffect(() => {
    if (!scopeKey) return;
    const controller = new AbortController();
    const scope = edition === WINNERS ? { awardSlug: slug } : { ceremonyId: edition };
    listAwardCategories(scope, controller.signal).then(
      (list) => !controller.signal.aborted && setCategories({ key: scopeKey, list }),
      () => !controller.signal.aborted && setCategories({ key: scopeKey, list: "failed" }),
    );
    return () => controller.abort();
    // `slug` y `edition` ya están en `scopeKey`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey]);

  const awardName = (value: string) => awardNames[value] ?? value;
  const chosen = Array.isArray(awards) ? awards.find((entry) => entry.slug === slug) : undefined;
  const ready = categories?.key === scopeKey ? categories.list : null;
  const list = Array.isArray(ready) ? ready : [];

  function chooseCategory(value: string) {
    setCategory(value);
    const picked = list.find((entry) => entry.editionIds.join(",") === value);
    if (!picked || !chosen) return;
    const winners = edition === WINNERS;
    const year = chosen.ceremonies.find((ceremony) => ceremony.id === edition)?.year;
    const name = locale === "es" ? picked.name.es : picked.name.en;
    load(
      { entityType: picked.entityType, awardEditionIds: picked.editionIds, ...(winners ? { winnersOnly: true } : {}) },
      winners ? t("suggestedTitle.winners", { category: name, award: awardName(slug) }) : t("suggestedTitle.nominees", { category: name, award: awardName(slug), year: year ?? "" }),
    );
  }

  if (awards === "failed") return <p role="alert" className="font-data text-sm text-amber">{t("failed")}</p>;
  if (awards === null) return <p aria-live="polite" className="font-data text-sm text-paper-muted">{t("loading")}</p>;
  if (awards.length === 0) return <p className="font-data text-sm text-paper-muted">{t("noAwards")}</p>;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField
          label={t("award")}
          value={slug}
          onChange={(value) => {
            setSlug(value);
            setEdition("");
            setCategory("");
          }}
        >
          <option value="">{t("choose")}</option>
          {awards.map((entry) => (
            <option key={entry.slug} value={entry.slug}>
              {awardName(entry.slug)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t("edition")}
          value={edition}
          disabled={!chosen}
          onChange={(value) => {
            setEdition(value);
            setCategory("");
          }}
        >
          <option value="">{t("choose")}</option>
          <option value={WINNERS}>{t("winners")}</option>
          {chosen?.ceremonies.map((ceremony) => (
            <option key={ceremony.id} value={ceremony.id}>
              {ceremony.year}
            </option>
          ))}
        </SelectField>
        <SelectField label={t("category")} value={category} disabled={!scopeKey || ready === null} onChange={chooseCategory}>
          <option value="">{t("choose")}</option>
          {list.map((entry) => (
            <option key={entry.editionIds.join(",")} value={entry.editionIds.join(",")}>
              {locale === "es" ? entry.name.es : entry.name.en} ({entry.entrants})
            </option>
          ))}
        </SelectField>
      </div>
      {ready === "failed" ? <p role="alert" className="font-data text-sm text-amber">{t("failed")}</p> : null}
      {Array.isArray(ready) && ready.length === 0 ? <p className="font-data text-sm text-paper-muted">{t("noCategories")}</p> : null}
      <Feedback status={status} count={count} />
    </div>
  );
}

export function ListSource({ entityType, onLoad }: { entityType: EntityType; onLoad: (loaded: LoadedSource) => void }) {
  const t = useTranslations("duels.gameForm.catalog");
  const [lists, setLists] = useState<{ type: EntityType; found: ListSource[] | "failed" } | null>(null);
  const [selected, setSelected] = useState("");
  const { status, count, load } = useLoadEntrants(onLoad);

  useEffect(() => {
    const controller = new AbortController();
    listListSources(entityType, controller.signal).then(
      (found) => !controller.signal.aborted && setLists({ type: entityType, found }),
      () => !controller.signal.aborted && setLists({ type: entityType, found: "failed" }),
    );
    return () => controller.abort();
  }, [entityType]);

  const ready = lists?.type === entityType ? lists.found : null;
  if (ready === "failed") return <p role="alert" className="font-data text-sm text-amber">{t("failed")}</p>;
  if (ready === null) return <p aria-live="polite" className="font-data text-sm text-paper-muted">{t("loading")}</p>;
  if (ready.length === 0) return <p className="font-data text-sm text-paper-muted">{t("noLists")}</p>;

  return (
    <div className="flex flex-col gap-3">
      <SelectField
        label={t("list")}
        value={selected}
        onChange={(value) => {
          setSelected(value);
          const picked = ready.find((entry) => entry.id === value);
          if (picked) load({ entityType, listId: picked.id }, picked.title);
        }}
      >
        <option value="">{t("choose")}</option>
        {ready.map((entry) => (
          <option key={entry.id} value={entry.id}>
            {entry.title} ({entry.count})
          </option>
        ))}
      </SelectField>
      <Feedback status={status} count={count} />
    </div>
  );
}
