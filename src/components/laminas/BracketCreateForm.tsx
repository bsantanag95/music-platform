"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { DiscographyEntrants } from "@/components/games/DiscographyEntrants";
import { EntrantPicker } from "@/components/games/EntrantPicker";
import { fromDetails, plainFace, type Entrant } from "@/components/games/entrants";
import { Choice, GameField } from "@/components/games/fields";
import { GameCreateLayout } from "@/components/games/GameCreateLayout";
import { PickedEntrants } from "@/components/games/PickedEntrants";
import { BracketPreview, EntryPreview, GroupsPreview } from "@/components/games/previews";
import { useCreateError } from "@/components/games/use-create-error";
import { useDiscography, useEntrantDetails } from "@/components/games/use-entrants";
import { useRouter } from "@/i18n/navigation";
import { createBracket } from "@/lib/api/laminas";
import type { LaminaCandidate } from "@/lib/api/schemas/laminas";
import { proposeSeeds } from "@/lib/brackets/proposed-seeds";
import { BRACKET_MAX_SIZE, layoutSizes, ratingKey, type BracketLayout } from "@/lib/brackets/seed";
import { ENTRY_ORDERS, entrySequence, type EntryOrder } from "@/lib/brackets/winner-stays";
import { bracketStatus } from "@/lib/games/form-status";
import { previewGroups, previewRounds } from "@/lib/games/preview";
import { INSTRUMENTS, participantKind, type Instrument } from "@/lib/musicians";
import { AwardSource, ListSource, type LoadedSource } from "./CatalogSource";
import { LaminaSourcePanel } from "./LaminaSourcePanel";
import { MusicianSuggestions } from "./MusicianSuggestions";
import { useLaminaSource } from "./use-lamina-source";

// Alta de un cuadro (spec bracket-laminas; openspec: redesign-game-creation-forms): qué se enfrenta, de dónde salen y el formato, con el cuadro
// armándose al lado. Los participantes salen de la discografía de un artista, de tus valoraciones, favoritos o una lista, o se eligen uno
// por uno; siempre se crea con los elegidos, así lo que se ve es lo que queda. La siembra sale de tus notas, con la misma función que usa
// el servidor; en un cuadro de músicos (artistas con un instrumento, obligatorio) es el orden en que se eligieron.
//
// «El que gana sigue» (add-winner-stays-format) se arma con las mismas fuentes: en vez del formato se elige en qué orden entran, y no admite
// músicos ni torneos oficiales.

type EntityType = "artist" | "release-group" | "recording";
/** Lo que se elige en el formulario: los músicos son artistas con instrumento. */
type Kind = EntityType | "musician";
const KINDS = ["artist", "musician", "release-group", "recording"] as const satisfies readonly Kind[];
const SOURCES = ["discography", "ratings", "favorites", "list", "award", "curated", "manual"] as const;
type Source = (typeof SOURCES)[number];
/** Un torneo oficial sale de datos públicos del catálogo: nada de las notas, favoritos ni listas de quien lo arma. */
const OFFICIAL_SOURCES = ["discography", "award", "curated", "manual"] as const satisfies readonly Source[];
/** Un artista no tiene discografía ni notas de discos: se carga de un premio o una lista oficial, o se busca. */
const ARTIST_SOURCES = ["award", "curated", "manual"] as const satisfies readonly Source[];
const hasSources = (kind: Kind) => kind === "release-group" || kind === "recording";
/** Las fuentes de cada tipo; los músicos solo se buscan (sin fuente que elegir). */
const sourceOptions = (kind: Kind, official: boolean): readonly Source[] =>
  kind === "musician" ? [] : kind === "artist" ? ARTIST_SOURCES : official ? OFFICIAL_SOURCES : SOURCES;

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

