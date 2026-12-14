"use client";

import { useTranslations } from "next-intl";
import { CoverThumb } from "@/components/catalog/CoverThumb";
import type { CollectionFormatValue, EditionAttributeValue } from "@/lib/api/schemas/collection";
import { copyEdition } from "./collection-shared";

type ObjectSize = "shelf" | "sheet";

interface CollectionObjectProps {
  format: CollectionFormatValue;
  attributes: readonly EditionAttributeValue[];
  cover: string | null;
  size?: ObjectSize;
  priority?: boolean;
}

// Anchos por formato. Las proporciones están suavizadas: a escala real un CD mide menos de la mitad que un vinilo y su
// carátula no se leería (design.md, D2). El margen del vinilo es lo que asoma el disco.
const WIDTH: Record<ObjectSize, Record<CollectionFormatValue, string>> = {
  shelf: {
    vinyl: "w-[126px] mr-[25px] sm:w-[208px] sm:mr-[42px]",
    cd: "w-[106px] sm:w-[164px]",
    cassette: "w-[76px] sm:w-[112px]",
    other: "w-[106px] sm:w-[164px]",
  },
  sheet: {
    vinyl: "w-[240px] mr-[48px] sm:w-[280px] sm:mr-[56px]",
    cd: "w-[240px] sm:w-[270px]",
    cassette: "w-[150px] sm:w-[170px]",
    other: "w-[240px] sm:w-[270px]",
  },
};

/** Ancho de la funda o la caja más lo que asoma el disco: para que el contenedor mida lo mismo que el objeto. */
export function collectionObjectWidth(format: CollectionFormatValue | null, size: ObjectSize = "shelf"): string {
  return WIDTH[size][format ?? "other"];
}

// Una copia dibujada como el objeto que es (openspec: redesign-collection-vitrina-phase1, D1): funda con el disco
// asomado, caja de CD con su lomo, caja de casete o funda sola. Es decorativo: el formato y la edición se dicen también
// en texto. Ocupa el ancho de su contenedor (`collectionObjectWidth`). El color de un vinilo de color no se conoce, así
// que usa un tono fijo (D3); un picture disc muestra la carátula, que es lo que el atributo describe.
export function CollectionObject({ format, attributes, cover, size = "shelf", priority = false }: CollectionObjectProps) {
  const t = useTranslations("collection");
  const { sticker, more } = copyEdition(format, attributes);
  const art = (className: string) => (
    <CoverThumb cover={cover} label="" priority={priority} className={`rounded-none! ${className}`} />
  );
  const label = sticker ? (
    <span
      className={`absolute bottom-1.5 z-10 truncate rounded-sm bg-paper px-1.5 py-0.5 text-left font-data text-ink ${
        size === "sheet" ? "text-xs" : "text-[0.6875rem]"
      } ${format === "cd" ? "left-[calc(11%+5px)] max-w-[calc(89%-10px)]" : "left-1.5 max-w-[calc(100%-12px)]"}`}
    >
      {t(`attribute.${sticker}`)}
      {more > 0 ? ` +${more}` : ""}
    </span>
  ) : null;

  if (format === "cd") {
    return (
      <span aria-hidden data-object="cd" className="relative block w-full">
        <span className="flex aspect-[1/0.89] w-full overflow-hidden rounded-sm border border-paper/25 bg-copy-case">
          <span className="copy-hinge w-[11%] shrink-0 border-r border-paper/20" />
          {art("h-full min-w-0 flex-1")}
        </span>
        {label}
      </span>
    );
  }

  if (format === "cassette") {
    return (
      <span aria-hidden data-object="cassette" className="relative block w-full">
        <span className="flex aspect-[1/1.5] w-full flex-col overflow-hidden rounded-sm border border-paper/25 bg-copy-case">
          {art("aspect-square w-full")}
          <span className="flex flex-1 items-center justify-center gap-[16%] border-t border-ink">
            <span className="aspect-square w-[20%] rounded-full border-[3px] border-copy-label" />
            <span className="aspect-square w-[20%] rounded-full border-[3px] border-copy-label" />
          </span>
        </span>
        {label}
      </span>
    );
  }

  if (format === "other") {
    return (
      <span aria-hidden data-object="other" className="relative block w-full">
        <span className="block overflow-hidden rounded-sm border border-paper/20">{art("aspect-square w-full")}</span>
        {label}
      </span>
    );
  }

  const disc = attributes.includes("picture-disc")
    ? "picture"
    : attributes.includes("colored-vinyl")
      ? "color"
      : "plain";
  return (
    <span aria-hidden data-object="vinyl" data-disc={disc} className="relative isolate block w-full">
      <span
        className={`absolute -right-[19%] top-[3%] -z-10 block size-[94%] overflow-hidden rounded-full border border-copy-disc-edge motion-safe:transition-transform motion-safe:duration-300 motion-safe:[@media(hover:hover)]:group-hover/copy:translate-x-[7%] motion-safe:group-focus-visible/copy:translate-x-[7%] ${
          disc === "color" ? "copy-disc-color" : "copy-disc"
        }`}
      >
        {disc === "picture" && cover ? art("size-full") : null}
      </span>
      <span className="block overflow-hidden rounded-sm border border-paper/20 bg-ink-surface">{art("aspect-square w-full")}</span>
      {label}
    </span>
  );
}

// Silueta de lo que se busca (openspec: redesign-collection-vitrina-phase2, D4): la misma forma y proporción que la
// copia, en línea discontinua, con la carátula atenuada y sin disco, pegatina ni color. Sin formato ("cualquier
// formato") es una funda neutra.
export function CollectionSilhouette({
  format,
  cover,
  size = "shelf",
}: {
  format: CollectionFormatValue | null;
  cover: string | null;
  size?: ObjectSize;
}) {
  const dash = "border-dashed border-paper-muted/60";
  const art = (className: string) => (
    <CoverThumb
      cover={cover}
      label=""
      className={`rounded-none! opacity-35 motion-safe:transition-opacity [@media(hover:hover)]:group-hover/copy:opacity-60 group-focus-visible/copy:opacity-60 ${className}`}
    />
  );
  const frame = `w-full overflow-hidden rounded-sm border-2 ${dash}`;

  if (format === "cd") {
    return (
      <span aria-hidden data-silhouette="cd" className={`flex aspect-[1/0.89] ${frame}`}>
        <span className={`w-[11%] shrink-0 border-r-2 ${dash}`} />
        {art("h-full min-w-0 flex-1")}
      </span>
    );
  }
  if (format === "cassette") {
    return (
      <span aria-hidden data-silhouette="cassette" className={`flex aspect-[1/1.5] flex-col ${frame}`}>
        {art("aspect-square w-full")}
        <span className={`flex flex-1 items-center justify-center gap-[16%] border-t-2 ${dash}`}>
          <span className={`aspect-square w-[20%] rounded-full border-2 ${dash}`} />
          <span className={`aspect-square w-[20%] rounded-full border-2 ${dash}`} />
        </span>
      </span>
    );
  }
  return (
    <span aria-hidden data-silhouette={format ?? "any"} className={`block ${frame}`}>
      {art("aspect-square w-full")}
    </span>
  );
}
