// Familias de géneros (openspec: add-genre-taxonomy, design D5; split-genres-sound-and-scenes-phase1, ADR 0097). Módulo puro: lo
// usan el script que genera la taxonomía (`scripts/build-genre-taxonomy.ts`), las lecturas y los tests. Las familias son vocabulario
// del producto; la migración 0130 deja las mismas 30 filas en `genre_family` y sus nombres viven en `messages/*/catalog.json`.
//
// Cada familia responde a una sola pregunta, su eje: cómo suena la música (`sound`), de qué lugar o cultura es (`scene`) u otra
// forma que no es ni lo uno ni lo otro (`other`). El orden importa: al ir primero el sonido, la primera familia de un género lo es.

export const GENRE_FAMILIES = [
  { key: "rock", axis: "sound" },
  { key: "metal", axis: "sound" },
  { key: "punk", axis: "sound" },
  { key: "pop", axis: "sound" },
  { key: "electronic", axis: "sound" },
  { key: "hip-hop", axis: "sound" },
  { key: "rnb", axis: "sound" },
  { key: "jazz", axis: "sound" },
  { key: "blues", axis: "sound" },
  { key: "folk", axis: "sound" },
  { key: "country", axis: "sound" },
  { key: "classical", axis: "sound" },
  { key: "experimental", axis: "sound" },
  { key: "ambient", axis: "sound" },
  { key: "reggae", axis: "sound" },
  { key: "korean", axis: "scene" },
  { key: "japanese", axis: "scene" },
  { key: "chinese", axis: "scene" },
  { key: "latin", axis: "scene" },
  { key: "brazilian", axis: "scene" },
  { key: "caribbean", axis: "scene" },
  { key: "african", axis: "scene" },
  { key: "middle-eastern", axis: "scene" },
  { key: "south-asian", axis: "scene" },
  { key: "southeast-asian", axis: "scene" },
  { key: "iberian", axis: "scene" },
  { key: "european", axis: "scene" },
  { key: "pacific", axis: "scene" },
  { key: "religious", axis: "other" },
  { key: "spoken", axis: "other" },
] as const;

export type FamilyKey = (typeof GENRE_FAMILIES)[number]["key"];
export type FamilyAxis = (typeof GENRE_FAMILIES)[number]["axis"];
export type SceneKey = Extract<(typeof GENRE_FAMILIES)[number], { axis: "scene" }>["key"];
/** Familias que decide la regla del sonido (raíces, asignaciones y fusión): todas menos las escenas. */
export type NonSceneKey = Exclude<FamilyKey, SceneKey>;

export const FAMILY_KEYS: readonly FamilyKey[] = GENRE_FAMILIES.map((f) => f.key);

export function isFamilyKey(value: string): value is FamilyKey {
  return (FAMILY_KEYS as readonly string[]).includes(value);
}

export function isSceneKey(value: string): value is SceneKey {
  return GENRE_FAMILIES.some((f) => f.axis === "scene" && f.key === value);
}

/** Título de cada grupo en `catalog.explore.genreBlocks`. */
export const AXIS_LABEL_KEY = { sound: "sounds", scene: "scenes", other: "other" } as const satisfies Record<FamilyAxis, string>;

/**
 * Reparte por eje cualquier lista de familias (openspec: split-genres-sound-and-scenes-phase3, D1): sonidos, escenas y otras formas, en
 * ese orden, sin grupos vacíos y conservando el orden recibido dentro de cada uno.
 */
export function groupFamiliesByAxis<T>(items: readonly T[], keyOf: (item: T) => FamilyKey): { axis: FamilyAxis; items: T[] }[] {
  const axisOf = new Map<FamilyKey, FamilyAxis>(GENRE_FAMILIES.map((f) => [f.key, f.axis]));
  return (["sound", "scene", "other"] as const)
    .map((axis) => ({ axis, items: items.filter((item) => axisOf.get(keyOf(item)) === axis) }))
    .filter((group) => group.items.length > 0);
}

/**
 * Familias a las que suma un género en un retrato de gusto (D3): todas, salvo que sea de una escena; entonces, de sus sonidos, solo el
 * primero. K-pop está en cuatro sonidos para que se encuentre por cualquiera, pero en una cresta serían cuatro barras diciendo lo mismo.
 */
export function tasteFamilies(families: readonly FamilyKey[]): FamilyKey[] {
  const ordered = GENRE_FAMILIES.filter((f) => families.includes(f.key));
  if (!ordered.some((f) => f.axis === "scene")) return ordered.map((f) => f.key);
  const mainSound = ordered.find((f) => f.axis === "sound");
  return ordered.filter((f) => f.axis !== "sound" || f === mainSound).map((f) => f.key);
}

