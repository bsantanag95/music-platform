"use client";

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode, type RefObject } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { AlbumCard } from "@/components/catalog/AlbumCard";
import { AppImage } from "@/components/ui/AppImage";
import { Button } from "@/components/ui/Button";
import { OVERFLOW_FADE_CLASS, useOverflowFade } from "@/components/ui/use-overflow-fade";
import { Link } from "@/i18n/navigation";
import { getExploreCross } from "@/lib/api/explore";
import type { ExploreCrossAlbum } from "@/lib/api/schemas/explore";
import type { ExploreCrossView } from "@/services/discovery/cross";
import { crossHref, crossKey, crossListHref, parseCross, randomCross, type Cross } from "@/services/discovery/cross-params";
import { decadeLabel } from "@/services/discovery/decade-label";
import type { ArtistPortrait } from "@/services/discovery/family-portraits";

export interface CrossSound {
  key: Cross["sound"];
  label: string;
  /** Artista que lo representa; `null` = fondo plano. */
  portrait: ArtistPortrait | null;
}

interface ExploreCrossProps {
  initial: ExploreCrossView;
  sounds: CrossSound[];
  /** Décadas con álbumes desde 1950, de la más reciente a la más antigua. */
  decades: number[];
  /** Décadas anteriores: solo enlazan a su listado. */
  earlier: { decade: number; label: string; href: string }[];
  earlierLabel: string;
  coverLabel: string;
  authenticated: boolean;
  /** Autor y licencia de las fotos (servidor). */
  credits: ReactNode;
}

// Cruces ya vistos en esta visita. Fuera del componente: al volver desde un disco, el cruce elegido reaparece sin esperar a la red.
const seen = new Map<string, ExploreCrossAlbum[]>();

const TEXT_LINK =
  "inline-flex min-h-11 w-fit items-center font-display text-[0.9375rem] text-paper underline decoration-ink-border underline-offset-4 transition-colors hover:text-amber";

/** Clic que el navegador debe resolver solo: otra pestaña, otra ventana, descarga. */
const opensElsewhere = (event: MouseEvent) => event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;

/** Desplaza la fila —no la página— hasta la opción elegida si no se ve entera. */
function revealCurrent(list: RefObject<HTMLUListElement | null>) {
  const box = list.current;
  const item = box?.querySelector<HTMLElement>("[aria-current]")?.closest("li");
  if (!box || !item || box.scrollWidth <= box.clientWidth) return;
  const hidden = item.offsetLeft < box.scrollLeft || item.offsetLeft + item.offsetWidth > box.scrollLeft + box.clientWidth;
  if (hidden) box.scrollLeft = item.offsetLeft - (box.clientWidth - item.offsetWidth) / 2;
}

const ROW = "relative -mx-4 grid grid-flow-col overflow-x-auto px-4 [scrollbar-width:none] motion-safe:scroll-smooth sm:-mx-1 sm:px-1 [&::-webkit-scrollbar]:hidden";

/**
 * Cruce de género y década de la portada de `/explore` (openspec: redesign-explore-cross-phase1): el título dice qué se ve, dos filas eligen
 * el sonido y la época, y debajo van hasta cinco discos. Cada opción es un enlace a `?cruce=`, así que sin JavaScript la página se recarga
 * con lo elegido; con JavaScript solo cambian los discos y la dirección. El título y los discos cambian juntos, cuando ya se tienen: si la
 * lectura falla, siguen los anteriores.
 */
