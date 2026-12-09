"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { apiFetch, ApiError } from "@/lib/api/client";
import { lazySchemas } from "@/lib/api/lazy-schemas";

const commonSchemas = lazySchemas(() => import("@/lib/api/schemas/common"));

const localizedErrorCodes = new Set([
  "RATE_LIMITED",
  "EMAIL_CONFIG_MISSING",
  "INTERNAL_ERROR",
]);

type NoticeVariant = "settings" | "welcome" | "inline" | "strip";

interface EmailVerificationNoticeProps {
  verified: boolean;
  variant?: NoticeVariant;
}

export function EmailVerificationNotice({ verified, variant = "settings" }: EmailVerificationNoticeProps) {
  const t = useTranslations("auth");
  const tErrors = useTranslations("errors");
  const locale = useLocale();
  const [status, setStatus] = useState<"idle" | "sent" | "already">("idle");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  if (verified) return null;

  const handleResend = async () => {
    setErrorCode(null);
    setPending(true);
    try {
      await apiFetch("/api/auth/email/verify/resend", commonSchemas.OkResponseSchema, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ locale }),
      });
      setStatus("sent");
    } catch (error) {
      if (error instanceof ApiError && error.code === "EMAIL_ALREADY_VERIFIED") {
        setStatus("already");
      } else {
        setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
      }
    } finally {
      setPending(false);
    }
  };

  // En línea (cabecera de Inicio, openspec: redesign-signed-in-home-phase1): una frase con la acción
  // de reenvío como enlace, sin caja propia, para no sumar otra superficie a la cabecera.
  if (variant === "inline") {
    return (
      <section role="status" aria-label={t("verifyEmailHomeTitle")} className="font-body text-sm text-paper-muted">
        <p>
          {t("verifyEmailHomeDescription")}{" "}
          {status === "idle" ? (
            <button
              type="button"
              onClick={handleResend}
              disabled={pending}
              className="cursor-pointer whitespace-nowrap rounded-sm font-data text-[0.8125rem] text-amber underline decoration-amber/30 underline-offset-4 transition-colors hover:text-amber-hover disabled:cursor-wait disabled:opacity-60"
            >
              {pending ? t("submitting") : t("verifyEmailResend")}
            </button>
          ) : (
            <span className="font-data text-[0.8125rem] text-paper">
              {status === "sent" ? t("verifyEmailResent") : t("verifyEmailAlreadyVerified")}
            </span>
          )}
        </p>
        {errorCode ? (
          <p role="alert" className="mt-1 font-data text-sm text-danger">
            {tErrors(`${localizedErrorCodes.has(errorCode) ? errorCode : "INTERNAL_ERROR"}.description`)}
          </p>
        ) : null}
      </section>
    );
  }

  // En franja (bienvenida, openspec: redesign-welcome-phase2): una sola línea bajo la cabecera, con el reenvío como
  // enlace, para que el aviso no compita con el título ni empuje los pasos.
  if (variant === "strip") {
    return (
      <section
        role="status"
        aria-label={t("verifyEmailStripTitle")}
        className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-amber/20 bg-amber/5 px-4 py-2 font-data text-xs text-paper-muted"
      >
        <p className="min-w-0 flex-1">
          <span className="font-medium text-paper">{t("verifyEmailStripTitle")}</span> · {t("verifyEmailStripDescription")}
        </p>
        {status === "idle" ? (
          <button
            type="button"
            onClick={handleResend}
            disabled={pending}
            className="min-h-11 cursor-pointer whitespace-nowrap text-amber underline decoration-amber/30 underline-offset-4 transition-colors hover:text-amber-hover disabled:cursor-wait disabled:opacity-60 sm:min-h-0"
          >
            {pending ? t("submitting") : t("verifyEmailStripResend")}
          </button>
        ) : (
          <span className="text-paper">{status === "sent" ? t("verifyEmailResent") : t("verifyEmailAlreadyVerified")}</span>
        )}
        {errorCode ? (
          <p role="alert" className="basis-full text-danger">
            {tErrors(`${localizedErrorCodes.has(errorCode) ? errorCode : "INTERNAL_ERROR"}.description`)}
          </p>
        ) : null}
      </section>
    );
  }

  const titleKey = variant === "welcome" ? "verifyEmailWelcomeTitle" : "verifyEmailBannerTitle";
  const descriptionKey = variant === "welcome" ? "verifyEmailWelcomeDescription" : "verifyEmailBannerDescription";

  const containerClass = variant === "welcome"
    ? "grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 rounded-md border border-amber/40 bg-amber/5 px-4 py-3"
    : "flex w-full max-w-md flex-col gap-3 rounded-md border border-ink-border bg-ink-surface px-4 py-3";

  const titleClass = variant === "welcome"
    ? "col-start-1 font-display text-sm text-paper"
    : "font-display text-lg text-paper";

  const descriptionClass = variant === "welcome"
    ? "col-span-2 font-body text-xs text-paper-muted"
    : "font-body text-sm text-paper-muted";

  // En bienvenida el aviso no compite con las dos puertas: aviso discreto y botón secundario
  // (un botón ámbar lleno era el elemento más llamativo de la página).
  const buttonClass = variant === "welcome"
    ? "col-start-2 row-start-1 min-h-11 cursor-pointer rounded-md border border-ink-border px-3 font-display text-sm text-paper transition-colors hover:border-amber disabled:cursor-wait disabled:opacity-60 sm:min-h-9"
    : "cursor-pointer self-start rounded-md bg-accent px-3 py-2 font-display text-sm text-ink disabled:cursor-wait disabled:opacity-60";

  return (
    <section
      role="status"
      aria-label={t(titleKey)}
      className={containerClass}
    >
      <h2 className={titleClass}>{t(titleKey)}</h2>
      <p className={descriptionClass}>{t(descriptionKey)}</p>
      {(status === "sent" || status === "already") && (
        <p className={`font-data text-sm text-paper ${variant === "welcome" ? "col-span-2" : ""}`}>
          {status === "sent" ? t("verifyEmailResent") : t("verifyEmailAlreadyVerified")}
        </p>
      )}
      {errorCode && (
        <p role="alert" className={`font-data text-sm text-danger ${variant === "welcome" ? "col-span-2" : ""}`}>
          {tErrors(
            `${localizedErrorCodes.has(errorCode) ? errorCode : "INTERNAL_ERROR"}.description`,
          )}
        </p>
      )}
      {status === "idle" && (
        <button
          type="button"
          onClick={handleResend}
          disabled={pending}
          className={buttonClass}
        >
          {pending ? t("submitting") : t("verifyEmailResend")}
        </button>
      )}
    </section>
  );
}