/** Géneros de una escena, por nombre de MusicBrainz. */
export interface SceneCuration {
  /** El género y todos sus subgéneros son de la escena. */
  include: string[];
  /** Ni el género ni lo que solo cuelga de él son de la escena, aunque un ancestro lo sea. */
  except?: string[];
}

/**
 * Curaduría versionada (`data/genres/curation.ts`). Todas las claves son nombres de género de
 * MusicBrainz tal como figuran en el dump; el build falla si alguno no existe.
 */
export interface GenreCuration {
  /** Raíz del árbol "subgénero de" → familias de todo su subárbol. */
  roots: Record<string, NonSceneKey[]>;
  /**
   * Escenas: se suman después del sonido, sea cual sea la regla que lo decidió (p. ej. "trap latino", bajo hip hop, también es
   * Latina). Un género puede estar en varias.
   */
  scenes: Partial<Record<SceneKey, SceneCuration>>;
  /** Asignación explícita: gana sobre las reglas del árbol y la fusión (huérfanos y excepciones). No quita escenas. */
  overrides: Record<string, NonSceneKey[]>;
  /** Descriptores: no son estilos ni tienen familia (Instrumental, Navideña, Orquestal). */
  descriptors: string[];
  /** Ocultos: nunca se muestran ni cuentan. */
  hidden: string[];
  /**
   * Corrección editorial del nombre en español cuando la etiqueta de Wikidata enlazada por P8052
   * es de otro concepto (p. ej. "classical" → ítem "música culta"). No es traducción automática.
   */
  namesEs: Record<string, string>;
}

export type TaxonomyKind = "style" | "descriptor" | "hidden";

/** Nodo mínimo del grafo para calcular familias, identificado por nombre de MusicBrainz. */
export interface GenreNode {
  name: string;
  /** Nombres de los géneros de los que es subgénero. */
  parents: string[];
  /** Nombres de los géneros de los que es fusión. */
  fusionOf: string[];
}

export interface FamilyAssignment {
  kind: TaxonomyKind;
  /** Familias en el orden de `GENRE_FAMILIES`; vacío para descriptores, ocultos y estilos que ninguna regla alcanza. */
  families: FamilyKey[];
  /** Regla que decidió el sonido (para el reporte del build y los tests): `scene` = solo tiene escena; `none` = sin familia. */
  rule: "hidden" | "descriptor" | "override" | "tree" | "fusion" | "scene" | "none";
}

function sortFamilies(families: Iterable<FamilyKey>): FamilyKey[] {
  const set = new Set(families);
  return FAMILY_KEYS.filter((key) => set.has(key));
}

/**
 * Calcula clase y familias de cada género, en este orden: oculto/descriptor → asignación curada → raíces por "subgénero de"
 * (unión) → familias de los géneros de los que es "fusión de". A lo que resulte, que puede ser nada, se le suman las escenas. Un
 * género sin sonido ni escena queda sin familia: no hay una que haga de cajón (ADR 0097).
 */
