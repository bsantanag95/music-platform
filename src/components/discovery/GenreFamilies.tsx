import type { CSSProperties } from "react";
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

export interface SoundEntry extends FamilyLink {
  /** Artista que lo representa; `null` = tarjeta plana. */
  portrait: ArtistPortrait | null;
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
 * Reparte las familias por eje (openspec: split-genres-sound-and-scenes-phase2): los sonidos, todos con foto;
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

interface GenreFamiliesProps {
  heading: string;
  description?: string;
  labels: {
    sounds: string;
    scenes: string;
    scenesDescription: string;
    moreScenes: string;
    other: string;
  };
  sounds: SoundEntry[];
  scenes: SceneEntry[];
  moreScenes: FamilyLink[];
  other: FamilyLink[];
}

/** Cuántas tarjetas lleva cada fila del muro; si hay más sonidos, siguen filas como la última. */
const WALL_ROWS = [4, 5, 6];

/** Reparto de los 60 carriles de la fila: en las dos primeras, unas tarjetas más anchas que otras; las demás filas, iguales. */
const ROW_WEIGHTS = [
  [20, 15, 13, 12],
  [13, 11, 13, 11, 12],
];

/**
 * Filas del muro para cualquier número de sonidos (D6), en su orden. Una fila nunca queda con una sola tarjeta: la última de la fila
 * anterior baja con ella.
 */
export function wallRows(count: number): number[] {
  const rows: number[] = [];
  for (let left = count; left > 0; left -= rows.at(-1)!) rows.push(Math.min(left, WALL_ROWS[rows.length] ?? WALL_ROWS.at(-1)!));
  if (rows.length > 1 && rows.at(-1) === 1) {
    rows[rows.length - 2]! -= 1;
    rows[rows.length - 1] = 2;
  }
  return rows;
}

/** Carriles de cada tarjeta de una fila: suman siempre 60, también cuando la fila tiene menos tarjetas que las previstas. */
export function rowSpans(row: number, length: number): number[] {
  const weights = Array.from({ length }, (_, i) => ROW_WEIGHTS[row]?.[i] ?? 10);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let sum = 0;
  let end = 0;
  return weights.map((weight) => {
    const start = end;
    sum += weight;
    end = Math.round((sum * 60) / total);
    return end - start;
  });
}

const PHOTO = "object-cover brightness-[.94] saturate-[.82] transition-[filter,scale] duration-300 group-hover:brightness-100 group-hover:saturate-100";

/** Foto decorativa: lo que la rodea ya nombra a la familia, y el artista está en los créditos. */
function Portrait({ portrait, sizes, className = "" }: { portrait: ArtistPortrait; sizes: string; className?: string }) {
  return <AppImage src={portrait.photoUrl} alt="" fill sizes={sizes} className={`${PHOTO} ${className}`} style={{ objectPosition: portrait.focus ?? "50% 22%" }} />;
}

/** Alto de la tarjeta y tamaño del nombre según su fila (tres tamaños) en teléfono, tableta y escritorio. */
const ROW_STYLES = [
  { tile: "h-28 md:h-[13rem] lg:h-[17rem]", name: "text-lg md:text-2xl lg:text-3xl" },
  { tile: "h-28 md:h-40 lg:h-[12.5rem]", name: "text-lg lg:text-2xl" },
  { tile: "h-24 md:h-32 lg:h-40", name: "text-[1.0625rem] md:text-[0.9375rem] lg:text-[1.0625rem] xl:text-xl" },
];
const LEAD_STYLE = { tile: "h-44 md:h-[13rem] lg:h-[17rem]", name: "text-3xl md:text-2xl lg:text-3xl" };

function SoundTile({ sound, tile, name }: { sound: SoundEntry; tile: string; name: string }) {
  return (
    <Link
      href={sound.href}
      className={`group relative isolate block overflow-hidden rounded-lg bg-ink-surface ${sound.portrait ? "" : "border border-ink-border"} ${tile}`}
    >
      {sound.portrait ? (
        <>
          <Portrait portrait={sound.portrait} sizes="(min-width: 1024px) 26rem, (min-width: 768px) 17rem, 50vw" className="-z-10 motion-safe:group-hover:scale-[1.025]" />
          {/* Velo bajo el nombre: garantiza su contraste sobre cualquier foto. */}
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-2/3 bg-gradient-to-t from-ink via-ink/60 to-transparent" />
        </>
      ) : null}
      <span
        className={`absolute inset-x-0 bottom-0 text-balance p-3 font-display font-bold leading-[1.1] tracking-[-0.015em] text-paper transition-colors group-hover:text-amber group-focus-visible:text-amber lg:p-4 ${name}`}
      >
        {sound.label}
      </span>
    </Link>
  );
}

/**
 * Muro de sonidos: una sola lista que en el teléfono va en dos columnas (la primera a todo el ancho) y desde tableta en filas de tamaño
 * decreciente.
 */
function SoundWall({ sounds }: { sounds: SoundEntry[] }) {
  const places = wallRows(sounds.length).flatMap((length, row) => rowSpans(row, length).map((span) => ({ row, span })));
  return (
    <ul aria-labelledby="explore-sounds-heading" className="grid grid-cols-2 gap-2 md:grid-cols-[repeat(60,minmax(0,1fr))] lg:gap-2.5">
      {sounds.map((sound, i) => {
        const { row, span } = places[i]!;
        // En el teléfono, la primera ocupa el ancho; también la última si quedara sola.
        const wide = i === 0 || (i === sounds.length - 1 && i % 2 === 1);
        const style = i === 0 ? LEAD_STYLE : ROW_STYLES[Math.min(row, ROW_STYLES.length - 1)]!;
        return (
          <li key={sound.key} className={`min-w-0 md:col-[span_var(--span)] ${wide ? "max-md:col-span-2" : ""}`} style={{ "--span": span } as CSSProperties}>
            <SoundTile sound={sound} {...style} />
          </li>
        );
      })}
    </ul>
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

const BLOCK_HEADING = "font-display text-2xl font-bold leading-tight tracking-tight text-paper";

/**
 * Sección Géneros de `/explore` en dos preguntas (ADR 0097; openspec: redesign-explore-genre-portraits): cómo suena la música —un muro con
 * la foto de un artista por sonido— y de qué lugar o cultura es —hasta cuatro escenas con las fotos de sus artistas y un índice—; al final,
 * las otras formas y los créditos de las fotos, que su licencia exige. Sin cifras en ningún
 * bloque (visual-genre-families: el conteo dice qué se ha explorado, no cuánto pesa la familia). Servidor: no hay nada que desplegar.
 */
export function GenreFamilies({ heading, description, labels, sounds, scenes, moreScenes, other }: GenreFamiliesProps) {
  if (sounds.length + scenes.length + other.length === 0) return null;
  return (
    <section id="generos" aria-labelledby="explore-genres-heading" className="flex w-full flex-col gap-10">
      <SectionHeading id="explore-genres-heading" title={heading} description={description} />
      {sounds.length > 0 ? (
        <div className="flex flex-col gap-4">
          <h3 id="explore-sounds-heading" className={BLOCK_HEADING}>
            {labels.sounds}
          </h3>
          <SoundWall sounds={sounds} />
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
          <ul aria-labelledby="explore-scenes-heading" className="grid grid-cols-2 gap-x-3 gap-y-5 md:gap-x-5 lg:grid-cols-4">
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
      <PhotoCredits collapsed sides={[...sounds.flatMap((sound) => sound.portrait ?? []), ...scenes.flatMap((scene) => scene.portraits)]} />
    </section>
  );
}
