// Datos, textos, reglas y estado de los formularios. Cada página fija V (a|b|c).
// ?f=cuadro|vivo|liga · &n=elegidos de ejemplo · &k=tipo · &l=groups · &d=divisiones · &step=1..3 (B) · &shot=1 (sin barra)
const Q = new URLSearchParams(location.search), V = window.V, SHOT = Q.has("shot"), F = Q.get("f") ?? "cuadro";
const IMG = "../tournaments-2026-12/img/", COV = "../artist-community-2026-12/covers/";
const ART = ["Mötley Crüe", "Ratt", "Def Leppard", "Poison", "Guns N’ Roses", "Bon Jovi", "Dokken", "L.A. Guns", "Europe", "KIX", "Radiohead", "Tame Impala", "Lorde", "Taylor Swift", "Dua Lipa", "Chappell Roan", "Sabrina Carpenter", "Fiona Apple", "Kendrick Lamar", "Killer Mike"];
const disc = (k, artist) => DISCS[k].map((d) => ({ id: d.t, sub: `${artist} · ${d.y}`, img: COV + d.c, score: d.score ?? 0, ep: d.ep }));
const MOT = disc("motley", "Mötley Crüe").filter((d) => !d.ep), SAB = disc("sabrina", "Sabrina Carpenter");
const MUS = [["Slash", "Guns N’ Roses"], ["Mick Mars", "Mötley Crüe"], ["John 5", "Mötley Crüe · Filter"], ["Izzy Stradlin", "Guns N’ Roses"], ["Buckethead", "Guns N’ Roses"], ["Jake E. Lee", "Ratt · Dio"], ["Richie Kotzen", "Poison"], ["Robin Finck", "Nine Inch Nails"], ["Tracii Guns", "L.A. Guns"], ["Gilby Clarke", "Guns N’ Roses"]].map(([id, sub]) => ({ id, sub }));
const SONGS = [["Home Sweet Home", 2], ["Dr. Feelgood", 5], ["Kickstart My Heart", 5], ["Live Wire", 0], ["Looks That Kill", 1], ["Girls, Girls, Girls", 3], ["Wild Side", 3], ["Shout at the Devil", 1]].map(([id, c]) => ({ id, sub: "Mötley Crüe", img: COV + `m${c}.webp` }));
const POOL = { artist: ART.map((id) => ({ id, sub: "", img: IMG + PH[id].f })), musician: MUS, disc: [...MOT, ...SAB], song: SONGS };
const KINDS = { artist: "Artistas", musician: "Músicos", disc: "Discos", song: "Canciones" };
const ONE = { artist: "un artista", musician: "un músico", disc: "un disco", song: "una canción" };
const DIV = ["Primera", "Segunda", "Tercera", "Cuarta"];

const FLOW = {
  cuadro: { h: "Crea un cuadro", lead: "Tú eliges quién gana cada cruce.", go: "Crear y jugar", kinds: ["artist", "musician", "disc", "song"], min: 4, where: ["Torneos", "Cuadros"], how: "<b>Cómo funciona</b><p>Eliges los participantes, se arma el cuadro y decides ganador cruce a cruce hasta el campeón.</p>" },
  vivo: { h: "Crea un torneo en vivo", lead: "Todos votan los mismos cruces a la vez.", go: "Publicar torneo", kinds: ["artist", "disc", "song"], min: 4, where: ["Torneos", "En vivo"], how: "<b>Cómo funciona</b><p>Cada ronda queda abierta el tiempo que elijas. Al cerrar, avanzan los más votados, hasta el campeón.</p>" },
  liga: { h: "Crea una liga", lead: "Todos contra todos, y vota la comunidad.", go: "Publicar liga", kinds: ["artist", "disc", "song"], min: 4, where: ["Torneos", "Ligas"], how: "<b>Cómo funciona</b><p>Cada jornada abre sola con un duelo por participante. Los votos arman la tabla de la temporada.</p>" },
}[F];

const HELP = {
  how: FLOW.how,
  formato: "<b>Eliminación</b><p>El que pierde queda fuera.</p><p><b>Grupos</b>Grupos de 4, todos contra todos. Pasan los dos primeros de cada uno. Desde 8 participantes.</p>",
  instrumento: "<p>Se enfrentan por cómo lo tocan. Después de crearlo no se puede cambiar.</p>",
  part_cuadro: "<p>Entre 4 y 64. Si no llenan el cuadro, los mejor valorados pasan directo a la segunda ronda.</p>",
  part_musician: "<p>Entre 4 y 64. El orden cuenta: el primero es el favorito, y si faltan para llenar el cuadro, los primeros pasan directo.</p>",
  part_vivo: "<p>Deben ser 4, 8, 16, 32 o 64.</p><p>El orden cuenta: los primeros son los favoritos y se cruzan lo más tarde posible.</p>",
  part_liga: "<p>Entre 4 y 20 por división.</p>",
  ronda: "<p>Al cerrar cada ronda avanzan los más votados. Si empatan, decide su enfrentamiento directo; después, la nota media y el orden.</p>",
  empieza: "<p>Puedes programarlo hasta con 14 días de anticipación. Empieza solo.</p>",
  jornada: "<p>En cada jornada todos se enfrentan a un rival distinto. Al cerrar, se abre la siguiente.</p>",
  div: "<p>Con dos o más divisiones, al terminar la temporada los primeros suben y los últimos bajan.</p>",
  plazas: "<p>Cuántos suben y cuántos bajan de cada división al terminar la temporada.</p>",
  priv: "<p>Nadie más lo ve hasta que lo publiques. Elegir ganadores no cambia tus notas ni vota en enfrentamientos.</p>",
  pub_vivo: "<p>Cualquiera puede verlo y votar. Solo puedes tener un torneo en vivo en curso.</p>",
  pub_liga: "<p>Cualquiera puede verla y votar. Puedes tener hasta 3 ligas en curso.</p>",
};

