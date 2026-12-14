import type { ReactNode } from "react";
import { Dialog } from "@/components/ui/Dialog";

export interface ObjectSheetRow {
  term: string;
  value: ReactNode;
  /** Texto del dueño: va en cursiva. */
  note?: boolean;
}

interface ObjectSheetProps {
  title: string;
  byline: string;
  /** El objeto dibujado y su ancho (`collectionObjectWidth`). */
  object: ReactNode;
  objectWidth: string;
  /** Lo que se tiene se apoya en la repisa; lo que se busca, en una línea discontinua. */
  shelved: boolean;
  rows: ObjectSheetRow[];
  /** Avisos o preguntas, sobre las acciones. */
  children?: ReactNode;
  actions: ReactNode;
  onClose: () => void;
}

// Marco común de la ficha de una copia (`CollectionCopySheet`) y de lo que se busca (`WantedSheet`).
export function ObjectSheet({
  title,
  byline,
  object,
  objectWidth,
  shelved,
  rows,
  children,
  actions,
  onClose,
}: ObjectSheetProps) {
  return (
    <Dialog open title={title} onClose={onClose} size="sheet">
      {byline ? <p className="-mt-3 font-data text-xs text-paper-muted">{byline}</p> : null}
      <div className={`pt-2 ${shelved ? "border-b-8 border-copy-shelf" : "border-b border-dashed border-paper-muted/50"}`}>
        <div className={objectWidth}>{object}</div>
      </div>
      <dl className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 gap-y-2.5">
        {rows.map((row) => (
          <div key={row.term} className="contents">
            <dt className="pt-0.5 font-data text-xs text-paper-muted">{row.term}</dt>
            <dd
              className={`min-w-0 break-words text-sm text-paper ${row.note ? "font-body italic" : "font-display"}`}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
      {children}
      <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-ink-border pt-4">{actions}</div>
    </Dialog>
  );
}
