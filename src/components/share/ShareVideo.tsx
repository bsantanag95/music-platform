"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { postShareEvent } from "@/lib/api/share";
import type { ShareTargetKind } from "@/lib/share/kinds";
import type { VideoStoryboard } from "@/lib/share/video/storyboard";
import { videoSupport } from "@/lib/share/video/support";

// Video corto del cuadro en la hoja de compartir (openspec: add-tournaments-phase6, spec share-video): se graba en el navegador, en
// tiempo real, y queda para ver, descargar o pasar al menú del sistema. Si el navegador no graba video, no se ofrece. El dibujo y la
// grabación se descargan recién al crear uno.

type State =
  | { step: "idle"; error: "hidden" | "failed" | null }
  | { step: "recording"; percent: number }
  | { step: "ready"; url: string; file: File; webm: boolean };

const SECONDARY =
  "inline-flex items-center justify-center rounded border border-ink-border px-4 py-2 font-display text-sm text-paper transition-colors hover:border-amber [@media(pointer:coarse)]:min-h-11";

export function ShareVideo({
  kind,
  refId,
  video,
  alt,
  downloadName,
}: {
  kind: ShareTargetKind;
  refId: string;
  video: VideoStoryboard;
  alt: string;
  downloadName: string;
}) {
  const t = useTranslations("share.sheet.video");
  const [supported, setSupported] = useState(false);
  const [state, setState] = useState<State>({ step: "idle", error: null });
  const controller = useRef<AbortController | null>(null);
  const url = state.step === "ready" ? state.url : null;

  useEffect(() => {
    setSupported(videoSupport() !== null);
    // Cerrar la hoja corta la grabación.
    return () => controller.current?.abort();
  }, []);

  useEffect(() => {
    if (!url) return;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  if (!supported) return null;

  async function create() {
    const current = new AbortController();
    controller.current = current;
    setState({ step: "recording", percent: 0 });
    try {
      const { recordStoryboard } = await import("@/lib/share/video/record");
      const { blob, extension } = await recordStoryboard(video, {
        signal: current.signal,
        // De a 5 %: repintar la hoja en cada fotograma le quitaría tiempo a la grabación.
        onProgress: (progress) => {
          const percent = Math.floor(progress * 20) * 5;
          setState((previous) => (previous.step === "recording" && previous.percent !== percent ? { step: "recording", percent } : previous));
        },
      });
      const file = new File([blob], `${downloadName}.${extension}`, { type: blob.type });
      setState({ step: "ready", url: URL.createObjectURL(blob), file, webm: extension === "webm" });
    } catch (error) {
      if (current.signal.aborted) return;
      const reason = (error as { reason?: string }).reason;
      setState({ step: "idle", error: reason === "hidden" ? "hidden" : "failed" });
    }
  }

  function cancel() {
    controller.current?.abort();
    setState({ step: "idle", error: null });
  }

  async function share(file: File) {
    try {
      await navigator.share({ files: [file] });
      postShareEvent({ kind, ref: refId, channel: "native", format: "video" });
    } catch {
      // Cancelar el menú del sistema no es un error.
    }
  }

  return (
    <section aria-labelledby="share-video-heading" className="flex flex-col gap-3 border-t border-ink-border pt-4" data-share-video={state.step}>
      <h3 id="share-video-heading" className="font-display text-base text-paper">
        {t("title")}
      </h3>
      {state.step === "idle" ? (
        <>
          <p className="font-body text-sm text-paper-muted">{t("hint")}</p>
          <button type="button" onClick={() => void create()} className={`${SECONDARY} self-start`}>
            {t("create")}
          </button>
          {state.error ? (
            <p role="alert" className="font-body text-sm text-danger">
              {t(`errors.${state.error}`)}
            </p>
          ) : null}
        </>
      ) : state.step === "recording" ? (
        <>
          <progress value={state.percent} max={100} aria-label={t("progress")} className="h-2 w-full accent-amber" />
          <div className="flex items-center justify-between gap-3">
            <span className="font-data text-xs text-paper-muted">{t("recording", { percent: state.percent })}</span>
            <button type="button" onClick={cancel} className={SECONDARY}>
              {t("cancel")}
            </button>
          </div>
        </>
      ) : (
        <>
          <p role="status" className="sr-only">
            {t("ready")}
          </p>
          <video src={state.url} controls playsInline muted aria-label={t("preview", { alt })} className="mx-auto aspect-[9/16] max-h-[50vh] rounded border border-ink-border bg-ink" />
          {state.webm ? <p className="font-body text-sm text-paper-muted">{t("webm")}</p> : null}
          <div className="flex flex-wrap gap-2">
            <a
              href={state.url}
              download={state.file.name}
              onClick={() => postShareEvent({ kind, ref: refId, channel: "download", format: "video" })}
              className={SECONDARY}
            >
              {t("download")}
            </a>
            {typeof navigator.canShare === "function" && navigator.canShare({ files: [state.file] }) ? (
              <button type="button" onClick={() => void share(state.file)} className={SECONDARY}>
                {t("share")}
              </button>
            ) : null}
            <button type="button" onClick={() => void create()} className={SECONDARY}>
              {t("again")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
