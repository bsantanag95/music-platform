"use client";

import { useEffect, useId, useState, type KeyboardEvent } from "react";

interface ResultsComboboxOptions {
  /** Cuántos resultados hay a la vista (incluidas las sugerencias del paso con el campo vacío). */
  count: number;
  /** Cambia con el texto o el tipo de búsqueda: reinicia el resultado activo. */
  resetKey: string;
  /** Enter sobre el resultado activo. */
  onSelect: (index: number) => void;
  /** Escape con texto en el campo. */
  onClear: () => void;
  /** El campo tiene texto (sin texto, Escape no hace nada y se propaga). */
  hasText: boolean;
}

/**
 * Buscadores de la bienvenida como combobox (openspec: redesign-welcome-phase3): ↑/↓ recorren los resultados,
 * Enter ejecuta la acción del activo y Escape vacía el campo. Sin un resultado activo, Enter no hace nada: la acción
 * escribe en la cuenta y solo ocurre sobre un resultado resaltado y anunciado (`aria-activedescendant`). Mismo
 * comportamiento que el buscador del Header, sin compartir su código (allá navega).
 */
export function useResultsCombobox({ count, resetKey, onSelect, onClear, hasText }: ResultsComboboxOptions) {
  const baseId = useId();
  const listId = `${baseId}-results`;
  const [active, setActive] = useState(-1);
  const current = active < count ? active : -1;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  useEffect(() => {
    setActive(-1);
  }, [resetKey]);

  useEffect(() => {
    if (current < 0) return;
    document.getElementById(optionId(current))?.scrollIntoView?.({ block: "nearest" });
    // `optionId` se deriva de `baseId`, estable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (count === 0) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((index) => {
        const from = index < count ? index : -1;
        if (from < 0) return step > 0 ? 0 : count - 1;
        return (from + step + count) % count;
      });
    } else if (event.key === "Enter") {
      if (current < 0) return;
      event.preventDefault();
      onSelect(current);
    } else if (event.key === "Escape") {
      if (!hasText) return;
      event.preventDefault();
      event.stopPropagation();
      setActive(-1);
      onClear();
    }
  }

  return {
    listId,
    optionId,
    active: current,
    inputProps: {
      role: "combobox" as const,
      "aria-autocomplete": "list" as const,
      "aria-expanded": count > 0,
      "aria-controls": listId,
      "aria-activedescendant": current >= 0 ? optionId(current) : undefined,
      onKeyDown,
    },
  };
}
