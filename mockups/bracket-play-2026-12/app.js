// Cuadro personal: motor común de las tres propuestas. Cada página fija VARIANT (a|b|c).
// ?s=prep|play|mid|end (momento) · &k=artist|disc (contenido) · &go=1 (seguir jugando desde «a medias») · &view=cuadro · &shot=1 (sin barra)
const Q = new URLSearchParams(location.search), V = window.VARIANT, SHOT = Q.has("shot"), isDisc = Q.get("k") === "disc";
const GLAM = ["Quiet Riot", "Ratt", "Def Leppard", "Bon Jovi", "Mötley Crüe", "Dokken", "Warrant", "W.A.S.P.", "Whitesnake", "Poison", "Europe", "KIX", "Keel", "FireHouse", "Winger", "L.A. Guns"];
const DISC = window.DISCS.motley.filter((d) => !d.ep).slice(0, 8), COVER = Object.fromEntries(DISC.map((d) => [d.t, d]));
const TITLE = isDisc ? "Discos de Mötley Crüe" : "Glam Metal Bands", NOUN = isDisc ? "discos" : "artistas";
const POS = { 8: [1, 8, 4, 5, 2, 7, 3, 6], 16: [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11] };
const STAGE = { 2: "Final", 4: "Semifinales", 8: "Cuartos de final", 16: "Octavos de final" }, SHORT = { 2: "la final", 4: "semifinales", 8: "cuartos" };
let seeds = isDisc ? DISC.map((d) => d.t) : [...GLAM], picks = {}, hist = [];
let screen = Q.get("s") ?? "prep", view = Q.get("view") === "cuadro" ? "board" : "main", inter = null, swap = false, sel = null, mround = null, busy = false, fresh = true;
const N = seeds.length, R = Math.log2(N);
const HUES = ["#6b4a2f", "#3f5a5a", "#5a3a4a", "#4a5230", "#4a4468", "#6a3d33", "#2f5068", "#5c5228"];
const hue = (n) => HUES[[...n].reduce((a, c) => a * 7 + c.charCodeAt(0), 0) % HUES.length];
const ini = (n) => (n === "W.A.S.P." ? "W" : n.replace(/[^\p{L} ]/gu, "").split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase());
const src = (n) => (isDisc ? `../artist-community-2026-12/covers/${COVER[n].c}` : PH[n] ? `../tournaments-2026-12/img/${PH[n].f}` : null);
const face = (n) => `<span class="face" style="--hue:${hue(n)}">${src(n) ? `<img src="${src(n)}" alt="">` : `<b>${ini(n)}</b>`}</span>`;
const credits = (names) => {
  const list = isDisc ? [] : names.filter((n) => PH[n]);
  return list.length ? `<details class="cred"><summary>Créditos de las fotos</summary><p>${list.map((n) => `${n}: ${PH[n].c}`).join("<br>")}</p></details>` : "";
};
const seed = (n) => seeds.indexOf(n) + 1;
const stage = (r) => STAGE[N >> (r - 1)];

// Reglas: rondas de 1 a R; el ganador del cruce s pasa al cruce ⌊s/2⌋ de la ronda siguiente.
const key = (r, s) => `${r}:${s}`;
const entrant = (r, s, side) => (r === 1 ? seeds[POS[N][s * 2 + side] - 1] : (picks[key(r - 1, s * 2 + side)] ?? null));
const match = (r, s) => ({ r, s, a: entrant(r, s, 0), b: entrant(r, s, 1), w: picks[key(r, s)] ?? null });
const round = (r) => Array.from({ length: N >> r }, (_, s) => match(r, s));
const all = () => Array.from({ length: R }, (_, i) => round(i + 1)).flat();
const open = () => all().find((m) => !m.w) ?? null;
const champ = () => picks[key(R, 0)] ?? null;
const done = () => Object.keys(picks).length;
const better = (m) => (seed(m.a) < seed(m.b) ? m.a : m.b);
// Al cambiar una elección, caen las posteriores que dependían de ella.
function after(m, name) {
  const out = [];
  if (!m.w || m.w === name) return out;
  for (let r = m.r + 1, s = m.s >> 1; r <= R && picks[key(r, s)] === m.w; r++, s >>= 1) out.push(key(r, s));
  return out;
}
function pick(m, name) {
  hist.push({ ...picks });
  after(m, name).forEach((k) => delete picks[k]);
  picks[key(m.r, m.s)] = name;
}