export function assignFamilies(nodes: GenreNode[], curation: GenreCuration): Map<string, FamilyAssignment> {
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const hidden = new Set(curation.hidden);
  const descriptors = new Set(curation.descriptors);
  const sceneRules = (Object.entries(curation.scenes) as [SceneKey, SceneCuration][]).map(([key, rule]) => ({
    key,
    include: new Set(rule.include),
    except: new Set(rule.except),
  }));

  /** Escenas del género: sube por "subgénero de" hasta un incluido, sin atravesar los excluidos (tolera ciclos). */
  function scenesOf(name: string): SceneKey[] {
    return sceneRules
      .filter(({ include, except }) => {
        const seen = new Set<string>([name]);
        const stack = [name];
        while (stack.length > 0) {
          const current = stack.pop()!;
          if (include.has(current)) return true;
          if (except.has(current)) continue;
          for (const parent of byName.get(current)?.parents ?? []) {
            if (!seen.has(parent)) {
              seen.add(parent);
              stack.push(parent);
            }
          }
        }
        return false;
      })
      .map(({ key }) => key);
  }

  /** El propio género y todos sus ancestros por "subgénero de" (tolera ciclos). */
  function lineage(name: string): Set<string> {
    const seen = new Set<string>([name]);
    const stack = [name];
    while (stack.length > 0) {
      const current = stack.pop()!;
      for (const parent of byName.get(current)?.parents ?? []) {
        if (!seen.has(parent)) {
          seen.add(parent);
          stack.push(parent);
        }
      }
    }
    return seen;
  }

  /** Familias por árbol: las de las raíces mapeadas de la línea. */
  function treeFamilies(name: string): FamilyKey[] {
    const families: FamilyKey[] = [];
    for (const ancestor of lineage(name)) {
      const node = byName.get(ancestor);
      const isRoot = !node || node.parents.length === 0;
      if (isRoot) families.push(...(curation.roots[ancestor] ?? []));
    }
    return sortFamilies(families);
  }

  /** Familias "directas" de un componente de fusión: curadas o por árbol, sin volver a fusionar. */
  function componentFamilies(name: string): FamilyKey[] {
    if (hidden.has(name) || descriptors.has(name)) return [];
    return curation.overrides[name] ?? treeFamilies(name);
  }

  const result = new Map<string, FamilyAssignment>();
  for (const node of nodes) {
    const { name } = node;
    if (hidden.has(name)) {
      result.set(name, { kind: "hidden", families: [], rule: "hidden" });
      continue;
    }
    if (descriptors.has(name)) {
      result.set(name, { kind: "descriptor", families: [], rule: "descriptor" });
      continue;
    }
    const scenes = scenesOf(name);
    const style = (families: FamilyKey[], rule: FamilyAssignment["rule"]) =>
      result.set(name, { kind: "style", families: sortFamilies([...families, ...scenes]), rule });
    const override = curation.overrides[name];
    if (override) {
      style(override, "override");
      continue;
    }
    const tree = treeFamilies(name);
    if (tree.length > 0) {
      style(tree, "tree");
      continue;
    }
    const fusion = node.fusionOf.flatMap(componentFamilies);
    if (fusion.length > 0) style(fusion, "fusion");
    else style([], scenes.length > 0 ? "scene" : "none");
  }
  return result;
}

/**
 * Errores de una curaduría contra el grafo: nombres inexistentes (MusicBrainz renombró o borró un
 * género), raíces que dejaron de serlo y nombres repetidos entre descriptores y ocultos.
 */
export function validateCuration(nodes: GenreNode[], curation: GenreCuration): string[] {
  const byName = new Map(nodes.map((n) => [n.name, n]));
  const errors: string[] = [];
  const check = (section: string, name: string) => {
    if (!byName.has(name)) errors.push(`${section}: "${name}" no existe en MusicBrainz`);
  };
  for (const name of Object.keys(curation.roots)) {
    check("roots", name);
    const node = byName.get(name);
    if (node && node.parents.length > 0) errors.push(`roots: "${name}" ya no es raíz (subgénero de ${node.parents.join(", ")})`);
  }
  for (const [scene, rule] of Object.entries(curation.scenes)) {
    if (!isSceneKey(scene)) errors.push(`scenes: "${scene}" no es una escena`);
    for (const name of rule.include) check(`scenes.${scene}`, name);
    for (const name of rule.except ?? []) {
      check(`scenes.${scene}.except`, name);
      if (rule.include.includes(name)) errors.push(`scenes.${scene}: "${name}" está incluido y excluido a la vez`);
    }
  }
  for (const name of Object.keys(curation.overrides)) check("overrides", name);
  for (const [name, label] of Object.entries(curation.namesEs)) {
    check("namesEs", name);
    if (!label.trim()) errors.push(`namesEs: "${name}" tiene un nombre vacío`);
  }
  for (const name of curation.descriptors) check("descriptors", name);
  for (const name of curation.hidden) {
    check("hidden", name);
    if (curation.descriptors.includes(name)) errors.push(`"${name}" es descriptor y oculto a la vez`);
  }
  const familyLists = [
    ...Object.values(curation.roots),
    ...Object.values(curation.overrides),
  ];
  for (const list of familyLists) {
    for (const family of list) {
      if (!isFamilyKey(family)) errors.push(`familia desconocida "${family}"`);
      else if (isSceneKey(family)) errors.push(`la escena "${family}" va en scenes, no en roots ni overrides`);
    }
  }
  return errors;
}

/** Sonidos y escenas sin ningún género asignado (el build falla si hay alguno). */
export function emptyRequiredFamilies(assignments: Map<string, FamilyAssignment>): FamilyKey[] {
  const used = new Set<FamilyKey>();
  for (const a of assignments.values()) for (const f of a.families) used.add(f);
  return GENRE_FAMILIES.filter((f) => f.axis !== "other" && !used.has(f.key)).map((f) => f.key);
}
