"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ApiError } from "@/lib/api/client";

/** Por qué no se creó, en palabras: el motivo del servidor si lo tiene; si no, que se puede intentar de nuevo. */
export function useCreateError(): [string | null, (reason: unknown) => void] {
  const t = useTranslations("duels.gameForm");
  const tErrors = useTranslations("errors");
  const [code, setCode] = useState<string | null>(null);
  const generic = code === "VALIDATION_ERROR" || code === "INTERNAL_ERROR";
  const message = code === null ? null : generic || !tErrors.has(`${code}.description`) ? t("failed") : tErrors(`${code}.description`);
  return [message, (reason) => setCode(reason === null ? null : reason instanceof ApiError ? reason.code : "INTERNAL_ERROR")];
}
