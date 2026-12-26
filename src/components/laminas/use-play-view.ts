"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { replaceUrl } from "@/lib/router-url";

// La pantalla de juego de un cuadro va en la misma ruta con `?view=play` (openspec: redesign-bracket-play): «Atrás» sale del juego y recargar
// vuelve a él. La usan el cuadro propio y el torneo jugado sin sesión (add-anonymous-tournament-play).

const isPlayUrl = () => new URLSearchParams(window.location.search).get("view") === "play";

/**
 * Al volver del juego, el foco va a lo que sigue (`focus`); y se refresca lo que el router guardó, para que otras páginas (y «Atrás») no
 * muestren la partida de antes de jugar. Es de layout: la vuelta la dispara un temporizador (la revelación), y un efecto pasivo puede correr
 * después de que la página ya se ve, con el foco perdido en `body` mientras tanto.
 */
export function useReturnFromPlay(playing: boolean, focus: () => HTMLElement | null) {
  const router = useRouter();
  const wasPlaying = useRef(playing);
  useLayoutEffect(() => {
    if (wasPlaying.current && !playing) {
      window.scrollTo(0, 0);
      focus()?.focus({ preventScroll: true });
      router.refresh();
    }
    wasPlaying.current = playing;
  });
}

/** Entrar y salir del juego con el historial del navegador. */
export function usePlayView() {
  const params = useSearchParams();
  const [playing, setPlaying] = useState(params.get("view") === "play");
  const pathname = useRef<string | null>(null);
  // Entró con el botón de la página: salir es volver atrás. Por enlace directo no hay página a la que volver.
  const pushed = useRef(false);

  useEffect(() => {
    pathname.current = window.location.pathname;
    const onPopState = () => {
      if (window.location.pathname !== pathname.current) return;
      setPlaying(isPlayUrl());
      pushed.current = isPlayUrl();
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  return {
    playing,
    enter() {
      window.history.pushState(null, "", `${window.location.pathname}?view=play`);
      pushed.current = true;
      setPlaying(true);
    },
    leave() {
      setPlaying(false);
      if (pushed.current) window.history.back();
      else replaceUrl(window.location.pathname);
      pushed.current = false;
    },
  };
}