const S = { kind: Q.get("k") ?? (F === "cuadro" ? "disc" : "artist"), inst: "Guitarra", layout: Q.get("l") ?? "knockout", source: "discography", artist: null, picked: [], off: new Set(), q: "", name: null, round: "1 día", start: "Ahora", when: "2026-12-20T20:00", cad: "Semanal", div: +(Q.get("d") ?? 1), act: 0, spots: 1, step: +(Q.get("step") ?? 1), done: false, last: null };
const N0 = +(Q.get("n") ?? 0);
const usesDisco = () => F === "cuadro" && ["disc", "song"].includes(S.kind) && S.source === "discography";
const discoPool = () => S.kind === "song" ? SONGS : (S.artist === "Sabrina Carpenter" ? SAB : MOT);
if (N0) {
  if (usesDisco()) { S.artist = "Mötley Crüe"; S.off = new Set(discoPool().slice(N0).map((d) => d.id)); }
  else S.picked = POOL[S.kind].slice(0, N0).map((x, i) => ({ ...x, d: i % S.div }));
}
const chosen = () => usesDisco() ? (S.artist ? discoPool().filter((d) => !S.off.has(d.id)).sort((a, b) => (b.score ?? 0) - (a.score ?? 0)) : []) : S.picked;
const inDivision = (i) => S.picked.filter((p) => (p.d ?? 0) === i);
const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;

// Fechas de las rondas, desde un «hoy» fijo.
const days = () => ({ "1 hora": 1 / 24, "1 día": 1, "3 días": 3 })[S.round];
const base = () => (S.start === "Ahora" ? new Date("2026-12-18T14:00") : new Date(S.when));
const closeOf = (r) => new Date(+base() + r * days() * 864e5);
const fmt = (d) => (days() < 1 ? d.toTimeString().slice(0, 5) : d.toLocaleDateString("es", { weekday: "short", day: "numeric" }).replace(",", ""));

/** Lo único que hay que leer para saber qué falta. */
function status() {
  const n = chosen().length, min = F === "cuadro" && S.layout === "groups" ? 8 : FLOW.min;
  if (F === "liga") {
    const need = S.div > 1 ? Math.max(4, S.spots * 2 + 1) : 4; // Con plazas, más del doble por división (validateLeagueShape).
    const i = Array.from({ length: S.div }, (_, k) => inDivision(k).length).findIndex((c) => c < need);
    if (i < 0) return { ok: true, t: "Lista para empezar" };
    const miss = need - inDivision(i).length;
    return { ok: false, t: `${miss === 1 ? "Falta" : "Faltan"} ${miss} ${S.div > 1 ? `en ${DIV[i]}` : miss === 1 ? "participante" : "participantes"}` };
  }
  if (!n && usesDisco()) return { ok: false, t: "Elige un artista" };
  if (n < min) return { ok: false, t: min - n === 1 ? "Falta 1 participante" : `Faltan ${min - n} participantes` };
  const size = [4, 8, 16, 32, 64].find((s) => s >= n);
  if (F === "vivo") {
    if (size !== n) return { ok: false, t: `Agrega ${size - n} para llegar a ${size}, o quita ${n - size / 2} para ${size / 2}` };
    return { ok: true, t: `${Math.log2(n)} rondas, termina ${days() < 1 ? "a las " : "el "}${fmt(closeOf(Math.log2(n)))}` };
  }
  if (S.layout === "groups") {
    const fit = [64, 32, 16, 8].find((s) => s <= n);
    return { ok: true, t: fit === n ? `${n / 4} grupos de 4` : `${fit / 4} grupos de 4; ${pl(n - fit, "queda fuera", "quedan fuera")}` };
  }
  return { ok: true, t: size === n ? `Cuadro de ${size}, completo` : `Cuadro de ${size}: ${pl(size - n, "pasa directo", "pasan directo")}` };
}
const suggested = () => F === "cuadro" ? (usesDisco() ? (S.artist ? `${KINDS[S.kind]} de ${S.artist}` : `Mi cuadro de ${KINDS[S.kind].toLowerCase()}`) : S.kind === "musician" ? "Mis guitarristas" : `Mi cuadro de ${KINDS[S.kind].toLowerCase()}`) : F === "vivo" ? `${KINDS[S.kind]} en vivo` : `Liga de ${KINDS[S.kind].toLowerCase()}`;
const name = () => S.name ?? suggested();
