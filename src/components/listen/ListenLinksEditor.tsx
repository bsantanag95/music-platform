"use client";

import { useCallback, useRef, useState, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api/client";
import { getListenLinks, setListenLink } from "@/lib/api/listen-links";
import type { ListenLinkItem, ListenLinksResponse } from "@/lib/api/schemas/listen-links";
import { LISTEN_INPUT_MAX, type ListenContainer } from "@/lib/listen-links";

// «Enlaces para escuchar» (openspec: add-tournament-listen-links): lo ve solo quien creó el cuadro, la liga o el torneo en vivo. Plegado, y
// los participantes se piden al abrirlo. Cada enlace se guarda por separado; si se rechaza, lo escrito queda en el campo.

const BUTTON = "inline-flex min-h-11 items-center rounded px-4 font-display text-sm transition-colors disabled:opacity-50";

interface ListenLinksEditorProps {
  container: ListenContainer;
  id: string;
  /** Además de refrescar la página: el cuadro guarda sus participantes en el cliente. */
  onSaved?: (item: ListenLinkItem) => void;
}

/** Los participantes con sus enlaces: se piden una vez, al abrir. */
function useListenLinks({ container, id, onSaved }: ListenLinksEditorProps) {
  const router = useRouter();
  const [data, setData] = useState<ListenLinksResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const requested = useRef(false);

  async function load() {
    if (requested.current) return;
    requested.current = true;
    setFailed(false);
    try {
      setData(await getListenLinks(container, id));
    } catch {
      requested.current = false;
      setFailed(true);
    }
  }

  function saved(item: ListenLinkItem) {
    setData((current) => current && { ...current, items: current.items.map((other) => (other.targetId === item.targetId ? item : other)) });
    onSaved?.(item);
    router.refresh();
  }

  return { data, failed, load, saved };
}

type ListenLinksState = ReturnType<typeof useListenLinks>;

export function ListenLinksEditor(props: ListenLinksEditorProps) {
  const t = useTranslations("duels.listen.editor");
  const links = useListenLinks(props);

  return (
    <details
      data-listen-editor
      className="rounded-xl border border-ink-border bg-ink-surface"
      onToggle={(event) => {
        if (event.currentTarget.open) void links.load();
      }}
    >
      <summary className="min-h-12 cursor-pointer px-4 py-3 font-display text-base font-semibold text-paper">
        {t("title")}
        <LinkCount data={links.data} className="ml-3" />
      </summary>
      <div className="flex flex-col gap-4 border-t border-ink-border px-4 py-4">
        <ListenLinksBody container={props.container} id={props.id} links={links} />
      </div>
    </details>
  );
}

/** Lo mismo en un diálogo, desde un botón: en la página de un torneo en vivo no se interpone entre el reloj y los cruces (redesign-live-page). */
export function ListenLinksButton(props: ListenLinksEditorProps) {
  const t = useTranslations("duels.listen.editor");
  const [open, setOpen] = useState(false);
  const links = useListenLinks(props);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <button
        type="button"
        data-listen-editor
        onClick={() => {
          setOpen(true);
          void links.load();
        }}
        className="inline-flex items-center rounded border border-ink-border px-3 py-1.5 font-display text-sm text-paper-muted transition-colors hover:border-amber hover:text-paper [@media(pointer:coarse)]:min-h-11"
      >
        {t("title")}
      </button>
      <Dialog open={open} title={t("title")} onClose={close} size="lg">
        <LinkCount data={links.data} />
        <ListenLinksBody container={props.container} id={props.id} links={links} />
        <button type="button" onClick={close} className={`${BUTTON} self-end border border-ink-border text-paper hover:border-amber`}>
          {t("close")}
        </button>
      </Dialog>
    </>
  );
}

function LinkCount({ data, className = "" }: { data: ListenLinksResponse | null; className?: string }) {
  const t = useTranslations("duels.listen.editor");
  if (!data) return null;
  return (
    <span className={`font-data text-xs font-normal text-paper-muted ${className}`}>
      {t("count", { count: data.items.filter((item) => item.link && !item.link.hidden).length, total: data.items.length })}
    </span>
  );
}

