"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link, useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/Button";
import { completeOnboarding } from "@/lib/api/onboarding";
import { clearSessionState, isArrayOf, useSessionState } from "@/lib/session-state";
import type { WelcomeStarterAlbum } from "@/services/onboarding/starters";
import type { Audience } from "@/services/social/types";
import { AlbumIdentityPicker, isPickedAlbum, type PickedAlbum } from "./AlbumIdentityPicker";
import { ArtistFollowPicker } from "./ArtistFollowPicker";
import { NowPlayingPicker } from "./NowPlayingPicker";
import { WantToListenPicker } from "./WantToListenPicker";

// Onboarding guiado en cuatro pasos (openspec: redesign-welcome-flow y
// extend-welcome-steps, sobre add-two-door-onboarding): 1 álbumes que te
// definen (Puerta 1), 2 artistas que quieres seguir, 3 qué estás escuchando
// ahora (Puerta 2), 4 para escuchar después (Pendientes). Ningún paso es
// obligatorio. Los pasos viven montados y el inactivo se oculta con
// `hidden`: así conservan su estado (resultados, lo registrado o seguido) al ir
// y volver. Lo único que cierra el onboarding es `finish`, que dispara
// `POST /api/me/onboarding` con los álbumes del paso 1 (o vacío) y muestra el
// resumen en lugar de saltar directo a Inicio.
const STEPS = ["album", "artists", "listening", "wanted"] as const;
const LAST_STEP = STEPS.length - 1;

const isPickedList = isArrayOf(isPickedAlbum);
const isStep = (value: unknown): value is number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= LAST_STEP;

interface WelcomeFlowProps {
  /** Persona que hace el onboarding: separa lo guardado en la pestaña entre cuentas. */
  userId: string;
  /** Audiencia efectiva de un favorito nuevo y de una entrada de diario nueva. */
  favoriteAudience: Audience;
  diaryAudience: Audience;
  /** Explorar está activo (flag de lanzamiento): se ofrece en el resumen. */
  exploreEnabled: boolean;
  /** Aviso de verificación de email (ya renderizado por el servidor). */
  notice?: ReactNode;
  /** «Para empezar» del paso 1 (los carga el servidor). */
  starters?: WelcomeStarterAlbum[];
}

interface Summary {
  favorites: number;
  following: number;
  listens: number;
  wanted: number;
}

