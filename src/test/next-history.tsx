import { useEffect, type ReactNode } from "react";

// Imita lo que hace el router de Next 15 con `history.replaceState` (`next/dist/client/components/app-router.js`), para probar
// que una escritura de la URL sobrevive a su siguiente actualización. Como allí, el parche se instala en un efecto del padre,
// que corre después de los efectos de los hijos.

interface NextState {
  __NA?: boolean;
}

let canonicalUrl = "";
let originalReplaceState: History["replaceState"] | null = null;

const nextState = (): NextState | null => window.history.state as NextState | null;

/** Envuelve el componente bajo prueba; `url` es la dirección con la que se abre la página. */
export function NextHistory({ url, children }: { url: string; children: ReactNode }) {
  if (canonicalUrl === "") {
    canonicalUrl = url;
    window.history.replaceState({ __NA: true }, "", url);
  }
  useEffect(() => {
    const original = window.history.replaceState.bind(window.history);
    originalReplaceState = original;
    window.history.replaceState = (data: NextState | null, unused, next) => {
      if (data?.__NA) return original(data, unused, next);
      if (next) canonicalUrl = String(next);
      original({ ...data, __NA: nextState()?.__NA }, unused, next);
    };
    return () => {
      window.history.replaceState = original;
      originalReplaceState = null;
      canonicalUrl = "";
    };
  }, []);
  return children;
}

/** Lo que hace una actualización del router (`router.refresh()`): repone su URL canónica. Devuelve la URL que queda. */
export function refreshNextRouter(): string {
  if (!originalReplaceState) throw new Error("NextHistory no está montado");
  // Sin la marca, Next ignora la entrada al volver atrás.
  if (!nextState()?.__NA) throw new Error("La entrada del historial perdió el estado de Next");
  originalReplaceState({ __NA: true }, "", canonicalUrl);
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}
