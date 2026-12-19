// Piezas, las tres propuestas y su interacción.
const HUES = ["#6b4a2f", "#3f5a5a", "#5a3a4a", "#4a5230", "#4a4468", "#6a3d33", "#2f5068", "#5c5228"];
const ini = (n) => n.replace(/[^\p{L}\d ]/gu, "").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
const esc = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
const face = (x) => `<span class="fc" style="background:${HUES[[...x.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 8]}">${x.img ? `<img src="${x.img}" alt="">` : ini(x.id)}</span>`;
const q = (k, of) => `<button type="button" class="q" data-help="${k}" aria-expanded="false" aria-label="Ayuda: ${of}">?</button>`;
const seg = (key, opts, cur, label) => `<div class="seg" role="group" aria-label="${label}">${opts.map(([v, t]) => `<button type="button" data-set="${key}" data-v="${v}" aria-pressed="${String(cur) === String(v)}">${t}</button>`).join("")}</div>`;
const field = (t, k, body, right = "") => `<div class="f"><div class="lb"><span>${t}</span>${k ? q(k, t) : ""}${right}</div>${body}</div>`;
const pick = (t, k, key, opts, cur) => field(t, k, seg(key, opts, cur, t));
const same = (xs) => xs.map((x) => [x, x]);

const kindF = () => pick("¿Qué se enfrenta?", null, "kind", FLOW.kinds.map((k) => [k, KINDS[k]]), S.kind);
const instF = () => S.kind === "musician" ? pick("Instrumento", "instrumento", "inst", same(["Guitarra", "Bajo", "Batería", "Teclados", "Voz"]), S.inst) : "";
const sourceF = () => F === "cuadro" && ["disc", "song"].includes(S.kind) ? pick("¿De dónde salen?", null, "source", [["discography", "De un artista"], ["ratings", "Mis valoraciones"], ["favorites", "Mis favoritos"], ["list", "Una lista"], ["manual", "Los elijo yo"]], S.source) : "";
const nameF = () => field("Nombre", null, `<input class="inp" id="name" data-in="name" aria-label="Nombre" value="${esc(name())}" maxlength="100">`);
const opts = () => F === "cuadro" ? pick("Formato", "formato", "layout", [["knockout", "Eliminación"], ["groups", "Grupos"]], S.layout)
  : F === "vivo" ? `<div class="two">${pick("Cada ronda dura", "ronda", "round", same(["1 hora", "1 día", "3 días"]), S.round)}${field("Empieza", "empieza", seg("start", [["Ahora", "Ahora"], ["Fecha", "En una fecha"]], S.start, "Empieza") + (S.start === "Fecha" ? `<input class="inp" type="datetime-local" data-in="when" id="when" aria-label="Fecha y hora" value="${S.when}">` : ""))}</div>`
  : `<div class="two">${pick("Jornadas", "jornada", "cad", [["Diaria", "Diarias"], ["Semanal", "Semanales"]], S.cad)}${pick("Divisiones", "div", "div", same([1, 2, 3, 4]), S.div)}${S.div > 1 ? pick("Suben y bajan", "plazas", "spots", same([1, 2, 3]), S.spots) : ""}</div>`;