export function WelcomeFlow({ userId, favoriteAudience, diaryAudience, exploreEnabled, notice, starters = [] }: WelcomeFlowProps) {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const progressRef = useRef<HTMLDivElement>(null);
  // Recargar la pestaña no pierde el paso ni lo elegido (sessionStorage, por persona).
  const storagePrefix = `welcome:${userId}:`;
  const [step, setStep, stepHydrated] = useSessionState<number>(`${storagePrefix}step`, 0, isStep);
  const [picked, setPicked, pickedHydrated] = useSessionState<PickedAlbum[]>(`${storagePrefix}albums`, [], isPickedList);
  // Hasta leer lo guardado, el servidor solo conoce el paso 1 vacío: pintarlo y saltar después al paso guardado
  // hacía que lo tocado en ese intervalo cayera en otro paso (redesign-welcome-phase1).
  const hydrated = stepHydrated && pickedHydrated;
  const stepsRef = useRef<HTMLDivElement>(null);
  const focusStepHeading = useRef(false);
  const [followingCount, setFollowingCount] = useState(0);
  const [listenCount, setListenCount] = useState(0);
  const [wantedCount, setWantedCount] = useState(0);
  const [pending, setPending] = useState(false);
  const [errored, setErrored] = useState(false);
  const [summary, setSummary] = useState<Summary | null>(null);

  const countByStep = [picked.length, followingCount, listenCount, wantedCount];

  function goTo(next: number) {
    setStep(next);
    // En móvil los botones quedan al pie de un paso largo: el paso nuevo empieza arriba.
    progressRef.current?.scrollIntoView?.({ block: "start" });
    // El botón pulsado puede desaparecer (Atrás en el paso 1): el foco va al título del paso nuevo.
    focusStepHeading.current = true;
  }

  // La barra de acciones es `sticky` al pie: sin este margen, el navegador deja el elemento enfocado con el teclado
  // (el último resultado, «Quitar») debajo de ella.
  useEffect(() => {
    const root = document.documentElement;
    const previous = root.style.scrollPaddingBottom;
    root.style.scrollPaddingBottom = "7rem";
    return () => {
      root.style.scrollPaddingBottom = previous;
    };
  }, []);

  useEffect(() => {
    if (!focusStepHeading.current) return;
    focusStepHeading.current = false;
    const heading = stepsRef.current?.querySelector<HTMLElement>(`[data-step="${step}"] h2`);
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [step]);

  async function finish() {
    setPending(true);
    setErrored(false);
    try {
      await completeOnboarding(picked.map((a) => a.id));
      setSummary({ favorites: picked.length, following: followingCount, listens: listenCount, wanted: wantedCount });
      clearSessionState(storagePrefix);
    } catch {
      setErrored(true);
    } finally {
      setPending(false);
    }
  }

  // Inicio es dinámico (Next 15 no lo cachea en el cliente) y el layout no cambia con el cierre del
  // onboarding: un `router.refresh()` extra pedía la página dos veces.
  function goHome() {
    router.push("/");
  }

  if (summary) {
    const lines = [
      summary.favorites > 0 && t("summary.favorites", { count: summary.favorites }),
      summary.following > 0 && t("summary.following", { count: summary.following }),
      summary.listens > 0 && t("summary.listens", { count: summary.listens }),
      summary.wanted > 0 && t("summary.wanted", { count: summary.wanted }),
    ].filter(Boolean);

    return (
      <div className="flex flex-col gap-6">
        <header className="flex flex-col gap-2">
          <h1 className="font-display text-3xl text-paper">{t("summary.heading")}</h1>
          <p className="font-body text-paper-muted">{lines.length > 0 ? t("summary.intro") : t("summary.empty")}</p>
        </header>
        {lines.length > 0 && (
          <ul className="flex flex-col gap-2 rounded-lg border border-ink-border bg-ink-surface p-6">
            {lines.map((line) => (
              <li key={String(line)} className="flex items-center gap-3 font-body text-paper">
                <span aria-hidden="true" className="font-data text-sm text-petrol-hover">
                  ✓
                </span>
                {line}
              </li>
            ))}
          </ul>
        )}
        {/* Una sola acción principal; lo demás son salidas secundarias en lista, no cinco botones iguales. */}
        <div className="flex flex-col gap-3">
          <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{t("summary.next")}</p>
          <Button type="button" className="min-h-11 w-full sm:w-auto sm:self-start" onClick={goHome}>
            {t("summary.goHome")}
          </Button>
        </div>
        <nav aria-label={t("summary.also")} className="flex flex-col gap-3">
          <p className="font-data text-xs uppercase tracking-wider text-paper-muted">{t("summary.also")}</p>
          <ul className="flex flex-col divide-y divide-ink-border overflow-hidden rounded-lg border border-ink-border bg-ink-surface">
            {/* Lo que aún no hizo (géneros de su identidad musical, valorar un disco) va primero. */}
            <SummaryLink href="/me/settings/profile">{t("summary.suggestGenres")}</SummaryLink>
            {summary.listens === 0 && <SummaryLink href="/search?type=album">{t("summary.suggestRate")}</SummaryLink>}
            {exploreEnabled && <SummaryLink href="/explore">{t("summary.explore")}</SummaryLink>}
            <SummaryLink href="/users">{t("summary.findPeople")}</SummaryLink>
          </ul>
        </nav>
      </div>
    );
  }

  const stepHasContent = (countByStep[step] ?? 0) > 0;
  const isLast = step === LAST_STEP;

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl text-paper">{t("heading")}</h1>
        <p className="font-body text-paper-muted">{t("intro")}</p>
      </header>

      {notice}

      {/* Marcador de alto estable mientras se lee lo guardado en la pestaña: nunca el paso 1 antes del guardado. */}
      {!hydrated && <div aria-busy="true" data-testid="welcome-loading" className="min-h-[28rem] rounded-lg border border-ink-border bg-ink-surface" />}

      {/* Los pasos se montan igual (cada uno lee lo suyo de la pestaña) pero no se muestran hasta entonces. */}
      <div ref={stepsRef} hidden={!hydrated} className={hydrated ? "flex flex-col gap-8" : "hidden"}>
        {/* Indicador navegable (redesign-welcome-phase2): cada paso se abre desde aquí y dice cuánto se hizo en él. */}
        <nav ref={progressRef} aria-label={t("steps.nav")} className="flex scroll-mt-4 flex-col gap-2">
          <p aria-live="polite" className="font-data text-xs text-paper-muted">
            {t("steps.progress", { current: step + 1, total: STEPS.length })}
          </p>
          <ol className="grid grid-cols-4 gap-2">
            {STEPS.map((name, index) => {
              const done = countByStep[index] ?? 0;
              return (
                <li key={name} className="min-w-0">
                  <button
                    type="button"
                    aria-current={index === step ? "step" : undefined}
                    onClick={() => goTo(index)}
                    className={`flex min-h-11 w-full min-w-0 flex-col items-start gap-0.5 border-t-2 pt-1.5 text-left transition-colors ${
                      index === step
                        ? "border-amber"
                        : done > 0
                          ? "border-petrol-hover hover:border-paper-muted"
                          : "border-ink-border hover:border-paper-muted"
                    }`}
                  >
                    <span className={`font-display text-xs sm:text-sm ${index === step ? "text-paper" : "text-paper-muted"}`}>
                      {t(`steps.${name}`)}
                    </span>
                    <span className={`hidden font-data text-xs sm:block ${done > 0 ? "text-petrol-hover" : "text-paper-muted"}`}>
                      {done > 0 ? t(`stepCount.${name}`, { count: done }) : " "}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div data-step="0" hidden={step !== 0}>
          <AlbumIdentityPicker picked={picked} onChange={setPicked} audience={favoriteAudience} starters={starters} />
        </div>
        <div data-step="1" hidden={step !== 1}>
          <ArtistFollowPicker onCountChange={setFollowingCount} storageKey={`${storagePrefix}artists`} />
        </div>
        <div data-step="2" hidden={step !== 2}>
          <NowPlayingPicker audience={diaryAudience} onCountChange={setListenCount} storageKey={`${storagePrefix}listens`} />
        </div>
        <div data-step="3" hidden={step !== 3}>
          <WantToListenPicker
            onCountChange={setWantedCount}
            storageKey={`${storagePrefix}wanted`}
            favoriteIds={picked.map((album) => album.id)}
          />
        </div>

        {errored && (
          <p role="alert" className="font-data text-sm text-danger">
            {t("error")}
          </p>
        )}

        {/* Barra de acciones fija al pie del flujo (no `fixed`: no tapa el pie de atribución). Lo único que cierra el
            onboarding es «Terminar» en el último paso; salir sin cerrar es «Terminar más tarde» en la cabecera. */}
        <div className="sticky bottom-0 z-10 -mx-4 border-t border-ink-border bg-ink/90 px-4 py-3 backdrop-blur-md supports-[backdrop-filter]:bg-ink/75">
          <div className="flex flex-wrap items-center gap-3">
            {step > 0 && (
              <Button type="button" variant="secondary" className="min-h-11" disabled={pending} onClick={() => goTo(step - 1)}>
                {t("nav.back")}
              </Button>
            )}
            <p aria-live="polite" className="order-first basis-full font-data text-xs text-paper-muted sm:order-none sm:basis-auto sm:flex-1">
              {t(`bar.${STEPS[step]}`, { count: countByStep[step] ?? 0 })}
            </p>
            {isLast ? (
              <Button type="button" className="min-h-11 flex-1 sm:flex-none" disabled={pending} onClick={() => void finish()}>
                {pending ? t("finish.saving") : t("nav.finish")}
              </Button>
            ) : (
              <Button
                type="button"
                variant={stepHasContent ? "primary" : "secondary"}
                className="min-h-11 flex-1 sm:flex-none"
                disabled={pending}
                onClick={() => goTo(step + 1)}
              >
                {stepHasContent ? t("nav.nextTo", { step: t(`steps.${STEPS[step + 1]}`) }) : t("nav.skipStep")}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Salida secundaria del resumen: fila de lista con flecha, para que no compita con «Ir a Inicio».
function SummaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link
        href={href}
        className="group flex min-h-11 items-center justify-between gap-3 px-4 py-3 font-body text-paper transition-colors hover:bg-ink hover:text-amber"
      >
        {children}
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className="size-4 shrink-0 text-paper-muted transition-[color,transform] duration-150 group-hover:translate-x-0.5 group-hover:text-amber"
        >
          <path d="M9 6l6 6-6 6" />
        </svg>
      </Link>
    </li>
  );
}