// Estados de ejemplo.
if (screen === "mid" || screen === "end") {
  const fav = isDisc ? ["Shout at the Devil", "Too Fast for Love", "Dr. Feelgood"] : ["Poison", "Mötley Crüe", "Ratt", "Def Leppard", "Dokken", "Europe"];
  const limit = screen === "mid" ? (N >> 1) + 1 : 99;
  for (let m; (m = open()) && done() < limit; ) picks[key(m.r, m.s)] = fav.find((f) => f === m.a || f === m.b) ?? better(m);
  if (Q.has("go")) screen = "play";
}

/* ——— El cuadro ——— */
function slot(m, n, act) {
  if (!n) return `<span class="s tbd">Por definir</span>`;
  const cls = `s ${m.w === n ? "won" : m.w ? "lost" : ""} ${sel === n ? "sel" : ""}`;
  const inner = `${face(n)}<span class="nm">${n}</span><span class="sd">${seed(n)}</span>`;
  const on = act === "swap" ? m.r === 1 : act === "pick" && m.a && m.b;
  return on ? `<button class="${cls}" data-n="${n}" data-m="${m.r},${m.s}" aria-pressed="${act === "swap" ? sel === n : m.w === n}">${inner}</button>` : `<span class="${cls}">${inner}</span>`;
}
function card(m, act) {
  const o = open(), playing = act === "pick";
  return `<div class="mt ${playing && m.a && m.b && !m.w ? "ready" : ""} ${playing && o && o.r === m.r && o.s === m.s ? "now" : ""}">${slot(m, m.a, act)}${slot(m, m.b, act)}</div>`;
}
function bracket(act, center) {
  const c = champ(), rs = Array.from({ length: R - 1 }, (_, i) => i + 1);
  const col = (r, side) => {
    const ms = round(r), mine = side === "L" ? ms.slice(0, ms.length / 2) : ms.slice(ms.length / 2);
    return `<div class="rd ${side}"><h3>${stage(r)}</h3><div class="ms ${r === 1 ? "first" : ""} ${r === R - 1 ? "last" : ""}">${mine.map((m) => `<div class="mw ${c && m.w === c ? "hot" : ""}">${card(m, act)}</div>`).join("")}</div></div>`;
  };
  const cup = c ? `<div class="cup">${face(c)}<small>Campeón</small><strong>${c}</strong></div>` : `<div class="cup"><div class="slot">?</div><small>Campeón</small></div>`;
  return `<div class="bk n${R - 1}" style="--n:${R - 1}">${rs.map((r) => col(r, "L")).join("")}<div class="ctr">${center ?? `<div class="fin">${cup}<h3>Final</h3>${card(match(R, 0), act)}</div>`}</div>${rs.reverse().map((r) => col(r, "R")).join("")}</div>`;
}
function byRound(act) {
  const o = open(), r = mround ?? (act === "pick" || screen === "mid" ? (o?.r ?? R) : screen === "end" ? R : 1);
  return `<div class="bkm"><div class="rt" role="group" aria-label="Ronda">${Array.from({ length: R }, (_, i) => `<button data-r="${i + 1}" aria-pressed="${r === i + 1}">${stage(i + 1)}</button>`).join("")}</div><ul>${round(r).map((m) => `<li>${card(m, act)}</li>`).join("")}</ul></div>`;
}

