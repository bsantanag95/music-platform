import { Link } from "@/i18n/navigation";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PhotoCredits } from "@/components/duels/PhotoCredits";
import { AppImage } from "@/components/ui/AppImage";
import type { ArtistPortrait } from "@/services/discovery/family-portraits";

export interface FamilyLink {
  key: string;
  label: string;
  href: string;
}

export interface SceneEntry extends FamilyLink {
  /** Hasta tres fotos de sus artistas; vacío = solo texto. */
  portraits: ArtistPortrait[];
  /** Artistas que la representan; vacío = solo el nombre. */
  artists: string[];
  /** Sus géneros principales. */
  genres: string[];
}

/** Cuántas escenas llevan artistas y géneros; las demás, a su índice. */
export const DETAILED_SCENES = 4;

export interface FamilyBlocks<T> {
  sounds: T[];
  scenes: T[];
  moreScenes: T[];
  other: T[];
}

/**
 * Reparte las familias por eje (openspec: split-genres-sound-and-scenes-phase2): los sonidos, que van al cruce de la portada;
 * las cuatro escenas con más artistas con detalle y las demás en el suyo; las otras formas, aparte. Las familias llegan en el orden
 * de la taxonomía y cada grupo lo conserva: el número de artistas elige qué escenas van con detalle, no su lugar.
 */
export function splitFamilies<T extends { axis: "sound" | "scene" | "other"; sceneArtists: number | null }>(families: T[]): FamilyBlocks<T> {
  const sounds = families.filter((family) => family.axis === "sound");
  const scenes = families.filter((family) => family.axis === "scene");
  // `sort` es estable: a igual número de artistas gana la taxonomía.
  const detailed = new Set([...scenes].sort((a, b) => (b.sceneArtists ?? 0) - (a.sceneArtists ?? 0)).slice(0, DETAILED_SCENES));
  return {
    sounds,
    scenes: scenes.filter((family) => detailed.has(family)),
    moreScenes: scenes.filter((family) => !detailed.has(family)),
    other: families.filter((family) => family.axis === "other"),
  };
}

interface GenreScenesProps {
  heading: string;
  description?: string;
  labels: { moreScenes: string; other: string };
  scenes: SceneEntry[];
  moreScenes: FamilyLink[];
  other: FamilyLink[];
}

const PHOTO = "object-cover brightness-[.94] saturate-[.82] transition-[filter,scale] duration-300 group-hover:brightness-100 group-hover:saturate-100";

/** Foto decorativa: lo que la rodea ya nombra a la familia, y el artista está en los créditos. */
function Portrait({ portrait, sizes, className = "" }: { portrait: ArtistPortrait; sizes: string; className?: string }) {
  return <AppImage src={portrait.photoUrl} alt="" fill sizes={sizes} className={`${PHOTO} ${className}`} style={{ objectPosition: portrait.focus ?? "50% 22%" }} />;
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
    <div className="group relative h-full">
      {scene.portraits.length > 0 ? (
        <div className="mb-3 flex h-[7.25rem] gap-[3px] overflow-hidden rounded-lg md:h-[11.875rem]">
          {scene.portraits.map((portrait, i) => (
            // La primera, más ancha; en el teléfono caben dos.
            <div key={portrait.id} className={`relative min-w-0 basis-0 ${i === 0 ? "grow-[1.7]" : "grow"} ${i === 2 ? "max-md:hidden" : ""}`}>
              <Portrait portrait={portrait} sizes="(min-width: 768px) 12rem, 30vw" />
            </div>
          ))}
        </div>
      ) : null}
      <Link
        href={scene.href}
        className="block text-balance font-display text-lg font-bold leading-[1.12] tracking-[-0.02em] text-paper transition-colors after:absolute after:inset-0 focus-visible:text-amber group-hover:text-amber md:text-2xl"
      >
        {scene.label}
      </Link>
      {scene.artists.length > 0 ? <p className="mt-1.5 font-body text-[0.9375rem] leading-snug text-paper">{scene.artists.join(", ")}</p> : null}
      {scene.genres.length > 0 ? <p className="mt-0.5 font-body text-[0.9375rem] leading-snug text-paper-muted">{scene.genres.join(", ")}</p> : null}
    </div>
  );
}

/**
 * Sección Escenas de `/explore` (ADR 0097; openspec: redesign-explore-cross-phase1): de qué lugar o cultura es la música —hasta cuatro
 * escenas con las fotos de sus artistas y un índice con las demás—, las otras formas al final y los créditos de las fotos, que su licencia
 * exige. Sin cifras (visual-genre-families: el conteo dice qué se ha explorado, no cuánto pesa la familia). Los sonidos van en el cruce.
 */
export function GenreScenes({ heading, description, labels, scenes, moreScenes, other }: GenreScenesProps) {
  if (scenes.length + other.length === 0) return null;
  return (
    <section id="escenas" aria-labelledby="explore-scenes-heading" className="flex w-full flex-col gap-5">
      <SectionHeading id="explore-scenes-heading" title={heading} description={scenes.length > 0 ? description : undefined} />
      {scenes.length > 0 ? (
        <>
          <ul aria-labelledby="explore-scenes-heading" className="grid grid-cols-2 gap-x-3 gap-y-5 md:gap-x-5 lg:grid-cols-4">
            {scenes.map((scene) => (
              <li key={scene.key}>
                <SceneTile scene={scene} />
              </li>
            ))}
          </ul>
          <FamilyIndex label={labels.moreScenes} families={moreScenes} />
        </>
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
      <PhotoCredits collapsed sides={scenes.flatMap((scene) => scene.portraits)} />
    </section>
  );
}