export function ExploreCross({ initial, sounds, decades, earlier, earlierLabel, coverLabel, authenticated, credits }: ExploreCrossProps) {
  const t = useTranslations("catalog.explore");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const [shown, setShown] = useState({ cross: initial.current, albums: initial.albums });
  const [surprise, setSurprise] = useState(initial.surprise);
  const [pending, setPending] = useState<Cross | null>(null);
  const [failed, setFailed] = useState<Cross | null>(null);
  const request = useRef(0);
  const soundRow = useOverflowFade<HTMLUListElement>();
  const decadeRow = useOverflowFade<HTMLUListElement>();

  const selected = pending ?? shown.cross;
  const offers = (cross: Cross) => (cross.decade === null ? sounds.some((sound) => sound.key === cross.sound) : initial.offered.includes(crossKey(cross)));

  const show = async (cross: Cross, updateUrl: boolean) => {
    const id = ++request.current;
    const key = crossKey(cross);
    setFailed(null);
    let albums = seen.get(key);
    if (!albums) {
      setPending(cross);
      try {
        ({ albums } = await getExploreCross(cross));
        seen.set(key, albums);
      } catch {
        if (id !== request.current) return;
        setPending(null);
        setFailed(cross);
        return;
      }
      if (id !== request.current) return;
    }
    setPending(null);
    setShown({ cross, albums });
    setSurprise(randomCross(initial.full, key));
    // Sin paso nuevo en el historial: «Atrás» sale de Explorar en vez de recorrer cada prueba.
    if (updateUrl) window.history.replaceState(null, "", `?cruce=${key}`);
  };

  // La dirección manda. Al volver desde un disco, Next repone la página con el cruce del primer render, y al pulsar «Explorar» en la cabecera
  // conserva este componente: en los dos casos lo mostrado puede no ser lo que dice la barra. Se lee `location` y no el parámetro porque dos
  // cambios seguidos llegan aquí con retraso.
  useLayoutEffect(() => {
    seen.set(crossKey(initial.current), initial.albums);
    const requested = parseCross(new URLSearchParams(window.location.search).get("cruce"));
    const target = requested && offers(requested) ? requested : initial.current;
    if (crossKey(target) !== crossKey(shown.cross)) void show(target, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo cuando cambia la dirección o llega otro cruce del servidor.
  }, [searchParams, initial]);

  const selectedKey = crossKey(selected);
  useEffect(() => {
    revealCurrent(soundRow.ref);
    revealCurrent(decadeRow.ref);
  }, [selectedKey, soundRow.ref, decadeRow.ref]);

  const choose = (cross: Cross) => (event: MouseEvent) => {
    if (opensElsewhere(event)) return;
    event.preventDefault();
    void show(cross, true);
  };

  const soundLabel = sounds.find((sound) => sound.key === shown.cross.sound)?.label ?? shown.cross.sound;
  const decadeName = shown.cross.decade === null ? null : decadeLabel(shown.cross.decade, locale).toLowerCase();
  const em = (chunks: ReactNode) => <em className="not-italic text-amber">{chunks}</em>;

  return (
    <section id="generos" aria-labelledby="explore-cross-heading" className="flex w-full flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <h1
          id="explore-cross-heading"
          aria-live="polite"
          className="max-w-[24ch] text-balance font-display text-[clamp(2.25rem,4.6vw,4rem)] font-bold leading-[0.98] tracking-[-0.035em] text-paper max-sm:min-h-[2lh]"
        >
          {decadeName === null ? t.rich("crossTitleAll", { sound: soundLabel, em }) : t.rich("crossTitle", { sound: soundLabel, decade: decadeName, em })}
        </h1>
        {surprise ? (
          <Link
            href={crossHref(surprise)}
            prefetch={false}
            onClick={(event) => choose(randomCross(initial.full, selectedKey) ?? surprise)(event)}
            className="inline-flex min-h-11 items-center gap-2.5 rounded bg-amber px-5 font-display text-base font-medium text-ink transition-colors hover:bg-amber-hover"
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.125rem]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7h3.5c2 0 3.2 1 4.3 2.7l2.4 4.6c1.1 1.7 2.3 2.7 4.3 2.7H21M3 17h3.5c1.5 0 2.6-.6 3.5-1.6M14 8.6c.9-1 2-1.6 3.5-1.6H21M18 4l3 3-3 3M18 14l3 3-3 3" />
            </svg>
            {t("crossSurprise")}
          </Link>
        ) : null}
      </div>

      <div className="min-w-0">
        <h2 id="explore-cross-sounds" className="sr-only">
          {t("crossSounds")}
        </h2>
        <ul ref={soundRow.ref} aria-labelledby="explore-cross-sounds" className={`${ROW} auto-cols-[minmax(5rem,1fr)] gap-1.5 py-1 ${soundRow.fadeEnd ? OVERFLOW_FADE_CLASS : ""}`}>
          {sounds.map(({ key, label, portrait }) => {
            const current = key === selected.sound;
            const keep: Cross = { sound: key, decade: selected.decade };
            const target = offers(keep) ? keep : { sound: key, decade: null };
            return (
              <li key={key} className="min-w-0">
                <Link href={crossHref(target)} prefetch={false} aria-current={current ? "true" : undefined} onClick={choose(target)} className="group block rounded-md">
                  <span
                    className={`relative block h-[5.25rem] overflow-hidden rounded-md bg-ink-surface lg:h-[5.75rem] ${current ? "ring-2 ring-amber ring-offset-2 ring-offset-ink" : ""}`}
                  >
                    {portrait ? (
                      <AppImage
                        src={portrait.photoUrl}
                        alt=""
                        fill
                        sizes="8rem"
                        style={{ objectPosition: portrait.focus ?? "50% 20%" }}
                        className={`object-cover transition-[filter] duration-200 ${current ? "" : "brightness-[.62] grayscale-[.7] group-hover:brightness-100 group-hover:grayscale-0 group-focus-visible:brightness-100 group-focus-visible:grayscale-0"}`}
                      />
                    ) : null}
                  </span>
                  <span className={`mt-2 block font-display text-[0.8125rem] font-medium leading-[1.15] tracking-[-0.02em] transition-colors ${current ? "text-amber" : "text-paper-muted group-hover:text-paper"}`}>
                    {label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Conserva el ancla de la sección de décadas que había en la portada. */}
      <div id="decadas" className="flex min-w-0 scroll-mt-32 flex-col lg:flex-row lg:items-stretch lg:gap-6">
        <h2 id="explore-cross-decades" className="sr-only">
          {t("crossDecades")}
        </h2>
        <ul
          ref={decadeRow.ref}
          aria-labelledby="explore-cross-decades"
          className={`${ROW} min-w-0 flex-1 auto-cols-[minmax(4.75rem,1fr)] ${decadeRow.fadeEnd ? OVERFLOW_FADE_CLASS : ""}`}
        >
          {[null, ...decades].map((decade) => {
            const cross: Cross = { sound: selected.sound, decade };
            const current = decade === selected.decade;
            const text = decade === null ? t("crossAll") : `${decade}s`;
            const base = "flex min-h-12 items-center border-t font-display text-[clamp(1rem,1.5vw,1.25rem)] font-semibold tabular-nums";
            return (
              <li key={decade ?? "all"}>
                {offers(cross) ? (
                  <Link
                    href={crossHref(cross)}
                    prefetch={false}
                    aria-current={current ? "true" : undefined}
                    onClick={choose(cross)}
                    className={`relative ${base} transition-colors ${current ? "border-amber text-amber before:absolute before:inset-x-0 before:top-0 before:h-0.5 before:bg-amber" : "border-ink-border text-paper-muted hover:border-paper-muted hover:text-paper"}`}
                  >
                    {text}
                  </Link>
                ) : (
                  <span role="link" aria-disabled="true" className={`${base} cursor-not-allowed border-ink-border text-paper-muted opacity-40`}>
                    {text}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        {earlier.length > 0 ? (
          <details className="relative shrink-0 lg:border-t lg:border-ink-border">
            <summary className="flex min-h-11 w-fit cursor-pointer items-center font-display text-[0.9375rem] text-paper-muted underline decoration-ink-border underline-offset-4 transition-colors hover:text-paper lg:min-h-12">
              {earlierLabel}
            </summary>
            <ul className="flex flex-wrap gap-x-5 lg:absolute lg:right-0 lg:top-full lg:z-30 lg:min-w-44 lg:flex-col lg:rounded-md lg:border lg:border-ink-border lg:bg-ink-surface lg:px-4 lg:py-2">
              {earlier.map(({ decade, label, href }) => (
                <li key={decade}>
                  <Link href={href} className="inline-flex min-h-11 items-center font-body text-[0.9375rem] text-paper transition-colors hover:text-amber lg:min-h-9">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </details>
        ) : null}
      </div>

      {failed ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 font-body text-[0.9375rem] text-paper">
          {t("crossError")}
          <Button variant="secondary" className="min-h-11" onClick={() => void show(failed, true)}>
            {t("crossRetry")}
          </Button>
        </div>
      ) : null}

      {shown.albums.length > 0 ? (
        <ul
          aria-labelledby="explore-cross-heading"
          aria-busy={pending !== null}
          className={`-mx-4 flex gap-3.5 overflow-x-auto px-4 transition-opacity [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-[repeat(5,minmax(0,16rem))] sm:gap-4 sm:overflow-visible sm:px-0 lg:gap-5 [&::-webkit-scrollbar]:hidden ${pending ? "opacity-50" : ""}`}
        >
          {shown.albums.map((album) => (
            <li key={album.id} className="w-[9.5rem] shrink-0 sm:w-auto">
              <AlbumCard releaseGroup={album} artistName={album.artistName ?? undefined} coverLabel={coverLabel} authenticated={authenticated} menuPositioning="fixed" />
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-body text-base text-paper-muted">{t("crossEmpty")}</p>
      )}

      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap gap-x-8">
          <Link href={crossListHref(shown.cross)} className={TEXT_LINK}>
            {decadeName === null ? t("crossSeeAllAll", { sound: soundLabel }) : t("crossSeeAll", { sound: soundLabel, decade: decadeName })}
          </Link>
          <Link href="/genres" className={TEXT_LINK}>
            {t("crossAllGenres")}
          </Link>
        </div>
        {credits}
      </div>
    </section>
  );
}
