"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { refreshCatalog } from "@/lib/api/catalog-reports";
import { ApiError } from "@/lib/api/errors";
import type { RefreshCatalogResponse } from "@/lib/api/schemas/catalog-reports";
import { fieldClass, labelClass } from "./ReportDialog";

// "Actualizar desde la fuente" de una ficha, desde la cola de curación o desde la pantalla de correcciones. En una
// canción se elige antes el disco que se actualiza.

interface Ref {
  id: string;
  name: string;
}

export function SourceRefresh({
  target,
  targetArtist,
  releaseGroups,
  reportId,
  onRefreshed,
}: {
  target: (Ref & { type: "artist" | "release_group" | "recording" }) | null;
  targetArtist: Ref | null;
  releaseGroups: Ref[];
  reportId?: string;
  onRefreshed?: () => Promise<void>;
}) {
  const t = useTranslations("common.curationConsole");
  const tErrors = useTranslations("errors");
  const [albumId, setAlbumId] = useState(releaseGroups[0]?.id ?? "");
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<RefreshCatalogResponse | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  const artist = target?.type === "artist" ? target : targetArtist;
  const album = target?.type === "release_group" ? target.id : target?.type === "recording" ? albumId : null;

  async function run(kind: "artist" | "release_group", id: string) {
    setRunning(true);
    setResult(null);
    setErrorCode(null);
    try {
      setResult(await refreshCatalog({ target: kind, id, reportId }));
      await onRefreshed?.();
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "INTERNAL_ERROR");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      {target?.type === "recording" && releaseGroups.length > 0 && (
        <label className={labelClass}>
          {t("disc")}
          <select className={fieldClass} value={albumId} onChange={(e) => setAlbumId(e.target.value)} disabled={running}>
            {releaseGroups.map((disc) => (
              <option key={disc.id} value={disc.id}>
                {disc.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="flex flex-wrap gap-2">
        {album ? (
          <Button type="button" variant="secondary" disabled={running} onClick={() => void run("release_group", album)}>
            {t("refreshAlbum")}
          </Button>
        ) : null}
        {artist ? (
          <Button type="button" variant="secondary" disabled={running} onClick={() => void run("artist", artist.id)}>
            {t("refreshArtist", { name: artist.name })}
          </Button>
        ) : null}
      </div>
      {running && (
        <p role="status" className="font-data text-xs text-paper-muted">
          {t("refreshing")}
        </p>
      )}
      {result && <RefreshSummary result={result} />}
      {errorCode && (
        <p role="alert" className="font-data text-xs text-danger">
          {tErrors(`${errorCode}.description`)}
        </p>
      )}
    </div>
  );
}

function RefreshSummary({ result }: { result: RefreshCatalogResponse }) {
  const t = useTranslations("common.curationConsole.result");
  const lines =
    result.target === "artist"
      ? [
          t("profile", { step: result.profile }),
          t("discography", { step: result.discography }),
          t("wikimedia", { step: result.wikimedia }),
          t("discs", { added: result.added, unlisted: result.unlisted, relisted: result.relisted }),
        ]
      : [
          result.titleChanged ? t("titleChanged") : t("titleSame"),
          t("editions", { editions: result.editions, tracklists: result.tracklists }),
          t("tracks", { added: result.tracksAdded, removed: result.tracksRemoved }),
        ];
  return (
    <ul role="status" className="flex flex-col gap-0.5 font-data text-xs text-paper">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}
