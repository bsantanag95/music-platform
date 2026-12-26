import { Link } from "@/i18n/navigation";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { CoverMosaic } from "./CoverMosaic";

export interface FamilyLink {
  key: string;
  label: string;
  href: string;
}

export interface FamilyEntry extends FamilyLink {
  /** Hasta cuatro carátulas de discos de estudio de la familia; vacío = tarjeta plana. */
  covers: string[];
}

export interface SceneEntry extends FamilyLink {
  /** Artistas que la representan; vacío = solo el nombre. */
  artists: string[];
  /** Sus géneros principales. */
  genres: string[];
}

/** Cuántos sonidos van en grande; los demás, a su índice. */
export const BIG_FAMILIES = 6;

/** Cuántas escenas llevan artistas y géneros; las demás, a su índice. */
export const DETAILED_SCENES = 4;

export interface FamilyBlocks<T> {
  big: T[];
  sounds: T[];
  scenes: T[];
  moreScenes: T[];
  other: T[];
}

/**
 * Reparte las familias por eje (openspec: split-genres-sound-and-scenes-phase2): los seis primeros sonidos en grande y los demás en su
 * índice; las cuatro escenas con más artistas con detalle y las demás en el suyo; las otras formas, aparte. Las familias llegan en el orden
 * de la taxonomía y cada grupo lo conserva: el número de artistas elige qué escenas van con detalle, no su lugar.
 */
export function splitFamilies<T extends { axis: "sound" | "scene" | "other"; sceneArtists: number | null }>(families: T[]): FamilyBlocks<T> {
  const sounds = families.filter((family) => family.axis === "sound");
  const scenes = families.filter((family) => family.axis === "scene");
  // `sort` es estable: a igual número de artistas gana la taxonomía.
  const detailed = new Set([...scenes].sort((a, b) => (b.sceneArtists ?? 0) - (a.sceneArtists ?? 0)).slice(0, DETAILED_SCENES));
  return {
    big: sounds.slice(0, BIG_FAMILIES),
    sounds: sounds.slice(BIG_FAMILIES),
    scenes: scenes.filter((family) => detailed.has(family)),
    moreScenes: scenes.filter((family) => !detailed.has(family)),
    other: families.filter((family) => family.axis === "other"),
  };
}

interface GenreFamiliesProps {
  heading: string;
  description?: string;
  labels: {
    sounds: string;
    moreSounds: string;
    scenes: string;
    scenesDescription: string;
    moreScenes: string;
    other: string;
  };
  big: FamilyEntry[];
  sounds: FamilyLink[];
  scenes: SceneEntry[];
  moreScenes: FamilyLink[];
  other: FamilyLink[];
}

function BigTile({ family }: { family: FamilyEntry }) {
  const covers = family.covers.slice(0, 4);
  return (
    <Link
      href={family.href}
      className="group relative isolate block aspect-[4/3] overflow-hidden rounded-lg border border-ink-border bg-ink-surface transition-colors hover:border-amber focus-visible:border-amber"
    >
      {covers.length > 0 ? (
        <>
          {/* Las carátulas son decorativas: el enlace se nombra con la familia. */}
          <CoverMosaic covers={covers} className="absolute inset-0 -z-10 grid" />
          {/* Velo bajo el nombre: garantiza su contraste sobre cualquier carátula. */}
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-3/5 bg-gradient-to-t from-ink via-ink/70 to-transparent" />
        </>
      ) : null}
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3 sm:p-4">
        <span className="font-display text-xl font-bold leading-tight tracking-[-0.01em] text-paper">{family.label}</span>
        <span
          aria-hidden="true"
          className="text-amber opacity-0 transition-[opacity,transform] duration-150 group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          →
        </span>
      </span>
    </Link>
  );
}

