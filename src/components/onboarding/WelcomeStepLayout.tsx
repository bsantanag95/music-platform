import type { ReactNode } from "react";
import { ReleaseGroupCover } from "@/components/catalog/ReleaseGroupCover";

// Piezas de la estructura de cada paso de la bienvenida (redesign-welcome-phase2, dirección «A · Guía afinada»):
// la tarea a la izquierda y lo construido a la derecha; en pantallas angostas, lo construido primero.

interface WelcomeStepLayoutProps {
  heading: string;
  intro: string;
  /** Buscador, sugerencias y resultados. */
  task: ReactNode;
  /** Lo que la persona lleva hecho en este paso. */
  panel: ReactNode;
}

export function WelcomeStepLayout({ heading, intro, task, panel }: WelcomeStepLayoutProps) {
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-start lg:gap-6">
      <section className="order-2 flex min-w-0 flex-col gap-4 rounded-lg border border-ink-border bg-ink-surface p-5 sm:p-6 lg:order-1">
        <div className="flex flex-col gap-1">
          {/* Destino del foco al cambiar de paso (WelcomeFlow). */}
          <h2 className="font-display text-xl text-paper focus:outline-none">{heading}</h2>
          <p className="font-body text-sm text-paper-muted">{intro}</p>
        </div>
        {task}
      </section>
      <aside className="order-1 flex min-w-0 flex-col gap-3 rounded-lg border border-ink-border bg-ink-surface p-5 sm:p-6 lg:order-2">
        {panel}
      </aside>
    </div>
  );
}

/** Título del panel con su conteo a la derecha. */
export function PanelHeading({ title, count }: { title: string; count?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h3 className="font-display text-base text-paper">{title}</h3>
      {count && (
        <p aria-live="polite" className="font-data text-xs text-paper-muted">
          {count}
        </p>
      )}
    </div>
  );
}

export interface CoverRef {
  releaseGroupId: string;
  coverThumbUrl?: string | null;
  coverResolved?: boolean;
}

interface ResultRowProps {
  cover?: CoverRef;
  title: string;
  detail?: string;
  /** Verbo visible: «Añadir», «Seguir», «Registrar», «Guardar». */
  action: string;
  /** Nombre accesible del botón, con el elemento («Añadir In Rainbows · Radiohead · 2007»). */
  actionLabel: string;
  busy: boolean;
  busyText: string;
  onAction: () => void;
  /** En lugar del botón, una nota (p. ej. «Ya es favorito»): el resultado no se puede elegir. */
  note?: string;
  /** Id de la opción en el combobox del buscador (redesign-welcome-phase3). */
  optionId?: string;
  /** Es el resultado activo del combobox (↑/↓). */
  active?: boolean;
  /** Contexto extra bajo el detalle (p. ej. «de A Night at the Opera · 1975» en una canción). */
  context?: string;
}

/**
 * Fila de resultado con la acción como botón con verbo: tocar el texto no escribe en la cuenta
 * (redesign-welcome-phase2, «Acciones explícitas en los resultados»).
 */
export function ResultRow({
  cover,
  title,
  detail,
  action,
  actionLabel,
  busy,
  busyText,
  onAction,
  note,
  optionId,
  active = false,
  context,
}: ResultRowProps) {
  return (
    <li
      id={optionId}
      role={optionId ? "option" : undefined}
      aria-selected={optionId ? active : undefined}
      aria-label={optionId ? (note ? `${title} · ${note}` : actionLabel) : undefined}
      className={`flex min-h-14 items-center gap-3 rounded border bg-ink px-2 py-1.5 ${active ? "border-amber" : "border-ink-border"} ${note ? "opacity-70" : ""}`}
    >
      {cover && (
        <span aria-hidden="true" className="contents">
          <ReleaseGroupCover
            releaseGroupId={cover.releaseGroupId}
            coverThumbUrl={cover.coverThumbUrl}
            coverResolved={cover.coverResolved}
            className="size-10 shrink-0"
          />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate font-body text-sm text-paper">{title}</span>
        {detail && <span className="block truncate font-data text-xs text-paper-muted">{detail}</span>}
        {context && <span className="block truncate font-data text-xs text-paper-muted">{context}</span>}
      </span>
      {note ? (
        <span className="shrink-0 font-data text-xs text-paper-muted">{note}</span>
      ) : (
        <button
          type="button"
          disabled={busy}
          aria-label={actionLabel}
          onClick={onAction}
          className="min-h-11 shrink-0 rounded-md border border-ink-border px-3 font-display text-sm text-paper transition-colors hover:border-amber hover:text-amber disabled:opacity-50"
        >
          {busy ? busyText : action}
        </button>
      )}
    </li>
  );
}

/** Lista de resultados con desplazamiento propio. */
export function ResultList({ children, id, label }: { children: ReactNode; id?: string; label?: string }) {
  return (
    <ul id={id} role={id ? "listbox" : undefined} aria-label={label} className="themed-scrollbar flex max-h-96 flex-col gap-1.5 overflow-y-auto">
      {children}
    </ul>
  );
}

/** Encabezado de un bloque de sugerencias del paso («De tu estantería», «¿Uno de tu estantería?»). */
export function OffersHeading({ children }: { children: ReactNode }) {
  return <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{children}</p>;
}

export interface BuiltItem {
  key: string;
  title: string;
  subtitle: string | null;
  cover?: CoverRef;
  actionText: string;
  actionLabel: string;
  busy: boolean;
  onAction: () => void;
}

/** Lo hecho en los pasos 2–4 (seguidos, registrados, guardados), con su acción para deshacer y un vacío explícito. */
export function BuiltList({ items, empty }: { items: BuiltItem[]; empty: string }) {
  if (items.length === 0) {
    return <p className="rounded border border-dashed border-ink-border px-4 py-5 text-center font-data text-xs text-paper-muted">{empty}</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {items.map((item) => (
        <li key={item.key} className="flex items-center gap-3 rounded border border-ink-border bg-ink p-2 pl-3">
          {item.cover ? (
            <span aria-hidden="true" className="contents">
              <ReleaseGroupCover
                releaseGroupId={item.cover.releaseGroupId}
                coverThumbUrl={item.cover.coverThumbUrl}
                coverResolved={item.cover.coverResolved}
                className="size-9 shrink-0"
              />
            </span>
          ) : (
            <span aria-hidden="true" className="font-data text-sm text-petrol-hover">
              ✓
            </span>
          )}
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-sm text-paper">{item.title}</span>
            {item.subtitle && <span className="block truncate font-data text-xs text-paper-muted">{item.subtitle}</span>}
          </span>
          <button
            type="button"
            disabled={item.busy}
            aria-label={item.actionLabel}
            onClick={item.onAction}
            className="min-h-11 shrink-0 rounded px-2 font-data text-xs text-paper-muted underline hover:text-paper disabled:opacity-50"
          >
            {item.actionText}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Texto de detalle de un resultado: artista, año y —si no es de estudio— el tipo. */
export function joinDetail(parts: Array<string | number | null | undefined | false>): string {
  return parts.filter(Boolean).join(" · ");
}
