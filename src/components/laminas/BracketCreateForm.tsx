"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { DiscographyEntrants } from "@/components/games/DiscographyEntrants";
import { EntrantPicker } from "@/components/games/EntrantPicker";
import { fromDetails, plainFace, type Entrant } from "@/components/games/entrants";
import { Choice, GameField } from "@/components/games/fields";
import { GameCreateLayout } from "@/components/games/GameCreateLayout";
import { PickedEntrants } from "@/components/games/PickedEntrants";
import { BracketPreview, GroupsPreview } from "@/components/games/previews";
import { useCreateError } from "@/components/games/use-create-error";
import { useDiscography, useEntrantDetails } from "@/components/games/use-entrants";
import { useRouter } from "@/i18n/navigation";
import { createBracket } from "@/lib/api/laminas";
import type { LaminaCandidate } from "@/lib/api/schemas/laminas";
import { proposeSeeds } from "@/lib/brackets/proposed-seeds";
import { BRACKET_MAX_SIZE, layoutSizes, type BracketLayout } from "@/lib/brackets/seed";
import { bracketStatus } from "@/lib/games/form-status";
import { previewGroups, previewRounds } from "@/lib/games/preview";
import { INSTRUMENTS, participantKind, type Instrument } from "@/lib/musicians";
import { LaminaSourcePanel } from "./LaminaSourcePanel";
import { MusicianSuggestions } from "./MusicianSuggestions";
import { useLaminaSource } from "./use-lamina-source";

// Alta de un cuadro (spec bracket-laminas; openspec: redesign-game-creation-forms): qué se enfrenta, de dónde salen y el formato, con el cuadro
// armándose al lado. Los participantes salen de la discografía de un artista, de tus valoraciones, favoritos o una lista, o se eligen uno
// por uno; siempre se crea con los elegidos, así lo que se ve es lo que queda. La siembra sale de tus notas, con la misma función que usa
// el servidor; en un cuadro de músicos (artistas con un instrumento, obligatorio) es el orden en que se eligieron.

type EntityType = "artist" | "release-group" | "recording";
/** Lo que se elige en el formulario: los músicos son artistas con instrumento. */
type Kind = EntityType | "musician";
const KINDS = ["artist", "musician", "release-group", "recording"] as const satisfies readonly Kind[];
const SOURCES = ["discography", "ratings", "favorites", "list", "manual"] as const;
/** Un torneo oficial sale de datos públicos del catálogo: nada de las notas, favoritos ni listas de quien lo arma. */
const OFFICIAL_SOURCES = ["discography", "manual"] as const satisfies readonly (typeof SOURCES)[number][];
type Source = (typeof SOURCES)[number];
const hasSources = (kind: Kind) => kind === "release-group" || kind === "recording";

/** Lo más que devuelve el pedido de candidatos de una fuente. */
const SOURCE_LIMIT = 50;
const NO_ARTIST: readonly Entrant[] = [];

const fromLamina = ({ target, score }: LaminaCandidate): Entrant => ({
  id: target.id,
  title: target.title,
  subtitle: target.artistName,
  face: plainFace(target.id, target.title, target.coverThumbUrl),
  score,
  resolved: true,
});