function ListenLinksBody({ container, id, links: { data, failed, load, saved } }: { container: ListenContainer; id: string; links: ListenLinksState }) {
  const t = useTranslations("duels.listen.editor");
  return (
    <>
      <p className="max-w-prose font-body text-sm text-paper-muted">{t("intro")}</p>
      {failed ? (
        <p role="alert" className="font-data text-sm text-danger">
          {t("loadError")}{" "}
          <button type="button" onClick={() => void load()} className="min-h-11 underline underline-offset-4">
            {t("retry")}
          </button>
        </p>
      ) : data ? (
        <>
          <p className="max-w-prose font-body text-sm text-paper-muted">{t(`accepts.${data.entityType}`)}</p>
          <ul className="flex flex-col divide-y divide-ink-border">
            {data.items.map((item) => (
              <ListenLinkRow key={item.targetId} container={container} id={id} item={item} onSaved={saved} />
            ))}
          </ul>
        </>
      ) : (
        <p role="status" className="font-data text-sm text-paper-muted">
          {t("loading")}
        </p>
      )}
    </>
  );
}

function ListenLinkRow({ container, id, item, onSaved }: { container: ListenContainer; id: string; item: ListenLinkItem; onSaved: (item: ListenLinkItem) => void }) {
  const t = useTranslations("duels.listen.editor");
  const tErrors = useTranslations("errors");
  const current = item.link && !item.link.hidden ? item.link.url : "";
  const [value, setValue] = useState(current);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<"saved" | "removed" | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const fieldId = `listen-${item.targetId}`;

  async function save(url: string | null) {
    setPending(true);
    setNotice(null);
    setErrorCode(null);
    try {
      const { item: next } = await setListenLink({ container, id, targetId: item.targetId, url });
      // La dirección guardada, sin los parámetros que traía la pegada.
      setValue(next.link && !next.link.hidden ? next.link.url : "");
      setNotice(url === null ? "removed" : "saved");
      onSaved(next);
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setPending(false);
    }
  }

  function submit(event: SyntheticEvent) {
    event.preventDefault();
    const url = value.trim();
    if (url && url !== current) void save(url);
  }

  return (
    <li className="py-3">
      <form onSubmit={submit} noValidate className="grid items-center gap-x-4 gap-y-2 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto]">
        <label htmlFor={fieldId} className="min-w-0">
          <span className="block truncate font-display text-sm font-semibold text-paper">{item.name}</span>
          {item.artistName ? <span className="block truncate font-data text-xs text-paper-muted">{item.artistName}</span> : null}
        </label>
        <input
          id={fieldId}
          type="url"
          autoComplete="off"
          maxLength={LISTEN_INPUT_MAX}
          placeholder={t("placeholder")}
          value={value}
          aria-invalid={errorCode !== null}
          aria-describedby={`${fieldId}-note`}
          onChange={(event) => {
            setValue(event.target.value);
            setNotice(null);
            setErrorCode(null);
          }}
          className="min-h-11 w-full min-w-0 rounded border border-ink-border bg-ink px-3 font-data text-base text-paper outline-none focus:border-amber md:text-sm"
        />
        <div className="flex gap-2">
          <button type="submit" disabled={pending || !value.trim() || value.trim() === current} aria-label={t("saveFor", { name: item.name })} className={`${BUTTON} bg-amber text-ink hover:bg-amber-hover`}>
            {t("save")}
          </button>
          {item.link ? (
            <button type="button" disabled={pending} onClick={() => void save(null)} aria-label={t("removeFor", { name: item.name })} className={`${BUTTON} border border-ink-border text-paper hover:border-amber`}>
              {t("remove")}
            </button>
          ) : null}
        </div>
        <p id={`${fieldId}-note`} className="font-data text-xs empty:hidden md:col-span-2 md:col-start-2">
          {errorCode ? (
            <span role="alert" className="text-danger">
              {tErrors(`${errorCode}.description`)}
            </span>
          ) : notice ? (
            <span role="status" className="text-paper-muted">
              {t(notice)}
            </span>
          ) : item.link?.hidden ? (
            <span className="text-danger">{t("hidden")}</span>
          ) : null}
        </p>
      </form>
    </li>
  );
}