/* ——— Página del cuadro ——— */
const header = `<header class="site-header"><div class="bar"><span class="brand"><i>♪</i> music-platform</span><nav class="site-nav"><a>Explorar</a><a>Listas</a><a aria-current="page">Torneos</a><a>Comunidad</a></nav><span class="hsearch">Buscar artistas <kbd>/</kbd></span><span class="acct">Mi cuenta</span></div></header>`;
function page() {
  const c = champ(), total = N - 1;
  if (screen === "end") {
    const path = all().filter((m) => m.w === c).map((m) => [stage(m.r), m.a === c ? m.b : m.a]).reverse();
    return `${header}<main class="wrap page"><a class="back" href="#">← Mis juegos</a>
    <section class="champ"><div class="pic ${isDisc ? "cv" : ""}">${face(c)}${!isDisc && PH[c] ? `<span class="cr">Foto: ${PH[c].c}</span>` : ""}</div>
      <div><p class="lb">Campeón de ${TITLE}</p><h1>${c}</h1>
      <ul class="beat" aria-label="A quién le ganó">${path.map(([s, n]) => `<li>${face(n)}<span>${n}<small>${s}</small></span></li>`).join("")}</ul>
      <div class="acts"><button class="b p big">Compartir</button>${isDisc ? `<button class="b big">Ordenarlos en una tier list</button>` : ""}</div>
      <div class="pub"><span>Quién lo ve</span><span class="seg"><button aria-pressed="false">Todos</button><button aria-pressed="false">Seguidores</button><button aria-pressed="true">Solo yo</button></span></div></div></section>
    <div class="sub"><h2>Así terminó el cuadro</h2><span class="acts"><button class="lnk" data-a="edit">Cambiar un resultado</button><button class="lnk" data-a="reset">Volver a empezar</button></span></div>${bracket()}${byRound()}${credits(seeds)}</main>`;
  }
  const mid = done() > 0;
  return `${header}<main class="wrap page"><a class="back" href="#">← Mis juegos</a>
  <div class="head"><div><h1>${TITLE}</h1><p>${N} ${NOUN}, eliminación directa. Solo lo ves tú.</p></div><div class="acts"><button class="b p big" data-a="play">${mid ? "Continuar torneo" : "Empezar torneo"}</button></div></div>
  <div class="sub"><h2>${mid ? "Así va el cuadro" : "Así quedará el cuadro"}</h2>${mid ? `<span class="going">${done()} de ${total} cruces<span class="meter"><i style="width:${(done() / total) * 100}%"></i></span><button class="lnk" data-a="reset">Volver a empezar</button></span>` : `<button class="b" data-a="swap">${swap ? "Listo" : "Cambiar la siembra"}</button>`}
  ${swap ? `<p role="status">${sel ? `Elige con quién cambia de lugar ${sel}.` : "Toca dos participantes para que cambien de lugar. El 1 y el 2 solo pueden cruzarse en la final."}</p>` : ""}</div>${bracket(swap ? "swap" : null)}${byRound(swap ? "swap" : null)}${credits(seeds)}</main>`;
}

