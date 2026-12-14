"use client";

import { useCallback, useState } from "react";

/** Acción reversible que una de las dos listas ofrece deshacer. */
export interface UndoOffer {
  id: string;
  message: string;
  /** Revierte la acción; si lanza, el aviso dice que no se pudo. */
  run: () => Promise<void>;
}

export interface UndoState extends UndoOffer {
  undoing: boolean;
  failed: boolean;
}

/**
 * Un solo aviso de deshacer para la página (openspec: redesign-collection-vitrina-phase2, D6): ofrecer otro reemplaza al
 * anterior, que queda confirmado igual que al vencer su plazo.
 */
export function useUndoOffer() {
  const [undo, setUndo] = useState<UndoState | null>(null);
  const offer = useCallback((next: UndoOffer) => setUndo({ ...next, undoing: false, failed: false }), []);
  const clear = useCallback(() => setUndo(null), []);
  const run = async () => {
    if (!undo || undo.undoing) return;
    const { id } = undo;
    setUndo({ ...undo, undoing: true });
    try {
      await undo.run();
      setUndo((current) => (current?.id === id ? null : current));
    } catch {
      setUndo((current) => (current?.id === id ? { ...current, undoing: false, failed: true } : current));
    }
  };
  return { undo, offer, clear, run };
}
