// Datos inventados para los mockups de la sección «Torneos» del perfil. Fotos: ../tournaments-2026-12/img (Wikimedia Commons).
const IMG = (n) => (PH[n] ? `../tournaments-2026-12/img/${PH[n].f}` : null);
const G = [
  { kind: "Cuadro", title: "Mi cuadro de artistas", meta: "16 artistas", champion: "Sabrina Carpenter", faces: ["Sabrina Carpenter", "Taylor Swift", "Dua Lipa", "Chappell Roan"], type: "bracket" },
  { kind: "En vivo", title: "Pop 2024: la copa", meta: "8 artistas · Semifinales, cierra mañana 21:00", live: true, faces: ["Taylor Swift", "Chappell Roan", "Dua Lipa", "Lorde"], type: "live", done: 4, total: 7 },
  { kind: "Cuadro", title: "Glam Metal Bands", meta: "16 artistas", faces: ["Mötley Crüe", "Ratt", "Poison", "Def Leppard"], type: "bracket", done: 9, total: 15 },
  { kind: "Liga", title: "Liga del rap", meta: "6 artistas · Temporada 2, jornada 4 de 10", live: true, faces: ["Kendrick Lamar", "Killer Mike"], type: "league", done: 3, total: 10, leader: "Kendrick Lamar" },
  { kind: "En vivo", title: "Glam: la final de los 80", meta: "8 artistas · Terminó el 12 dic", champion: "Def Leppard", faces: ["Def Leppard", "Bon Jovi", "Europe", "Dokken"], type: "live" },
  { kind: "Duelo", title: "Taylor Swift contra Lorde", meta: "128 votos", faces: ["Taylor Swift", "Lorde"], type: "duel", duel: true },
  { kind: "Cuadro", title: "Discos de 1997", meta: "8 discos", champion: "OK Computer", championOf: "Radiohead", faces: [], type: "bracket", initials: "OK", hue: "#4a6b7c" },
];
const TYPES = [["all", "Todos"], ["bracket", "Cuadros"], ["live", "En vivo"], ["league", "Ligas"], ["duel", "Duelos"]];
const q = new URLSearchParams(location.search);
const few = q.get("n") === "1";
const own = q.get("own") === "1";
const list = few ? G.slice(0, 1) : G;
function face(name, cls = "", label = "") {
  const src = IMG(name);
  const ini = (name || "?").split(/\s+/).map((w) => w[0]).join("").slice(0, 2);
  return `<span class="face ${cls}" style="--hue:${hue(name)}">${src ? `<img src="${src}" alt="${label}" loading="lazy">` : `<b>${ini}</b>`}</span>`;
}
function hue(s = "") { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 35% 30%)`; }
function status(g) {
  if (g.champion) return `<span class="chip ch">♛ ${g.champion}</span>`;
  if (g.duel) return `<span class="chip pl">Duelo abierto</span>`;
  if (g.type === "live" || g.type === "league") return `<span class="chip lv">Se vota ahora</span>`;
  return `<span class="chip pl">En juego · ${g.done} de ${g.total} cruces</span>`;
}
function bar(active) {
  const v = q.get("v") || "a";
  const link = (k, val, t) => { const p = new URLSearchParams(location.search); p.set(k, val); return `<a class="${(q.get(k) || (k === "v" ? "a" : "0")) === val ? "on" : ""}" href="?${p}">${t}</a>`; };
  return `<nav class="bar"><a href="index.html">← Auditoría</a>${link("v", "a", "A · Vitrina")}${link("v", "b", "B · Palmarés")}${link("v", "c", "C · Por tipo")}<span style="flex:1"></span>${link("n", "0", "7 juegos")}${link("n", "1", "Uno solo")}${link("own", "0", "Visitante")}${link("own", "1", "Dueña")}</nav>`;
}
function head(n) {
  return `<div class="sh"><h2>Torneos</h2><span class="n">${n}</span>${own ? `<a class="more" href="#">+ Crear</a>` : ""}</div>`;
}
function A() {
  const art = (g) => {
    if (g.champion) return `<div class="art one">${g.initials ? `<span class="face" style="--hue:${g.hue}"><b>${g.initials}</b></span>` : face(g.champion, "", "")}${status(g)}</div>`;
    if (g.duel) return `<div class="art">${face(g.faces[0])}${face(g.faces[1])}<span class="vs">VS</span>${status(g)}</div>`;
    const f = g.faces.slice(0, 4);
    return `<div class="art ${f.length === 4 ? "four" : ""}">${f.map((n) => face(n)).join("")}${status(g)}</div>`;
  };
  return head(list.length) + `<ul class="va">${list.map((g) => `<li><a href="#"><div>${art(g)}</div><div class="tx"><span class="kind">${g.kind}${own && g.type === "bracket" ? " · Público" : ""}</span><h3>${g.title}</h3><span class="meta">${g.meta}</span></div></a></li>`).join("")}</ul>`;
}
function B() {
  const wins = list.filter((g) => g.champion);
  const rest = list.filter((g) => !g.champion);
  const w = wins.length ? `<h4>Campeones</h4><ul class="wins">${wins.map((g) => `<li><a class="win" href="#">${g.initials ? `<span class="face" style="--hue:${g.hue}"><b>${g.initials}</b></span>` : face(g.champion)}<span class="chip ch cr">♛</span><b>${g.champion}</b><small>${g.title}<br>${g.kind} · ${g.meta.split(" · ")[0]}</small></a></li>`).join("")}</ul>` : "";
  const r = rest.length ? `<h4>En juego</h4><ul class="rows">${rest.map((g) => `<li><a href="#"><span class="stack">${g.faces.slice(0, 4).map((n) => face(n)).join("")}</span><div><span class="kind">${g.kind}</span><h3>${g.title}</h3><span class="meta">${g.meta}</span></div><div class="st">${status(g)}${g.total ? `<span class="prog" aria-hidden="true"><i style="width:${Math.round((g.done / g.total) * 100)}%"></i></span>` : ""}</div></a></li>`).join("")}</ul>` : "";
  return head(list.length) + `<div class="vb">${w}${r}</div>`;
}
function C() {
  const t = q.get("t") || "all";
  const shown = list.filter((g) => t === "all" || g.type === t);
  const counts = Object.fromEntries(TYPES.map(([k]) => [k, list.filter((g) => k === "all" || g.type === k).length]));
  const tabs = `<div class="tabs" role="group" aria-label="Tipo">${TYPES.filter(([k]) => counts[k] > 0).map(([k, l]) => { const p = new URLSearchParams(location.search); p.set("t", k); return `<button aria-pressed="${k === t}" onclick="location.search='${p}'">${l}<span>${counts[k]}</span></button>`; }).join("")}</div>`;
  const card = (g) => {
    const main = g.champion ? (g.initials ? `<span class="face" style="--hue:${g.hue}"><b>${g.initials}</b>${status(g)}</span>` : face(g.champion).replace("</span>", `${status(g)}</span>`)) : face(g.faces[0]).replace("</span>", `${status(g)}</span>`);
    return `<li><a href="#">${main}<span class="kind">${g.kind}</span><h3>${g.title}</h3><span class="meta">${g.meta}</span></a></li>`;
  };
  return head(list.length) + (list.length > 1 ? tabs : "") + `<ul class="vc">${shown.map(card).join("")}</ul>`;
}
function render() {
  const v = q.get("v") || "a";
  document.body.innerHTML = bar() + `<div class="pf"><p class="ctx">… «Listas» y «Colección» del perfil de Ana, arriba de esta sección …</p><section>${{ a: A, b: B, c: C }[v]()}</section>${own ? `<p class="meta" style="margin-top:14px">Como dueña: también los cuadros «Solo yo» y «Seguidores», con su audiencia.</p>` : ""}<p class="credits">Fotos: ${Object.entries(PH).map(([n, p]) => `${n}: ${p.c}`).join(" / ")}. Wikimedia Commons, reducidas.</p></div>`;
}
render();
