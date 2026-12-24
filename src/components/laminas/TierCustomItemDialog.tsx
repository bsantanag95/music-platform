"use client";

import { useState, type ChangeEvent, type SubmitEventHandler } from "react";
import { useTranslations } from "next-intl";
import { Dialog } from "@/components/ui/Dialog";
import { TierImageUploadError } from "@/lib/api/laminas";
import type { TierListDetail, TierListItem } from "@/lib/api/schemas/laminas";
import { TIER_ITEM_IMAGE_TITLE_MAX, TIER_ITEM_NAME_MAX } from "@/lib/laminas/tiers";
import { FIELD as field } from "./form-parts";

// Edición de un elemento propio de una tier list personalizada (openspec: add-tier-list-kinds): su nombre, el texto que lleva en la imagen
// (vacío = automático, su nombre) y su imagen. La imagen se sube sola al elegirla; nombre y texto se guardan con «Guardar».

const UPLOAD_ERROR_CODES = new Set(["IMAGE_UNSUPPORTED_FORMAT", "IMAGE_TOO_LARGE", "IMAGE_DIMENSIONS_EXCEEDED", "IMAGE_DIMENSIONS_INSUFFICIENT", "RATE_LIMITED"]);

interface Props {
  item: TierListItem;
  onClose: () => void;
  onSave: (changes: { name: string; imageTitle: string | null }) => Promise<boolean>;
  onUpload: (file: File) => Promise<TierListDetail>;
  onRemoveImage: () => Promise<boolean>;
}

export function TierCustomItemDialog({ item, onClose, onSave, onUpload, onRemoveImage }: Props) {
  const tt = useTranslations("laminas.tier.custom");
  const tErrors = useTranslations("errors");
  const [name, setName] = useState(item.target.title);
  const [imageTitle, setImageTitle] = useState(item.custom?.imageTitle ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "uploading">("idle");
  const [error, setError] = useState<string | null>(null);
  const own = item.custom;

  const submit: SubmitEventHandler<HTMLFormElement> = async (event) => {
    event.preventDefault();
    if (!name.trim()) return;
    setStatus("saving");
    setError(null);
    const saved = await onSave({ name: name.trim(), imageTitle: imageTitle.trim() || null });
    setStatus("idle");
    if (saved) onClose();
    else setError(tt("saveFailed"));
  };

  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setStatus("uploading");
    setError(null);
    try {
      await onUpload(file);
    } catch (cause) {
      const code = cause instanceof TierImageUploadError ? cause.code : null;
      setError(code && UPLOAD_ERROR_CODES.has(code) ? tErrors(`${code}.title`) : tt("uploadFailed"));
    } finally {
      setStatus("idle");
    }
  }

  async function removeImage() {
    setStatus("saving");
    setError(null);
    if (!(await onRemoveImage())) setError(tt("saveFailed"));
    setStatus("idle");
  }

  const busy = status !== "idle";
  return (
    <Dialog open title={tt("editTitle")} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
          {tt("name")}
          <input value={name} maxLength={TIER_ITEM_NAME_MAX} required onChange={(event) => setName(event.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1 font-data text-xs text-paper-muted">
          {tt("imageTitle")}
          <input
            value={imageTitle}
            maxLength={TIER_ITEM_IMAGE_TITLE_MAX}
            placeholder={name.trim() || undefined}
            onChange={(event) => setImageTitle(event.target.value)}
            className={field}
          />
          <span>{tt("imageTitleHint")}</span>
        </label>

        <div className="flex flex-col gap-2">
          <span className="font-data text-xs text-paper-muted">{tt("image")}</span>
          {own?.imageHidden ? <p className="font-data text-xs text-danger">{tt("imageHiddenNotice")}</p> : null}
          <div className="flex flex-wrap items-center gap-3">
            {item.target.coverThumbUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- miniatura propia ya optimizada por el storage
              <img src={item.target.coverThumbUrl} alt="" className="size-16 rounded object-cover" />
            ) : null}
            <label className="cursor-pointer rounded border border-ink-border px-3 py-2 font-data text-xs text-paper transition-colors hover:border-amber">
              {status === "uploading" ? tt("uploading") : own?.hasImage ? tt("replaceImage") : tt("uploadImage")}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={upload} className="sr-only" />
            </label>
            {own?.hasImage ? (
              <button type="button" disabled={busy} onClick={() => void removeImage()} className="font-data text-xs text-paper-muted transition-colors hover:text-danger">
                {tt("removeImage")}
              </button>
            ) : null}
          </div>
          <p className="font-data text-xs text-paper-muted">{tt("imageRules")}</p>
        </div>

        {error ? (
          <p role="alert" className="font-data text-xs text-danger">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="font-data text-xs text-paper-muted transition-colors hover:text-paper">
            {tt("cancel")}
          </button>
          <button type="submit" disabled={busy || !name.trim()} className="rounded bg-amber px-4 py-2 font-display text-sm text-ink transition-colors hover:bg-amber-hover disabled:opacity-50">
            {status === "saving" ? tt("saving") : tt("save")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