export function BracketCreateForm({
  game = "bracket",
  canPublishOfficial = false,
  awardNames = {},
}: {
  game?: "bracket" | "winnerStays";
  /** Un admin (`editorial.publish`) puede armarlo como torneo oficial de la página. */
  canPublishOfficial?: boolean;
  /** Nombre de cada premio por su identificador, en el idioma de quien mira (si falta uno, se muestra el identificador). */
  awardNames?: Readonly<Record<string, string>>;
}) {
  const t = useTranslations("duels.gameForm");
  const tCreate = useTranslations("laminas.bracket.create");
  const tChain = useTranslations("laminas.winnerStays");
  const router = useRouter();
  const [kind, setKind] = useState<Kind>("release-group");
  const [instrument, setInstrument] = useState<Instrument | null>(null);
  const [source, setSource] = useState<Source>("discography");
  // El nombre que propone la fuente del catálogo (premio o lista); `null` mientras no se cargó nada.
  const [catalogTitle, setCatalogTitle] = useState<string | null>(null);
  // Cambia cuando la persona cambia el tipo: el selector de premios empieza de cero (cargar una categoría de artistas también cambia el tipo, y no).
  const [sourceKey, setSourceKey] = useState(0);
  const [knockoutLayout, setLayout] = useState<"knockout" | "groups">("knockout");
  const chain = game === "winnerStays";
  const layout: Exclude<BracketLayout, "versus"> = chain ? "winner_stays" : knockoutLayout;
  const [order, setOrder] = useState<EntryOrder>("random");
  // El orden puesto a mano cuando los elegidos salen de una fuente; los elegidos uno por uno se ordenan en su propia lista.
  const [arranged, setArranged] = useState<readonly string[]>([]);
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
  const options = sourceOptions(kind, official);
  const current: Source = options.includes(source) ? source : "manual";
  const fromDiscography = hasSources(kind) && current === "discography";
  const fromPanel = hasSources(kind) && (current === "ratings" || current === "favorites" || current === "list");
  const fromCatalog = current === "award" || current === "curated";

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
    fromCatalog && catalogTitle
      ? catalogTitle
      : fromDiscography && artist
        ? (chain ? tChain : tCreate)("suggestedTitle.discography", { artist: artist.title })
        : (chain ? tChain : tCreate)("suggestedTitle.generic", { kind: tCreate(`kinds.${participantKind(entityType, instrument)}`) });
  const title = editedTitle ?? suggestion;
  const byHand = chain && order === "manual";
  const listed = !fromPanel && !fromDiscography;
  const sequence =
    byHand && !listed
      ? [...arranged.filter((id) => roster.has(id)), ...ids.filter((id) => !arranged.includes(id))]
      : entrySequence(ids, order === "random" ? "manual" : order, (id) => ratingKey(roster.get(id)?.score ?? null));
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
    setCatalogTitle(null);
    panel.setSource(next === "ratings" || next === "favorites" || next === "list" ? next : "manual");
  }

  /** Lo que cargó una fuente del catálogo: el tipo de la categoría o de la lista, los participantes y el nombre propuesto. */
  function loadCatalog({ entityType: type, entrants: loaded, title: proposed }: LoadedSource) {
    setKind(type);
    setInstrument(null);
    setKept(null);
    setCatalogTitle(proposed);
    setManual(loaded.slice(0, BRACKET_MAX_SIZE).map(fromDetails));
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
    setCatalogTitle(null);
    setSourceKey(sourceKey + 1);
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
      const created = await createBracket({ title: title.trim(), entityType, ...(musicians && instrument ? { instrument } : {}), layout, ...(chain ? { entryOrder: order } : {}), source: { type: "picked", targetIds: byHand ? sequence : ids }, ...(official ? { official: true } : {}) });
      router.push(`/me/cards/${created.id}`);
    } catch (reason) {
      setError(reason);
      setPending(false);
    }
  }

  const limits = { min: minSize, max: BRACKET_MAX_SIZE };
  const entrantsHelp = chain ? "winnerStays" : musicians ? (layout === "groups" ? "musicianGroups" : "musician") : layout === "groups" ? "groups" : "bracket";
  const entrantsField = {
    label: t("entrants"),
    help: t(`entrantsHelp.${entrantsHelp}`, limits),
    name: "entrants" as const,
    aside: fromDiscography ? t("pickedOf", { count: ids.length, total: discography.entrants.length }) : ids.length > 0 ? t("picked", { count: ids.length }) : null,
  };

  return (
    <GameCreateLayout
      kind={game}
      copy={official ? "officialBracket" : game}
      title={title}
      onTitle={setEditedTitle}
      status={status}
      statusText={t(`status.${status.message}`, status.values ?? {})}
      visibilityHelp={t(`visibilityHelp.${official ? "officialBracket" : game}`)}
      pending={pending}
      error={error}
      onSubmit={submit}
      preview={
        chain ? (
          <EntryPreview sequence={order === "random" ? null : sequence} roster={roster} />
        ) : layout === "groups" ? (
          <GroupsPreview groups={previewGroups(seeds)} roster={roster} />
        ) : (
          <BracketPreview rounds={previewRounds(seeds)} roster={roster} />
        )
      }
    >
      {canPublishOfficial ? (
        <GameField label={t("publishAs")} help={t("publishAsHelp")}>
          <Choice options={(["self", "official"] as const).map((value) => ({ value, label: t(`publishAsOptions.${value}`) }))} value={official ? "official" : "self"} onChange={(value) => chooseOfficial(value === "official")} />
        </GameField>
      ) : null}

      <GameField label={t("type")}>
        <Choice options={KINDS.filter((value) => !chain || value !== "musician").map((value) => ({ value, label: t(`types.${value}`) }))} value={kind} onChange={chooseKind} />
      </GameField>

      {musicians ? (
        <GameField label={t("instrument")} help={t("instrumentHelp")} name="instrument">
          <Choice options={INSTRUMENTS.map((value) => ({ value, label: tCreate(`musicians.instruments.${value}`) }))} value={instrument} onChange={setInstrument} />
        </GameField>
      ) : null}

      {options.length > 0 ? (
        <GameField label={t("source")}>
          <Choice options={options.map((value) => ({ value, label: t(`sources.${value}`) }))} value={current} onChange={chooseSource} />
        </GameField>
      ) : null}

      {current === "award" ? (
        <GameField label={t("catalog.fromAward")} help={t("catalog.fromAwardHelp")}>
          <AwardSource key={sourceKey} awardNames={awardNames} onLoad={loadCatalog} />
        </GameField>
      ) : null}

      {current === "curated" ? (
        <GameField label={t("catalog.fromList")} help={t("catalog.fromListHelp")}>
          <ListSource key={entityType} entityType={entityType} onLoad={loadCatalog} />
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
            <PickedEntrants entrants={picks} ordered={musicians || byHand} onChange={setManual} />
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

      {chain ? (
        <GameField label={t("order")} help={t("orderHelp")}>
          <Choice options={ENTRY_ORDERS.map((value) => ({ value, label: t(`orders.${value}`) }))} value={order} onChange={setOrder} />
          {byHand && !listed ? (
            <PickedEntrants entrants={sequence.map((id) => roster.get(id)!)} ordered removable={false} onChange={(next) => setArranged(next.map((entrant) => entrant.id))} />
          ) : null}
        </GameField>
      ) : (
        <GameField label={t("layout")} help={t("layoutHelp")}>
          <Choice options={(["knockout", "groups"] as const).map((value) => ({ value, label: t(`layouts.${value}`) }))} value={knockoutLayout} onChange={setLayout} />
        </GameField>
      )}
    </GameCreateLayout>
  );
}