const SI = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>`;
const norm = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
function search(pool, ph) {
  const has = new Set(S.picked.map((p) => p.id)), free = pool.filter((x) => !has.has(x.id)), typed = S.q.length > 1;
  const hit = typed ? free.filter((x) => norm(x.id + x.sub).includes(norm(S.q))) : [];
  const list = hit.length ? hit.map((x) => `<button type="button" data-add="${esc(x.id)}">${face(x)}<span class="tx">${x.id}${x.sub ? `<small>${x.sub}</small>` : ""}</span><i aria-hidden="true">+</i></button>`).join("") : `<p class="none">Nada con ese nombre en este ejemplo.</p>`;
  const tips = free.length ? `<div class="sug"><span class="k">${S.kind === "musician" ? "Sugeridos" : "De los tuyos"}</span>${free.slice(0, 6).map((x) => `<button type="button" data-add="${esc(x.id)}">${face(x)}${x.id}</button>`).join("")}</div>` : "";
  return `<div class="srch">${SI}<input class="inp" id="q" data-in="q" type="search" autocomplete="off" placeholder="${ph}" aria-label="${ph}" value="${esc(S.q)}"></div>${typed ? `<div class="res">${list}</div>` : tips}`;
}
function people() {
  if (usesDisco()) {
    if (!S.artist) return field("¿De qué artista?", null, search(POOL.artist.filter((a) => (S.kind === "song" ? ["Mötley Crüe"] : ["Mötley Crüe", "Sabrina Carpenter"]).includes(a.id)), "Busca un artista"));
    const tiles = discoPool().map((d) => `<button type="button" data-off="${esc(d.id)}" aria-pressed="${!S.off.has(d.id)}" aria-label="${esc(d.id)}" title="${esc(d.id)}"><img src="${d.img}" alt=""><i aria-hidden="true">✓</i><small>${d.id}</small></button>`).join("");
    return field(KINDS[S.kind], "part_cuadro", `<div class="who">${face(POOL.artist.find((a) => a.id === S.artist))}<b>${S.artist}</b><button type="button" class="lnk" data-act="artist">Cambiar</button></div><div class="covers">${tiles}</div>`, `<span class="n">${chosen().length} de ${discoPool().length}</span>`);
  }
  const ordered = F === "vivo" || S.kind === "musician", divs = F === "liga" && S.div > 1, list = divs ? inDivision(S.act) : S.picked;
  const tabs = divs ? seg("act", DIV.slice(0, S.div).map((d, i) => [i, `${d} · ${inDivision(i).length}`]), S.act, "División") : "";
  const move = (x, i) => ordered ? `<button type="button" class="ic" data-mv="${i}:-1" ${i ? "" : "disabled"} aria-label="Subir ${esc(x.id)}">↑</button><button type="button" class="ic" data-mv="${i}:1" ${i < list.length - 1 ? "" : "disabled"} aria-label="Bajar ${esc(x.id)}">↓</button>` : "";
  const rows = list.length ? `<ol class="rows">${list.map((x, i) => `<li class="row" ${ordered ? `draggable="true" data-i="${i}"` : ""}>${ordered ? `<span class="p">${i + 1}</span>` : ""}${face(x)}<em title="${esc(x.id)}">${x.id}</em>${move(x, i)}<button type="button" class="ic" data-rm="${esc(x.id)}" aria-label="Quitar ${esc(x.id)}">×</button></li>`).join("")}</ol>` : "";
  return field("Participantes", S.kind === "musician" ? "part_musician" : `part_${F}`, `${tabs}${search(POOL[S.kind], `Busca ${ONE[S.kind]}${divs ? ` para ${DIV[S.act]}` : ""}`)}${rows}`, list.length ? `<span class="n">${pl(list.length, "elegido", "elegidos")}</span>` : "");
}
const consequence = () => F === "cuadro" ? `Solo lo ves tú ${q("priv", "quién lo ve")}` : F === "vivo" ? `Es público y no se edita después ${q("pub_vivo", "torneo público")}` : `Es pública y empieza al crearla ${q("pub_liga", "liga pública")}`;
const end = () => { const s = status(); return `<div class="st" role="status">${s.t}<span class="cq">${consequence()}</span></div><button type="button" class="go ${s.ok ? "" : "wait"}" data-act="go">${FLOW.go}</button>`; };

// ——— C · La vista previa explica el formato con un dibujo ———
const POS = { 4: [1, 4, 2, 3], 8: [1, 8, 4, 5, 2, 7, 3, 6], 16: [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11] }, STG = { 2: "Final", 4: "Semis", 8: "Cuartos", 16: "Octavos" };
const slot = (x) => `<div class="sl ${x.id === S.last ? "new" : ""}">${face(x)}<em>${x.id}</em></div>`, empty = (t = "") => `<div class="sl e">${t}</div>`;
const range = (n) => Array.from({ length: n }, (_, i) => i);
function table() {
  const size = Math.max(4, ...range(S.div).map((i) => inDivision(i).length)), rounds = size % 2 ? size : size - 1;
  const row = (l, i, j, t) => {
    const up = i > 0 && j < S.spots, dn = i < S.div - 1 && j >= t - S.spots, x = l[j];
    return `<div class="sl ${x ? "" : "e"} ${up ? "up" : dn ? "dn" : ""} ${x && x.id === S.last ? "new" : ""}"><b>${j + 1}</b>${x ? `${face(x)}<em>${x.id}</em>` : ""}<i>${up ? "sube" : dn ? "baja" : x ? "0 pts" : "libre"}</i></div>`;
  };
  return `<div class="pvh">${rounds} jornadas ${S.cad === "Diaria" ? "diarias" : "semanales"}</div><div class="tb">${range(S.div).map((i) => { const l = inDivision(i), t = Math.max(4, l.length); return `${S.div > 1 ? `<h4>${DIV[i]}</h4>` : ""}${range(t).map((j) => row(l, i, j, t)).join("")}`; }).join("")}</div>`;
}
function groups(c) {
  const g = Math.max(2, 2 ** Math.floor(Math.log2(Math.max(8, c.length))) / 4);
  return `<div class="pvh">Pasan 2 de cada grupo</div><div class="grp">${range(g).map((i) => `<div><h4>Grupo ${"ABCDEFGH"[i]}</h4>${range(4).map((j) => { const x = c[j % 2 ? (j + 1) * g - 1 - i : j * g + i]; return x ? slot(x) : empty("libre"); }).join("")}</div>`).join("")}</div>`;
}
function preview() {
  const c = chosen();
  if (F === "liga") return table();
  if (F === "cuadro" && S.layout === "groups") return groups(c);
  const size = [4, 8, 16].find((s) => s >= c.length) ?? 16, bye = F === "cuadro" && c.length >= 4;
  const at = (s) => (c[s - 1] ? slot(c[s - 1]) : bye ? `<div class="sl by">pasa directo</div>` : empty("libre"));
  const col = (r) => {
    const k = size / 2 ** (r + 1);
    return `<div class="r"><div class="rh">${STG[k * 2]}${F === "vivo" ? `<small>${fmt(closeOf(r + 1))}</small>` : ""}</div><div class="ms">${range(k).map((m) => `<div class="m">${r ? empty() + empty() : at(POS[size][m * 2]) + at(POS[size][m * 2 + 1])}</div>`).join("")}</div></div>`;
  };
  return `<div class="bk">${range(Math.log2(size)).map(col).join("")}</div>`;
}

// ——— Propuestas ———
const formA = () => `<div class="form">${kindF()}${instF()}${sourceF()}${people()}${opts()}${nameF()}<div class="bar-b"><div class="end">${end()}</div></div></div>`;
function formB() {
  const s = status(), trio = { artist: POOL.artist.slice(0, 3), musician: MUS.slice(0, 3), disc: MOT.slice(0, 3), song: [SONGS[0], SONGS[3], SONGS[1]] };
  const body = [
    () => `<p class="q1">¿Qué se enfrenta?</p><div class="big">${FLOW.kinds.map((k) => `<button type="button" data-set="kind" data-v="${k}" data-next aria-pressed="${S.kind === k}"><span class="st3">${trio[k].map(face).join("")}</span>${KINDS[k]}</button>`).join("")}</div>`,
    () => `<p class="q1">¿Quiénes participan?</p>${instF()}${sourceF()}${people()}`,
    () => `<p class="q1">Últimos detalles</p>${nameF()}${opts()}<dl class="sum"><div><dt>Se enfrentan</dt><dd>${chosen().length} ${KINDS[S.kind].toLowerCase()}</dd></div><div><dt>Queda así</dt><dd>${s.t}</dd></div></dl>`,
  ][S.step - 1]();
  const tab = (t, i) => `<li><button type="button" data-step="${i + 1}" class="${i + 1 < S.step ? "done" : ""}" ${i + 1 === S.step ? 'aria-current="step"' : ""} ${i + 1 > S.step && i === 2 && !s.ok ? "disabled" : ""}>${i + 1}. ${t}</button></li>`;
  const next = S.step === 2 && !s.ok ? `<button type="button" class="go wait" data-act="go">Seguir</button>` : `<button type="button" class="go" data-step="${S.step + 1}">Seguir</button>`;
  return `<ol class="steps">${["Qué", "Quiénes", "Detalles"].map(tab).join("")}</ol><div class="form">${body}<div class="bar-b"><div class="end">${S.step > 1 ? `<button type="button" class="lnk" data-step="${S.step - 1}">Atrás</button>` : ""}${S.step === 3 ? end() : `<div class="st" role="status">${S.step === 2 ? s.t : ""}</div>${next}`}</div></div></div>`;
}
const formC = () => `<div class="cols"><div class="form">${kindF()}${instF()}${sourceF()}${people()}${opts()}</div><aside class="pv" aria-label="Así queda"><input class="ttl" id="name" data-in="name" aria-label="Nombre" value="${esc(name())}" maxlength="100">${preview()}<div class="end">${end()}</div></aside></div><div class="bar-b mobbar"><div class="end">${end()}</div></div>`;
const created = () => `<div class="ok-msg"><h2>${{ cuadro: "Tu cuadro está listo", vivo: "Tu torneo está publicado", liga: "Tu liga está en marcha" }[F]}</h2><p>${esc(name())} · ${status().t}</p><button type="button" class="go" data-act="reset">Volver al formulario</button></div>`;

const PAGES = [["a-una-pantalla", "A · Una pantalla"], ["b-por-pasos", "B · Por pasos"], ["c-vista-previa", "C · Vista previa"]], cur = PAGES.find(([f]) => f[0] === V)[0];
const link = (o) => `?${new URLSearchParams({ f: F, n: N0, ...o })}`, on = (c) => (c ? 'aria-current="page"' : "");
const mockBar = () => `<nav class="mock-bar" aria-label="Mockups"><a href="index.html">Índice</a><i></i>${PAGES.map(([f, t]) => `<a href="${f}.html${link({})}" ${on(f === cur)}>${t}</a>`).join("")}<i></i>${[["cuadro", "Cuadro"], ["vivo", "En vivo"], ["liga", "Liga"]].map(([k, t]) => `<a href="${link({ f: k })}" ${on(k === F)}>${t}</a>`).join("")}<i></i>${[[0, "Vacío"], [6, "Con 6"], [8, "Con 8"]].map(([k, t]) => `<a href="${link({ n: k })}" ${on(k === N0)}>${t}</a>`).join("")}</nav>`;
function render() {
  const a = document.activeElement, id = a?.id, pos = id && a.type !== "datetime-local" ? a.selectionStart : null, top = document.querySelector(".mock-bar")?.scrollLeft;
  closeHelp();
  document.body.className = `v-${V} ${SHOT ? "shot" : ""}`;
  document.body.innerHTML = `<header class="site-header"><div class="bar"><span class="brand"><i>♪</i> music-platform</span><nav class="site-nav"><a>Explorar</a><a>Listas</a><a aria-current="page">Torneos</a><a>Comunidad</a></nav><span class="hsearch">Buscar artistas <kbd>/</kbd></span><span class="acct"><span>Tu cuenta</span></span></div></header>
  <main class="w"><div class="crumbs">${FLOW.where.map((x) => `<span>${x} /</span>`).join("")}<b>Crear</b></div><div class="hd"><h1>${FLOW.h}</h1>${q("how", "cómo funciona")}</div><p class="lead">${FLOW.lead}</p>${S.done ? created() : { a: formA, b: formB, c: formC }[V]()}${SHOT ? "" : `<p class="cred">Fotos de artistas: Wikimedia Commons; autores y licencias en el índice.</p>`}</main>${SHOT ? "" : mockBar()}`;
  if (id) { const e = document.getElementById(id); e?.focus({ preventScroll: true }); if (pos != null) e?.setSelectionRange?.(pos, pos); }
  if (top) document.querySelector(".mock-bar").scrollLeft = top;
}

// ——— Ayuda «?» ———
let pop = null, from = null, pinned = false;
function closeHelp() { pop?.remove(); from?.setAttribute("aria-expanded", "false"); pop = from = null; pinned = false; }
function openHelp(b) {
  closeHelp(); from = b; b.setAttribute("aria-expanded", "true");
  pop = document.createElement("div"); pop.className = "pop"; pop.setAttribute("role", "status"); pop.innerHTML = HELP[b.dataset.help]; document.body.append(pop);
  const r = b.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight, up = r.bottom + h + 70 > innerHeight && r.top > h + 80;
  pop.style.left = `${Math.max(16, Math.min(r.left - 14, document.documentElement.clientWidth - w - 16))}px`;
  pop.style.top = `${scrollY + (up ? r.top - h - 10 : r.bottom + 10)}px`;
}
document.addEventListener("pointerover", (e) => {
  if (e.pointerType !== "mouse" || pinned) return;
  const b = e.target.closest?.(".q");
  if (b && b !== from) openHelp(b); else if (!b && pop && !e.target.closest(".pop")) closeHelp();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && pop) { const b = from; closeHelp(); b.focus(); } });

// ——— Interacción ———
function resetPeople() { S.picked = []; S.artist = null; S.off = new Set(); S.q = ""; S.name = null; }
function set(d) {
  if (d.set === "kind" && d.v !== S.kind) { resetPeople(); S.source = "discography"; }
  if (d.set === "source" && d.v !== S.source) { resetPeople(); if (["ratings", "favorites", "list"].includes(d.v)) S.picked = POOL[S.kind].slice(0, 8).map((x) => ({ ...x })); }
  S[d.set] = ["div", "act", "spots"].includes(d.set) ? +d.v : d.v;
  if (d.set === "div") { S.act = 0; S.picked.forEach((p) => { if ((p.d ?? 0) >= S.div) p.d = 0; }); }
  if ("next" in d) S.step = 2;
}
function add(id) {
  if (usesDisco()) { S.artist = id; S.off = new Set(); } else { S.picked.push({ ...POOL[S.kind].find((x) => x.id === id), d: S.act }); S.last = id; }
  S.q = ""; render(); document.getElementById("q")?.focus({ preventScroll: true });
}
/** Con algo pendiente el botón no queda mudo: lleva a lo que falta. */
function go() {
  if (status().ok) { S.done = true; render(); scrollTo(0, 0); return; }
  const x = document.querySelector(".srch") ?? document.querySelector(".covers");
  x.scrollIntoView({ block: "center" }); x.classList.remove("need"); void x.offsetWidth; x.classList.add("need");
  document.getElementById("q")?.focus({ preventScroll: true });
}
document.addEventListener("input", (e) => { const k = e.target.dataset?.in; if (!k) return; S[k] = e.target.value; if (k !== "name") render(); });
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) { if (!e.target.closest(".pop")) closeHelp(); return; }
  const d = b.dataset;
  if (d.help) { if (from === b && pinned) return closeHelp(); openHelp(b); pinned = true; return; }
  if (d.add) return add(d.add);
  if (d.act === "go") return go();
  if (d.step) { S.step = +d.step; render(); scrollTo(0, 0); return; }
  if (d.set) set(d);
  else if (d.off) { if (!S.off.delete(d.off)) S.off.add(d.off); }
  else if (d.rm) S.picked = S.picked.filter((x) => x.id !== d.rm);
  else if (d.mv) { const [i, k] = d.mv.split(":").map(Number); [S.picked[i], S.picked[i + k]] = [S.picked[i + k], S.picked[i]]; S.last = S.picked[i + k].id; }
  else if (d.act === "artist") resetPeople();
  else if (d.act === "reset") S.done = false;
  else return;
  render();
});
let drag = null;
const rowOf = (e) => e.target.closest?.(".row[draggable]");
document.addEventListener("dragstart", (e) => { drag = rowOf(e)?.dataset.i ?? null; });
document.addEventListener("dragover", (e) => { const r = rowOf(e); if (drag === null || !r) return; e.preventDefault(); document.querySelectorAll(".over").forEach((x) => x.classList.remove("over")); r.classList.add("over"); });
document.addEventListener("drop", (e) => { const r = rowOf(e); if (drag === null || !r) return; e.preventDefault(); const [m] = S.picked.splice(+drag, 1); S.picked.splice(+r.dataset.i, 0, m); S.last = m.id; drag = null; render(); });
render();
