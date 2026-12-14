"use client";

import { useTranslations } from "next-intl";
import { AudienceIcon } from "@/components/favorites/FavoriteActions";
import type { CollectionFormatValue, EditionAttributeValue } from "@/lib/api/schemas/collection";
import type { DiaryAudience } from "@/lib/api/schemas/common";

/** "Vinilo · Edición limitada +1": formato y primer atributo, con cuántos más hay. */
export function EditionSummary({
  format,
  attributes,
}: {
  format: CollectionFormatValue | null;
  attributes: readonly EditionAttributeValue[];
}) {
  const t = useTranslations("collection");
  const parts = [format ? t(`format.${format}`) : t("anyFormat")];
  if (attributes[0]) parts.push(t(`attribute.${attributes[0]}`));
  const more = attributes.length > 1 ? ` +${attributes.length - 1}` : "";
  return (
    <>
      {parts.join(" · ")}
      {more}
    </>
  );
}

/** Error de quitar, bajo la entrada que falló. */
export function RemoveError() {
  const t = useTranslations("collection");
  return (
    <span role="alert" className="font-data text-xs text-danger">
      {t("removeError")}
    </span>
  );
}

/** Error de "Lo conseguí", junto a la variante que sigue en la búsqueda. */
export function GotItError() {
  const t = useTranslations("collection");
  return (
    <span role="alert" className="font-data text-xs text-danger">
      {t("gotItError")}
    </span>
  );
}

/** Candado sobre una copia privada (las demás audiencias no se marcan en la Vitrina). `className` lo ubica. */
export function PrivateMark({ audience, className }: { audience: DiaryAudience; className: string }) {
  const t = useTranslations("collection");
  if (audience !== "private") return null;
  return (
    <span
      title={t("audience.private")}
      className={`absolute inline-flex rounded bg-ink/80 p-1 text-paper ${className}`}
    >
      <AudienceIcon audience="private" className="size-3" />
      <span className="sr-only">{t("audience.private")}</span>
    </span>
  );
}