/* ——— Jugar ——— */
const half = (m, n) => `<button class="half ${isDisc ? "cv" : ""} ${m.w ? (m.w === n ? "w" : "l") : ""}" style="--hue:${hue(n)}" data-n="${n}" data-m="${m.r},${m.s}" aria-pressed="${m.w === n}" aria-label="Elige a ${n}">${face(n)}<span class="cap"><strong>${n}</strong><small>${isDisc ? COVER[n].y : `Siembra ${seed(n)}`}</small></span></button>`;
const VS = `<span class="vs" aria-hidden="true">VS</span>`;
function arena(m, cls = "") {
  const credited = isDisc ? [] : [m.a, m.b].filter((n) => PH[n]);
  return `<div class="arena ${cls} ${fresh ? "in" : ""}" role="group" aria-label="${m.a} contra ${m.b}">${half(m, m.a)}${VS}${half(m, m.b)}${credited.length ? `<span class="cr">Fotos: ${credited.map((n) => PH[n].c).join(" / ")}</span>` : ""}</div>`;
}
function play() {
  const o = open(), r = V === "c" ? (mround ?? o?.r ?? R) : (o?.r ?? R), ms = round(r), i = o ? o.s : ms.length - 1;
  const dots = (cur) => `<div class="dots" role="img" aria-label="${ms.filter((m) => m.w).length} de ${ms.length} cruces resueltos">${ms.map((m, j) => `<i class="${m.w ? "d" : ""} ${cur && j === i && !m.w ? "c" : ""}"></i>`).join("")}</div>`;
  const top = (title, d = "") => `<header class="ph"><div class="x"><button data-a="exit" aria-label="Salir. Queda guardado" title="Salir. Queda guardado">✕</button><span>${TITLE}</span></div><div class="mid"><strong>${title}</strong>${d}</div><div class="seg" role="group" aria-label="Vista"><button data-a="main" aria-pressed="${view === "main"}">${V === "c" ? "Ronda" : "Duelo"}</button><button data-a="board" aria-pressed="${view === "board"}">Cuadro</button></div></header>`;
  const foot = (extra) => `<footer class="pf"><button class="lnk" data-a="undo" ${hist.length ? "" : "disabled"}>Deshacer<kbd>Z</kbd></button>${extra}</footer>`;
  if (view === "board") return top(stage(r), dots(true)) + `<main class="board"><div><p class="note">Toca a quien gana en cualquier cruce que ya tenga a sus dos rivales.</p>${bracket("pick")}${byRound("pick")}</div></main>` + foot(`<button class="lnk" data-a="rate">Resolver la ronda por mis notas</button>${credits(seeds)}`);
  if (inter) {
    const win = round(inter).map((m) => m.w), last = win.length === 2;
    return top(stage(inter)) + `<main class="inter"><h2>${last ? "Solo quedan dos" : `Pasan a ${SHORT[win.length]}`}</h2><ul class="pass">${win.map((n, j) => `<li style="--i:${j}">${face(n)}${n}</li>`).join("")}</ul><button class="b p big" data-a="next">Jugar ${SHORT[win.length]}</button></main>` + foot(`<button class="lnk" data-a="board">Ver cómo va el cuadro</button>${credits(win)}`);
  }
  const skip = `<button class="lnk" data-a="skip">No conozco a ninguno</button><button class="lnk" data-a="skip">Resolver por mis notas</button>`;
  if (V === "a") return top(stage(r), dots(true)) + arena(o, "main") + foot(skip);
  if (V === "b") return top(stage(r), dots(true)) + `<main class="mesa">${bracket("pick", arena(o))}</main>` + foot(skip);
  const full = ms.every((m) => m.w);
  return top(stage(r), dots(false)) + `<main class="ronda"><ul class="${ms.length === 1 ? "one" : ms.length <= 4 ? "few" : ""}">${ms.map((m) => `<li class="rm">${half(m, m.a)}${VS}${half(m, m.b)}</li>`).join("")}</ul></main>` + foot(`<button class="lnk" data-a="rate" ${full ? "disabled" : ""}>Resolver lo que falta por mis notas</button><button class="b p" data-a="close" ${full ? "" : "disabled"}>${r === R ? "Coronar al campeón" : `Pasar a ${SHORT[ms.length]}`}</button>${credits(ms.flatMap((m) => [m.a, m.b]))}`);
}

