"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import type { ListEntityType, UserListItem } from "@/lib/api/schemas/lists";
import { ListModeSwitcher } from "./ListModeSwitcher";
import { ItemsDetailed } from "./ItemsDetailed";
import { ItemsIndex } from "./ItemsIndex";
import { ItemsGraphic } from "./ItemsGraphic";
import { moveByOffset, moveToEdge, moveToPosition } from "./list-item-order";
import { MoveToPositionDialog } from "./MoveToPositionDialog";
import { useListViewMode } from "./use-list-view-mode";
import type { ListItemsRowActions } from "./list-items-view";
import type { ListQuickActions } from "./ListItemQuickActions";

// Marcador mientras se lee el modo guardado: filas neutras, sin texto, para no pintar Detallada y saltar después.
function ItemsPlaceholder({ count }: { count: number }) {
  return (
    <div aria-hidden data-testid="list-items-placeholder" className="flex flex-col gap-2">
      {Array.from({ length: Math.min(Math.max(count, 1), 4) }, (_, index) => (
        <div key={index} className="h-16 rounded-lg bg-ink-surface motion-safe:animate-pulse" />
      ))}
    </div>
  );
}

export interface ListItemsManage {
  busy: boolean;
  /** Persiste el orden completo resultante (una sola operación). */
  onReorder: (orderedIds: string[]) => void;
  onRemove: (itemId: string) => void;
}

// Cuerpo de ítems del detalle de lista, compartido entre el detalle propio y la
// vista de lectura ajena. Elige el modo de visualización (preferencia global del
// visitante) y delega el render en uno de los tres renderers. En modo lectura
// `manage` es `undefined` y no se muestra ningún control de gestión; en una lista de álbumes
// ajena, cada disco lleva su menú de acciones (openspec: extend-album-quick-actions).
export function ListItemsView({
  items,
  entityType,
  manage,
  viewerAuthenticated,
  heading,
}: {
  items: UserListItem[];
  entityType: ListEntityType;
  manage?: ListItemsManage;
  /** Vista de lectura de una lista ajena: hay sesión. Sin la prop, no hay menú por disco. */
  viewerAuthenticated?: boolean;
  /** Encabezado de la sección; por defecto "Elementos" (las colecciones dicen "Álbumes"). */
  heading?: string;
}) {
  const t = useTranslations("lists");
  const [mode, setMode, ready] = useListViewMode();

  // Ítem del diálogo "Mover a la posición…" (D6).
  const [positionFor, setPositionFor] = useState<string | null>(null);

  const actions: ListItemsRowActions | null = useMemo(() => {
    if (!manage) return null;
    const order = () => items.map((item) => item.id);
    return {
      busy: manage.busy,
      move: (id, delta) => manage.onReorder(moveByOffset(order(), id, delta)),
      moveToEdge: (id, edge) => manage.onReorder(moveToEdge(order(), id, edge)),
      askPosition: (id) => setPositionFor(id),
      remove: (id) => manage.onRemove(id),
    };
  }, [manage, items]);
  const positionIndex = positionFor ? items.findIndex((item) => item.id === positionFor) : -1;

  const [openId, setOpenId] = useState<string | null>(null);
  const quickActions: ListQuickActions | null =
    !manage && entityType === "release-group" && viewerAuthenticated !== undefined
      ? { authenticated: viewerAuthenticated, openId, setOpenId }
      : null;

  const Renderer = mode === "index" ? ItemsIndex : mode === "graphic" ? ItemsGraphic : ItemsDetailed;

  return (
    <section data-menu-bounds className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg text-paper">
          {heading ?? t("items")}{" "}
          <span className="font-data text-sm text-paper-muted">({items.length})</span>
        </h2>
        <div className={ready ? undefined : "invisible"}>
          <ListModeSwitcher mode={mode} onChange={setMode} />
        </div>
      </div>

      {ready ? (
        <Renderer items={items} entityType={entityType} actions={actions} quickActions={quickActions} />
      ) : (
        <ItemsPlaceholder count={items.length} />
      )}

      {manage && positionIndex >= 0 ? (
        <MoveToPositionDialog
          title={items[positionIndex]!.target.title}
          current={positionIndex + 1}
          total={items.length}
          onCancel={() => setPositionFor(null)}
          onMove={(position) => {
            setPositionFor(null);
            manage.onReorder(moveToPosition(items.map((item) => item.id), items[positionIndex]!.id, position));
          }}
        />
      ) : null}
    </section>
  );
}