/** Índice tipográfico de un bloque: solo nombres, en columnas, siempre visible. */
function FamilyIndex({ label, families }: { label: string; families: FamilyLink[] }) {
  if (families.length === 0) return null;
  return (
    <ul aria-label={label} className="columns-2 gap-x-6 sm:columns-3 lg:gap-x-8">
      {families.map((family) => (
        <li key={family.key} className="break-inside-avoid">
          <Link
            href={family.href}
            className="group flex min-h-11 items-center justify-between gap-3 border-b border-ink-border py-2 font-display text-[1.0625rem] text-paper transition-colors hover:text-amber focus-visible:text-amber"
          >
            <span className="min-w-0">{family.label}</span>
            <span aria-hidden="true" className="text-amber opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
              →
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Escena con detalle. El enlace es el nombre y su área cubre la tarjeta: los artistas y géneros quedan fuera de su nombre accesible. */
function SceneTile({ scene }: { scene: SceneEntry }) {
  return (
    <div className="group relative h-full border-t border-ink-border pb-5 pt-4">
      <Link
        href={scene.href}
        className="block text-balance font-display text-[clamp(1.5rem,2.2vw,2rem)] font-bold leading-[1.1] tracking-[-0.02em] text-paper transition-colors after:absolute after:inset-0 focus-visible:text-amber group-hover:text-amber"
      >
        {scene.label}
      </Link>
      {scene.artists.length > 0 ? <p className="mt-2.5 font-body text-[0.9375rem] leading-snug text-paper">{scene.artists.join(", ")}</p> : null}
      {scene.genres.length > 0 ? <p className="mt-1 font-body text-[0.9375rem] leading-snug text-paper-muted">{scene.genres.join(", ")}</p> : null}
    </div>
  );
}

const BLOCK_HEADING = "font-display text-2xl font-bold leading-tight tracking-tight text-paper";

/**
 * Sección Géneros de `/explore` en dos preguntas (ADR 0097): cómo suena la música —seis tarjetas con carátulas y un índice— y de qué
 * lugar o cultura es —hasta cuatro escenas con sus artistas y géneros y un índice—; al final, las otras formas. Sin cifras en ningún
 * bloque (visual-genre-families: el conteo dice qué se ha explorado, no cuánto pesa la familia). Servidor: no hay nada que desplegar.
 */
export function GenreFamilies({ heading, description, labels, big, sounds, scenes, moreScenes, other }: GenreFamiliesProps) {
  if (big.length + scenes.length + other.length === 0) return null;
  return (
    <section id="generos" aria-labelledby="explore-genres-heading" className="flex w-full flex-col gap-10">
      <SectionHeading id="explore-genres-heading" title={heading} description={description} />
      {big.length > 0 ? (
        <div className="flex flex-col gap-4">
          <h3 id="explore-sounds-heading" className={BLOCK_HEADING}>
            {labels.sounds}
          </h3>
          <ul aria-labelledby="explore-sounds-heading" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {big.map((family) => (
              <li key={family.key}>
                <BigTile family={family} />
              </li>
            ))}
          </ul>
          <FamilyIndex label={labels.moreSounds} families={sounds} />
        </div>
      ) : null}
      {scenes.length > 0 ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline gap-x-3.5 gap-y-1">
            <h3 id="explore-scenes-heading" className={BLOCK_HEADING}>
              {labels.scenes}
            </h3>
            <p className="font-body text-[0.9375rem] text-paper-muted">{labels.scenesDescription}</p>
          </div>
          <ul aria-labelledby="explore-scenes-heading" className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-4">
            {scenes.map((scene) => (
              <li key={scene.key}>
                <SceneTile scene={scene} />
              </li>
            ))}
          </ul>
          <FamilyIndex label={labels.moreScenes} families={moreScenes} />
        </div>
      ) : null}
      {other.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-5 border-t border-ink-border pt-3 font-body text-[0.9375rem]">
          <h3 id="explore-other-forms-heading" className="text-paper-muted">
            {labels.other}
          </h3>
          <ul aria-labelledby="explore-other-forms-heading" className="flex flex-wrap gap-x-5">
            {other.map((family) => (
              <li key={family.key}>
                <Link
                  href={family.href}
                  className="inline-flex min-h-11 items-center text-paper underline decoration-ink-border underline-offset-4 transition-colors hover:text-amber focus-visible:text-amber"
                >
                  {family.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
