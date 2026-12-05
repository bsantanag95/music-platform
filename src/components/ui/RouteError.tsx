"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { errorReportMailto, formatErrorReport } from "@/lib/error-report";
import { SUPPORT_EMAIL } from "@/lib/site-links";
import { Button } from "./Button";
import { ErrorState } from "./ErrorState";

export interface RouteErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

interface BrowserContext {
  pathname: string;
  date: Date;
  userAgent: string;
}

/**
 * Contenido de toda pantalla de error de ruta (openspec: add-error-report-link): reintentar y avisar del fallo.
 * Todo `error.tsx` la usa (lo exige `RouteError.enforcement.test.ts`). La aplicación no envía ni guarda nada: el aviso
 * sale por el correo de la persona, o lo copia ella. De `error` solo se lee el `digest`.
 */
export function RouteError({ error, reset }: RouteErrorProps) {
  const t = useTranslations("common");
  const code = error.digest || null;
  const [context, setContext] = useState<BrowserContext | null>(null);
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Se lee del navegador una vez montado, y queda fija la hora en que apareció el fallo.
  useEffect(() => {
    setContext({ pathname: window.location.pathname, date: new Date(), userAgent: navigator.userAgent });
    setCopy("idle");
  }, [error]);

  const report = context
    ? formatErrorReport(
        { code, ...context },
        {
          code: t("error.report.codeLabel"),
          page: t("error.report.fields.page"),
          date: t("error.report.fields.date"),
          browser: t("error.report.fields.browser"),
          activity: t("error.report.fields.activity"),
        },
      )
    : null;

  async function copyReport(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopy("copied");
    } catch {
      setCopy("failed");
      setDetailsOpen(true);
    }
  }

  const subject = code ? t("error.report.subjectWithCode", { code }) : t("error.report.subject");

  return (
    <div className="mx-auto w-full min-w-0 max-w-lg py-8">
      <ErrorState title={t("error.title")} description={t("error.description")} onRetry={reset} retryLabel={t("retry")}>
        <div className="mt-2 flex w-full min-w-0 flex-col items-center gap-3 border-t border-ink-border pt-4">
          {code && (
            <p className="font-body text-sm text-paper-muted">
              {t("error.report.codeLabel")}: <code className="select-all break-all font-mono text-paper">{code}</code>
            </p>
          )}
          {report && (
            <>
              <div className="flex flex-wrap justify-center gap-2">
                {SUPPORT_EMAIL && (
                  <a
                    href={errorReportMailto(SUPPORT_EMAIL, subject, report)}
                    className="inline-flex min-h-11 items-center justify-center rounded bg-amber px-4 py-2 font-display text-sm font-medium text-ink transition-colors hover:bg-amber-hover"
                  >
                    {t("error.report.send")}
                  </a>
                )}
                <Button variant="secondary" className="min-h-11" onClick={() => copyReport(report)}>
                  {t("error.report.copy")}
                </Button>
              </div>
              {SUPPORT_EMAIL && (
                <p className="font-body text-xs text-paper-muted [overflow-wrap:anywhere]">
                  {t("error.report.address", { email: SUPPORT_EMAIL })}
                </p>
              )}
              <p role="status" className="font-body text-sm text-paper-muted">
                {copy === "copied" ? t("error.report.copied") : copy === "failed" ? t("error.report.copyFailed") : ""}
              </p>
              <details
                className="w-full min-w-0 text-left"
                open={detailsOpen}
                onToggle={(event) => setDetailsOpen(event.currentTarget.open)}
              >
                <summary className="min-h-11 cursor-pointer content-center text-center font-body text-sm text-paper-muted hover:text-paper">
                  {t("error.report.details")}
                </summary>
                <pre className="mt-2 whitespace-pre-wrap rounded border border-ink-border bg-ink p-3 font-mono text-xs text-paper [overflow-wrap:anywhere]">
                  {report}
                </pre>
              </details>
            </>
          )}
        </div>
      </ErrorState>
    </div>
  );
}
