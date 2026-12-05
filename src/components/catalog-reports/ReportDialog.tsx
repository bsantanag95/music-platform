"use client";

import { useCallback, useState, type ReactNode, type SyntheticEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { createCatalogReport } from "@/lib/api/catalog-reports";
import { ApiError } from "@/lib/api/errors";
import type { CreateCatalogReportRequest } from "@/lib/api/schemas/catalog-reports";

// Armazón común de los formularios de reporte (openspec: add-catalog-data-reports, capability `catalog-data-reports`):
// la acción que abre el diálogo, el envío, los errores por código y la confirmación. Los campos los pone cada
// formulario; si el envío falla, el diálogo sigue abierto con lo escrito.

type State = { status: "idle" | "sending" } | { status: "sent"; created: boolean } | { status: "error"; code: string };

export const fieldClass =
  "rounded border border-ink-border bg-ink px-2 py-1.5 font-body text-base text-paper sm:text-sm";
export const labelClass = "flex flex-col gap-1 font-data text-xs text-paper-muted";

export function ReportDialog({
  openLabel,
  title,
  intro,
  request,
  children,
}: {
  openLabel: string;
  title: string;
  /** Texto o guía antes de los campos. */
  intro?: ReactNode;
  /** El pedido con lo escrito en el formulario. */
  request: (data: FormData) => CreateCatalogReportRequest;
  /** Los campos; como función recibe `close`, para un acceso que lleva a otro diálogo. */
  children: ReactNode | ((close: () => void) => ReactNode);
}) {
  const t = useTranslations("catalog.report");
  const tErrors = useTranslations("errors");
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>({ status: "idle" });

  const close = useCallback(() => {
    setOpen(false);
    setState({ status: "idle" });
  }, []);

  async function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setState({ status: "sending" });
    try {
      const result = await createCatalogReport(request(data));
      setState({ status: "sent", created: result.created });
    } catch (error) {
      setState({ status: "error", code: error instanceof ApiError ? error.code : "INTERNAL_ERROR" });
    }
  }

  const sending = state.status === "sending";

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-10 items-center font-data text-xs text-paper-muted underline underline-offset-4 hover:text-amber"
      >
        {openLabel}
      </button>
      {open && (
        <Dialog open onClose={close} title={title}>
          {state.status === "sent" ? (
            <div className="flex flex-col gap-4">
              <p role="status" className="font-body text-sm text-paper">
                {state.created ? t("sent") : t("alreadyOpen")}
              </p>
              <div className="flex justify-end">
                <Button type="button" onClick={close}>
                  {t("close")}
                </Button>
              </div>
            </div>
          ) : (
            <>
              {intro}
              <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
                <fieldset disabled={sending} className="flex flex-col gap-4">
                  {typeof children === "function" ? children(close) : children}
                </fieldset>
                {state.status === "error" && (
                  <p role="alert" className="font-data text-xs text-danger">
                    {state.code === "EMAIL_NOT_VERIFIED"
                      ? t("verifyEmail")
                      : tErrors(`${state.code}.description`)}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <Button type="button" variant="ghost" onClick={close} disabled={sending}>
                    {t("cancel")}
                  </Button>
                  <Button type="submit" disabled={sending}>
                    {sending ? t("sending") : t("submit")}
                  </Button>
                </div>
              </form>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}

/** Texto de un campo del formulario, sin espacios en los bordes. */
export const textOf = (data: FormData, name: string): string => String(data.get(name) ?? "").trim();