export function BracketCreateForm({ canPublishOfficial = false }: { /** Un admin (`editorial.publish`) puede armarlo como torneo oficial de la página. */ canPublishOfficial?: boolean }) {
  const t = useTranslations("duels.gameForm");
  const tCreate = useTranslations("laminas.bracket.create");
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("release-group");
  const [instrument, setInstrument] = useState<Instrument | null>(null);
  const [source, setSource] = useState<Source>("discography");
  const [layout, setLayout] = useState<BracketLayout>("knockout");
  const [official, setOfficial] = useState(false);
  const [artist, setArtist] = useState<Entrant | null>(null);
  const [manual, setManual] = useState<Entrant[]>([]);
  // Los que entran de la discografía; `null` mientras no se toca: los mejor valorados.
  const [kept, setKept] = useState<ReadonlySet<string> | null>(null);
  const [editedTitle, setEditedTitle] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useCreateError();

  const musicians = kind === "musician";
  const entityType: EntityType = musicians ? "artist" : kind;
  const catalogType = entityType === "recording" ? "recording" : "release-group";
  const minSize = layoutSizes(layout)[0]!;
  const fromDiscography = hasSources(kind) && source === "discography";
  const fromPanel = hasSources(kind) && (source === "ratings" || source === "favorites" || source === "list");

  const panel = useLaminaSource({ entityType: catalogType, slots: BRACKET_MAX_SIZE, limit: SOURCE_LIMIT });
  const discography = useDiscography(catalogType, fromDiscography ? (artist?.id ?? null) : null);
  const picks = useEntrantDetails(entityType, manual);

  const best = useMemo(
    () =>
      new Set(
        proposeSeeds(
          discography.entrants.map((entrant) => entrant.id),
          // Un torneo oficial no se siembra con las notas del admin.
          new Map(discography.entrants.map((entrant) => [entrant.id, official ? null : entrant.score])),
          BRACKET_MAX_SIZE,
        ),
      ),
    [discography.entrants, official],
  );
  const inDiscography = kept ?? best;
  const entrants = fromPanel
    ? panel.selected.map(fromLamina)
    : fromDiscography
      ? discography.entrants.filter((entrant) => inDiscography.has(entrant.id)).map(fromDetails)
      : picks;

  const ids = entrants.map((entrant) => entrant.id);
  const roster = new Map(entrants.map((entrant) => [entrant.id, entrant]));
  const seeds = musicians || official ? ids : proposeSeeds(ids, new Map(entrants.map((entrant) => [entrant.id, entrant.score])), BRACKET_MAX_SIZE);

  const suggestion =
    fromDiscography && artist
      ? tCreate("suggestedTitle.discography", { artist: artist.title })
      : tCreate("suggestedTitle.generic", { kind: tCreate(`kinds.${participantKind(entityType, instrument)}`) });
  const title = editedTitle ?? suggestion;
  const status = bracketStatus({
    count: ids.length,
    layout,
    title,
    needsInstrument: musicians && !instrument,
    source: fromDiscography ? discography.status : "ready",
  });

  function chooseSource(next: Source) {
    if (next === source) return;
    setSource(next);
    panel.setSource(next === "discography" ? "manual" : next);
  }

  function chooseOfficial(next: boolean) {
    if (next === official) return;
    setOfficial(next);
    // Las fuentes privadas no sirven a un torneo oficial: se vuelve al buscador y se vacía lo elegido con ellas.
    if (next && (source === "ratings" || source === "favorites" || source === "list")) chooseSource("manual");
  }

  function chooseKind(next: Kind) {
    if (next === kind) return;
    // Discos y canciones del mismo artista: se conserva el artista, no lo elegido.
    if (!hasSources(next)) setArtist(null);
    setKind(next);
    setInstrument(null);
    setManual([]);
    setKept(null);
  }

  function chooseArtist(next: Entrant | null) {
    setArtist(next);
    setKept(null);
  }

  function toggle(id: string) {
    const next = new Set(inDiscography);
    if (!next.delete(id)) next.add(id);
    setKept(next);
  }

  async function submit() {
    setPending(true);
    setError(null);
    try {
      const created = await createBracket({ title: title.trim(), entityType, ...(musicians && instrument ? { instrument } : {}), layout, source: { type: "picked", targetIds: ids }, ...(official ? { official: true } : {}) });
      router.push(`/me/cards/${created.id}`);
    } catch (reason) {
      setError(reason);
      setPending(false);
    }
  }

  const limits = { min: minSize, max: BRACKET_MAX_SIZE };
  const entrantsHelp = musicians ? (layout === "groups" ? "musicianGroups" : "musician") : layout === "groups" ? "groups" : "bracket";
  const entrantsField = {
    label: t("entrants"),
    help: t(`entrantsHelp.${entrantsHelp}`, limits),
    name: "entrants" as const,
    aside: fromDiscography ? t("pickedOf", { count: ids.length, total: discography.entrants.length }) : ids.length > 0 ? t("picked", { count: ids.length }) : null,
  };

  return (
    <GameCreateLayout
      kind="bracket"
      title={title}
      onTitle={setEditedTitle}
      status={status}
      statusText={t(`status.${status.message}`, status.values ?? {})}
      visibilityHelp={t(official ? "visibilityHelp.officialBracket" : "visibilityHelp.bracket")}
      pending={pending}
      error={error}
      onSubmit={submit}
      preview={layout === "groups" ? <GroupsPreview groups={previewGroups(seeds)} roster={roster} /> : <BracketPreview rounds={previewRounds(seeds)} roster={roster} />}
    >
      {canPublishOfficial ? (
        <GameField label={t("publishAs")} help={t("publishAsHelp")}>
          <Choice options={(["self", "official"] as const).map((value) => ({ value, label: t(`publishAsOptions.${value}`) }))} value={official ? "official" : "self"} onChange={(value) => chooseOfficial(value === "official")} />
        </GameField>
      ) : null}

      <GameField label={t("type")}>
        <Choice options={KINDS.map((value) => ({ value, label: t(`types.${value}`) }))} value={kind} onChange={chooseKind} />
      </GameField>

      {musicians ? (
        <GameField label={t("instrument")} help={t("instrumentHelp")} name="instrument">
          <Choice options={INSTRUMENTS.map((value) => ({ value, label: tCreate(`musicians.instruments.${value}`) }))} value={instrument} onChange={setInstrument} />
        </GameField>
      ) : null}

      {hasSources(kind) ? (
        <GameField label={t("source")}>
          <Choice options={(official ? OFFICIAL_SOURCES : SOURCES).map((value) => ({ value, label: t(`sources.${value}`) }))} value={source} onChange={chooseSource} />
        </GameField>
      ) : null}

      {fromDiscography && !artist ? (
        <GameField label={t("artist")} name="entrants">
          <EntrantPicker entityType="artist" label={t("search.artist")} picked={NO_ARTIST} full={false} max={1} onPick={chooseArtist} />
        </GameField>
      ) : null}

      {fromDiscography && artist ? (
        <GameField {...entrantsField}>
          <p className="flex flex-wrap items-center gap-x-3">
            <span className="font-display text-base font-semibold text-paper">{artist.title}</span>
            <button type="button" onClick={() => chooseArtist(null)} className="min-h-10 font-display text-sm font-medium text-amber underline-offset-4 hover:underline [@media(pointer:coarse)]:min-h-11">
              {t("change")}
            </button>
          </p>
          <DiscographyEntrants entityType={catalogType} discography={discography} picked={inDiscography} max={BRACKET_MAX_SIZE} onToggle={toggle} />
        </GameField>
      ) : null}

      {fromPanel ? (
        <GameField {...entrantsField}>
          <LaminaSourcePanel state={panel} rankStart={null} />
        </GameField>
      ) : null}

      {!fromDiscography && !fromPanel && (!musicians || instrument) ? (
        <GameField {...entrantsField}>
          <EntrantPicker
            key={entityType}
            entityType={entityType}
            label={t(`search.${kind}`)}
            picked={picks}
            full={manual.length >= BRACKET_MAX_SIZE}
            max={BRACKET_MAX_SIZE}
            musicians={musicians}
            suggestions={!musicians}
            onPick={(entrant) => setManual([...manual, entrant])}
          >
            <PickedEntrants entrants={picks} ordered={musicians} onChange={setManual} />
          </EntrantPicker>
          {instrument ? (
            <MusicianSuggestions
              key={instrument}
              instrument={instrument}
              picked={new Set(ids)}
              full={manual.length >= BRACKET_MAX_SIZE}
              onPick={({ id, title: name, bands }) =>
                setManual([...manual, { id, title: name, subtitle: bands.join(" · ") || null, face: plainFace(id, name), score: null, resolved: false }])
              }
            />
          ) : null}
        </GameField>
      ) : null}

      <GameField label={t("layout")} help={t("layoutHelp")}>
        <Choice options={(["knockout", "groups"] as const).map((value) => ({ value, label: t(`layouts.${value}`) }))} value={layout} onChange={setLayout} />
      </GameField>
    </GameCreateLayout>
  );
}