/* ——— Render y acciones ——— */
const FILES = { a: "a-escenario", b: "b-mesa", c: "c-ronda" };
function bar() {
  if (SHOT) return "";
  const link = (v, s, disc, label, on) => `<a href="${FILES[v]}.html?s=${s}&k=${disc ? "disc" : "artist"}" ${on ? "aria-current='page'" : ""}>${label}</a>`;
  return `<nav class="proto-bar" aria-label="Mockups"><a href="index.html">Índice</a><i></i>${[["a", "A · Escenario"], ["b", "B · Mesa"], ["c", "C · Ronda"]].map(([v, t]) => link(v, screen, isDisc, t, v === V)).join("")}<i></i>${[["prep", "Recién creado"], ["play", "Jugar"], ["mid", "A medias"], ["end", "Terminado"]].map(([s, t]) => link(V, s, isDisc, t, s === screen)).join("")}<i></i>${link(V, screen, false, "Artistas", !isDisc)}${link(V, screen, true, "Discos", isDisc)}</nav>`;
}
function render() {
  document.body.className = `${screen === "play" ? "play" : ""} ${SHOT ? "shot" : ""}`;
  document.body.innerHTML = (screen === "play" ? play() : page()) + bar();
  fresh = false;
}
function toast(text) {
  document.querySelector(".toast")?.remove();
  const e = Object.assign(document.createElement("p"), { className: "toast", textContent: text });
  e.setAttribute("role", "status");
  document.body.append(e);
  setTimeout(() => e.remove(), 2800);
}
function ask(title, text, ok, fn) {
  const d = document.createElement("dialog");
  d.innerHTML = `<h2>${title}</h2><p>${text}</p><div><button class="b">Cancelar</button><button class="b p">${ok}</button></div>`;
  document.body.append(d);
  d.showModal();
  const [no, yes] = d.querySelectorAll("button");
  no.onclick = () => d.remove();
  yes.onclick = () => { d.remove(); fn(); };
}
function finish() { screen = "end"; view = "main"; inter = null; mround = null; render(); scrollTo(0, 0); }
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
function choose(m, n, auto) {
  if (busy || m.w === n) return;
  const lost = after(m, n).length;
  const go = () => {
    const editing = !!m.w;
    pick(m, n);
    const complete = round(m.r).every((x) => x.w);
    if (view === "board") { if (editing) mround = m.r; render(); if (champ() && !editing) { busy = true; setTimeout(() => { busy = false; finish(); }, 900); } return; }
    if (V === "c" || editing) return render();
    busy = true;
    const a = document.querySelector(".arena");
    a.classList.add("done");
    a.querySelectorAll(".half").forEach((h) => h.classList.add(h.dataset.n === n ? "w" : "l"));
    if (auto) toast(`Avanza ${n}. Lo que se resuelve solo no cuenta como voto.`);
    setTimeout(() => { busy = false; if (champ()) return finish(); if (complete) inter = m.r; fresh = true; render(); }, still ? 250 : 800);
  };
  if (lost) ask("¿Cambiar este resultado?", lost === 1 ? "Se borra 1 resultado posterior que dependía de él." : `Se borran ${lost} resultados posteriores que dependían de él.`, "Cambiar", go);
  else go();
}
const ACT = {
  play() { screen = "play"; view = "main"; swap = false; sel = null; fresh = true; mround = null; render(); },
  exit() { screen = champ() ? "end" : done() ? "mid" : "prep"; view = "main"; inter = null; mround = null; render(); },
  main() { if (champ() && V !== "c") return finish(); view = "main"; mround = null; fresh = true; render(); },
  board() { view = "board"; mround = null; inter = null; render(); },
  next() { inter = null; fresh = true; render(); },
  edit() { screen = "play"; view = "board"; render(); },
  swap() { swap = !swap; sel = null; render(); },
  reset() { ask("¿Volver a empezar?", "Se borran todos los resultados y puedes volver a cambiar la siembra.", "Volver a empezar", () => { picks = {}; hist = []; mround = null; screen = "prep"; render(); }); },
  undo() { if (!hist.length || busy) return; picks = hist.pop(); inter = null; mround = null; fresh = true; render(); },
  skip() { choose(open(), better(open()), true); },
  rate() {
    const r = open()?.r;
    if (!r) return;
    hist.push({ ...picks });
    round(r).filter((m) => !m.w).forEach((m) => (picks[key(m.r, m.s)] = better(m)));
    if (V === "c" && view === "main") mround = r;
    render();
    toast("Ganó la mejor nota tuya o, sin notas, la mejor siembra. No cuenta como voto.");
    if (champ() && view === "board") setTimeout(finish, 900);
  },
  close() { if (champ()) return finish(); mround = null; render(); },
};
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-a]"), r = e.target.closest("[data-r]"), n = e.target.closest("[data-n]"), s = e.target.closest(".pub .seg button");
  if (a) return ACT[a.dataset.a]();
  if (s) return s.parentElement.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b === s));
  if (r) { mround = +r.dataset.r; return render(); }
  if (!n) return;
  const name = n.dataset.n;
  if (swap) {
    if (!sel || sel === name) sel = sel ? null : name;
    else { const i = seeds.indexOf(sel), j = seeds.indexOf(name); [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; sel = null; }
    return render();
  }
  const [x, y] = n.dataset.m.split(",").map(Number);
  if (V === "c" && view === "main") mround = x;
  choose(match(x, y), name);
});
document.addEventListener("keydown", (e) => {
  if (screen !== "play" || document.querySelector("dialog")) return;
  if (e.key === "z") return ACT.undo();
  if (view !== "main" || V === "c" || inter) return;
  const h = document.querySelectorAll(".arena .half");
  if (e.key === "ArrowLeft" || e.key === "ArrowUp") h[0].click();
  if (e.key === "ArrowRight" || e.key === "ArrowDown") h[1].click();
});
render();
