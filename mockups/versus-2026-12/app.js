// Duelo canción por canción: una sola partida que comparten las tres pantallas de juego. La vista va en el hash.
const MODES = { orden: "Por orden", fuerza: "Por fuerza", azar: "Al azar" };
const MIN = 3, MAX = 20;
const $ = (id) => document.getElementById(id);
const dur = (s) => (s > 1900 ? s : s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : "");
const plural = (k, [one, many]) => `${k} ${k === 1 ? one : many}`;
const CR = ["cruce", "cruces"];
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

let key, g, off, n, mode, lanes, picks, hist, tie, busy, sel = null, closed = false, peek = false, live = {}, last = "a";

// Lo que se propone dejar fuera: por el título o por durar menos de 90 segundos.
const why = (x) => (g.unit[0] === "disco" ? "" : /interlude|intro\b|outro|skit/i.test(x.t) ? "Interludio" : x.s && x.s < 90 ? "Muy corta" : "");
const inPlay = (j) => g.sides[j].items.map((_, i) => i).filter((i) => !off[j].has(i));
const cap = () => Math.min(inPlay(0).length, inPlay(1).length, MAX);

function load(k) {
  key = k; g = GAMES[k]; mode = g.mode; sel = null; closed = false; peek = false;
  off = g.sides.map((s) => new Set(s.items.flatMap((x, i) => (why(x) ? [i] : []))));
  n = cap(); pair(); reset();
  picks = [...g.sample]; hist = picks.map((_, i) => i);
  live = Object.fromEntries(g.sample.map((p, i) => [i, p]));
}
// Los cruces: los primeros `n` de cada carril se enfrentan; el resto queda fuera y se puede traer a mano.
function pair() {
  lanes = [0, 1].map((j) => {
    let l = inPlay(j);
    if (mode === "fuerza") l = g.sides[j].rank.filter((i) => l.includes(i)).concat(l.filter((i) => !g.sides[j].rank.includes(i)));
    if (mode === "azar") l = l.map((i) => [Math.random(), i]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    return l;
  });
}
function reset() { picks = []; hist = []; tie = null; }
function edited() { n = Math.max(MIN, Math.min(n, cap())); pair(); reset(); live = {}; sel = null; }
const it = (j, r) => g.sides[j].items[lanes[j][r]];
function state() {
  const score = [0, 1].map((j) => picks.filter((p) => p === j).length);
  let cur = 0;
  while (cur < n && picks[cur] !== undefined) cur++;
  const full = cur >= n, even = score[0] === score[1], left = n - hist.length;
  return { score, cur, full, askTie: full && even && tie === null, done: full && (!even || tie !== null), win: even ? tie : score[0] > score[1] ? 0 : 1, left, safe: Math.abs(score[0] - score[1]) > left };
}

const cover = (img, name = "") => `<span class="cv2">${img ? `<img src="img/${img}.webp" alt="">` : `<b aria-hidden="true">${name}</b>`}</span>`;
const vars = (j) => `--c:${g.sides[j].c};--k:${g.sides[j].ink}`;
const header = `<header class="site-header"><div class="bar"><span class="brand"><i>♪</i> music-platform</span><nav class="site-nav"><a>Explorar</a><a>Listas</a><a aria-current="page">Torneos</a><a>Comunidad</a></nav><span class="hsearch">Buscar discos <kbd>/</kbd></span><span class="acct">Mi cuenta</span></div></header>`;
const swap = () => `<div class="try"><label for="ej">Ejemplo de la maqueta</label><select id="ej">${Object.entries(GAMES).map(([k, x]) => `<option value="${k}" ${k === key ? "selected" : ""}>${x.tab}</option>`).join("")}</select></div>`;

/* ——— Propuestas ——— */
const prop = (id, name, text, pro, con) => `<section class="prop"><a href="#${id}"><img src="shots/${id}.jpg" width="1280" height="750" alt="Pantalla de ${name}"></a><div><h3>${name}</h3><p>${text}</p><p><b>A favor:</b> ${pro}</p><p><b>En contra:</b> ${con}</p><div class="acts"><a class="b ${id === "c" ? "p" : ""}" href="#${id}">Jugar</a></div></div></section>`;
const inicio = () => `<main class="doc"><h1>Duelo canción por canción</h1>
<p class="lead">Dos discos o dos artistas se enfrentan en varios cruces. Votas cruce a cruce y gana el lado que se lleva más.</p>
<div class="acts"><a class="b p big" href="#crear">Empezar por crear uno</a><a class="b big" href="#c">Ir directo a jugar</a></div>
<h2>Tres formas de jugarlo</h2><p>Comparten la misma partida: puedes cambiar de una a otra en la barra de abajo sin perder tus votos.</p>
${prop("a", "A · Marcador", "Un cruce a la vez, con la carátula y el nombre de cada canción. El marcador va arriba, como en un partido.", "es la pantalla más parecida a los duelos que ya existen.", "entre dos discos, las dos carátulas se repiten en todos los cruces.")}
${prop("b", "B · Las dos listas", "Todos los cruces a la vista, enfrentados. Votas en el orden que quieras y cambias un voto tocando el otro lado.", "se ve el duelo completo y sirve igual para la votación en vivo.", "tiene menos emoción: es más planilla que juego.")}
${prop("c", "C · Terreno (recomendada para jugar solo)", "Cada lado es un campo de color. Cuando gana un cruce, su campo crece y le quita espacio al otro.", "se entiende quién va ganando sin leer, y se graba bien para redes.", "las carátulas quedan pequeñas, y los colores dependen de que los dos discos no se parezcan.")}
<h2>Mi recomendación</h2><p>Usar C para jugar en solitario y B para la votación en vivo y el resultado. En vivo se abren todos los cruces a la vez, y una lista lo resuelve mejor.</p>
<h2>Reglas que puedes probar aquí</h2><ul class="t">
<li><b>Interludios y pistas cortas quedan fuera, pero vuelven con un toque.</b> En el ejemplo de Blonde también cae «Solo (Reprise)», que quizá sí quieras: por eso es solo una propuesta.</li>
<li><b>Tú decides cuántos cruces.</b> El máximo es lo que tenga el lado más corto, hasta ${MAX}.</li>
<li><b>Los cruces se arman por orden, por fuerza o al azar,</b> y después se intercambian a mano.</li>
<li><b>Con empate hay una pregunta final:</b> con cuál te quedas.</li>
<li><b>En vivo, el marcador se revela al cierre.</b> El reparto de un cruce se ve después de votarlo.</li></ul>
<h2>Fotos y datos</h2><p class="m" style="font-size:14px">${CREDITS} Las carátulas usan el tamaño de la app, 250 px. Los votos y las cifras de la comunidad son de ejemplo.</p></main>`;

/* ——— Desde la ficha ——— */
const ficha = () => { const s = GAMES.sabrina.sides[0]; return `${header}<main class="wrap page"><div class="alb">${cover("mbf")}<div><h1>${s.name}</h1><p class="m">${s.by}</p><div class="acts"><button class="b" data-no>Valorar</button><button class="b" aria-expanded="true" data-no>Enfrentar con…</button></div>
<section class="ask" aria-labelledby="q"><h2 id="q">Enfrentar con Short n’ Sweet</h2><p class="m">¿Cómo quieres que se vote?</p>
<a class="opt" href="#crear" data-game="sabrina"><b>Canción por canción</b><span>Eliges los cruces y gana quien se lleve más.</span></a><button class="opt" data-no><b>El disco entero</b><span>Un solo voto. Es el enfrentamiento que ya existe.</span></button></section></div></div></main>`; };

/* ——— Crear ——— */
function pool(j) {
  const s = g.sides[j], rec = s.items.filter(why).length, inn = inPlay(j).length;
  return `<section class="pool" style="${vars(j)}"><header>${cover(s.img)}<div><h3>${s.name}</h3><p class="m">${s.by}</p></div><button class="lnk" data-no>Cambiar</button></header>
<p class="cnt"><b>${inn}</b> de ${s.items.length} compiten${rec && off[j].size ? `, ${off[j].size} fuera` : ""}</p>
<ul>${s.items.map((x, i) => `<li><label class="${off[j].has(i) ? "o" : ""}"><input type="checkbox" id="k${j}-${i}" data-off="${j}-${i}" ${off[j].has(i) ? "" : "checked"} ${!off[j].has(i) && inn <= MIN ? "disabled" : ""}><span>${x.t}</span>${why(x) ? `<em>${why(x)}</em>` : ""}<small>${key === "canciones" ? "" : dur(x.s)}</small></label></li>`).join("")}</ul></section>`;
}
function crear() {
  const m = cap(), artists = g.kind === "artistas", out = [0, 1].map((j) => lanes[j].slice(n));
  const cell = (j, r) => `<button class="sw" style="${vars(j)}" data-sw="${j}-${r}" aria-pressed="${sel === `${j}-${r}`}">${it(j, r).t}</button>`;
  return `${header}<main class="wrap page"><a class="back" href="#inicio">← Torneos</a><h1>Crear un duelo</h1>
<div class="field top"><div><h2>Qué se enfrenta</h2><div class="seg"><button data-game="sabrina" aria-pressed="${!artists}">Dos discos</button><button data-game="canciones" aria-pressed="${artists}">Dos artistas</button></div></div>
${artists ? `<div><h2>Con qué compiten</h2><div class="seg"><button data-game="canciones" aria-pressed="${key === "canciones"}">Sus canciones</button><button data-game="discografia" aria-pressed="${key === "discografia"}">Sus discos</button></div></div>` : ""}${swap()}</div>
<div class="make"><div><h2>Qué ${g.unit[1]} compiten</h2><div class="pools">${pool(0)}${pool(1)}</div></div>
<aside class="prev"><h2>Los cruces</h2>
<div class="opts"><div><span class="lb" id="lq">Cuántos</span><div class="step" role="group" aria-labelledby="lq"><button data-n="-1" aria-label="Un cruce menos" ${n <= MIN ? "disabled" : ""}>−</button><output>${n}</output><button data-n="1" aria-label="Un cruce más" ${n >= m ? "disabled" : ""}>+</button></div><small class="m">Máximo ${m}</small></div>
<div><span class="lb">Cómo se arman</span><div class="seg">${Object.entries(MODES).map(([k, t]) => `<button data-mode="${k}" aria-pressed="${mode === k}">${t}</button>`).join("")}</div></div></div>
<p class="m tip" role="status">${sel ? `Toca otro nombre del mismo lado para cambiarlo por «${it(...sel.split("-").map(Number)).t}».` : "Para cambiar un cruce, toca dos nombres del mismo lado."}</p>
<ol class="pairs">${Array.from({ length: n }, (_, r) => `<li>${cell(0, r)}<span>${r + 1}</span>${cell(1, r)}</li>`).join("")}</ol>
${out.some((o) => o.length) ? `<h3 class="res">Sin cruce</h3><div class="spare">${out.map((o, j) => `<div>${o.map((_, r) => cell(j, n + r)).join("") || `<span class="m">Ninguno</span>`}</div>`).join("")}</div>` : ""}
<div class="go"><button class="b p big" data-a="create">Crear y jugar</button><p class="m">${n % 2 ? "" : "Con cruces pares puede haber empate: lo resuelve una pregunta final. "}Solo lo ves tú hasta que lo publiques.</p></div></aside></div></main>`;
}

/* ——— Jugar ——— */
const seq = (s) => `<div class="seq" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i === s.cur ? "c" : ""}" ${picks[i] === 0 || picks[i] === 1 ? `style="background:${g.sides[picks[i]].c}"` : ""}></i>`).join("")}</div>`;
const headline = (s) => (s.askTie ? `Empate a ${s.score[0]}. ¿Con cuál te quedas?` : s.safe && s.left ? `Ya ganó, ${s.left === 1 ? "queda" : "quedan"} ${s.left}` : `Cruce ${Math.min(s.cur + 1, n)} de ${n}`);
const bar = (s, mid) => `<header class="ph"><div><a class="x" href="#crear" aria-label="Salir. Queda guardado">✕</a></div>${mid}<div class="rec">${s.askTie ? "" : `<button class="lnk" data-no>Escuchar</button>`}</div></header>`;
const foot = (s) => `<footer class="pf"><button class="lnk" data-a="undo" ${hist.length ? "" : "disabled"}>Deshacer<kbd>Z</kbd></button>${s.askTie ? "" : `<button class="lnk" data-a="skip">No conozco alguna</button>`}</footer>`;
// Lo que se vota en cada lado: la canción del cruce o, con empate, el disco o el artista entero.
const face = (s, j) => (s.askTie ? { t: g.sides[j].name, img: g.sides[j].img } : it(j, s.cur));

function playA(s) {
  const nm = (j) => `<span class="tm"><span>${g.sides[j].name}</span><b>${s.score[j]}</b></span>`;
  return `${bar(s, `<div class="score" aria-label="${g.sides[0].name} ${s.score[0]}, ${g.sides[1].name} ${s.score[1]}">${nm(0)}<i></i>${nm(1)}</div>`)}
<p class="cap2">${headline(s)}</p>${seq(s)}<div class="duo" role="group" aria-label="Elige una">${[0, 1].map((j) => { const x = face(s, j); return `<button class="card" style="${vars(j)}" data-p="${j}">${cover(x.img, x.t)}<strong>${x.t}</strong><small>${s.askTie ? g.sides[j].by : g.sides[j].name}</small></button>`; }).join("")}</div>${foot(s)}`;
}
function rows(get, tail, dis = false) {
  return `<ol class="vs2">${Array.from({ length: n }, (_, r) => { const p = get(r); return `<li class="${p === undefined ? "open" : "ok"}" id="r${r}">${[0, 1].map((j) => { const x = it(j, r); return `<button style="${vars(j)}" class="${p === j ? "w" : p === undefined ? "" : "l"}" data-r="${r}-${j}" aria-pressed="${p === j}" ${dis ? "disabled" : ""}>${cover(x.img, x.t)}<span>${x.t}</span></button>`; }).join(`<span class="mid2">${tail(r, p)}</span>`)}</li>`; }).join("")}</ol>`;
}
const big = (score, sub) => `<div class="mast">${[0, 1].map((j) => `<div style="${vars(j)}">${cover(g.sides[j].img)}<span><b>${score ? score[j] : "?"}</b>${g.sides[j].name}</span></div>`).join("")}${sub ? `<p>${sub}</p>` : ""}</div>`;
function playB(s) {
  return `${bar(s, `<div class="mid">${s.askTie ? "Empate" : s.left ? `${s.left === 1 ? "Falta" : "Faltan"} ${s.left} de ${n}` : "Listo"}</div>`)}<div class="sheet"><div class="in">${big(s.score)}
${s.askTie ? `<div class="tie"><h2>¿Con cuál te quedas?</h2><div class="acts">${[0, 1].map((j) => `<button class="b big" style="background:${g.sides[j].c};color:${g.sides[j].ink};border-color:transparent" data-p="${j}">${g.sides[j].name}</button>`).join("")}</div></div>` : ""}
${rows((r) => picks[r], (r, p) => (p === null ? "Pasas" : r + 1))}</div></div>${s.done ? `<footer class="pf"><a class="b p" href="#fin">Ver el resultado</a></footer>` : foot(s)}`;
}
function playC(s) {
  const lean = Math.max(-19, Math.min(19, ((s.score[0] - s.score[1]) / n) * 55));
  return `<div class="land" role="group" aria-label="Elige una">${[0, 1].map((j) => { const x = face(s, j); return `<button class="fld f${j}" style="${vars(j)};flex:${50 + (j ? -lean : lean)} 1 0" data-p="${j}" aria-label="${x.t}. ${g.sides[j].name} lleva ${s.score[j]}"><span class="pts">${s.score[j]}</span><span class="who">${cover(g.sides[j].img)}${g.sides[j].name}</span><strong class="${x.t.length > 22 ? "lg" : ""}">${x.t}</strong></button>`; }).join("")}
<div class="hud"><a class="x" href="#crear" aria-label="Salir. Queda guardado">✕</a><span>${headline(s)}</span>${s.askTie ? "" : `<button class="lnk" data-no>Escuchar</button>`}</div></div>${foot(s)}`;
}
const PLAY = { a: playA, b: playB, c: playC };

/* ——— Resultado ——— */
const crowdWin = (r) => (g.crowd[r % g.crowd.length] > 50 ? 0 : g.crowd[r % g.crowd.length] < 50 ? 1 : null);
const crowdScore = () => [0, 1].map((j) => Array.from({ length: n }, (_, r) => crowdWin(r)).filter((w) => w === j).length);
function fillRest() { for (let r = 0; r < n; r++) if (picks[r] === undefined) { const w = crowdWin(r) ?? 0; picks[r] = r === 5 || r === 7 ? 1 - w : w; hist.push(r); } if (state().askTie) tie = 0; }
function fin() {
  if (!state().done) fillRest();
  const s = state(), w = g.sides[s.win], voted = picks.filter((p) => p !== null), same = picks.filter((p, r) => p !== null && p === crowdWin(r)).length, tied = s.score[0] === s.score[1];
  const best = picks.map((p, r) => [p, r]).filter(([p]) => p === s.win).slice(0, 3);
  return `${header}<main class="res0"><section class="win" style="${vars(s.win)}"><div class="wrap">${cover(w.img)}<div><p>${tied ? "Te quedaste con" : "En tu duelo gana"}</p><h1>${w.name}</h1><p class="sc">${s.score[s.win]}<i>a</i>${s.score[1 - s.win]}<span>${tied ? "Empate, decidido por ti" : `contra ${g.sides[1 - s.win].name}`}</span></p><div class="acts"><button class="b big inv" data-no>Compartir</button><button class="b big ln" data-a="again">Jugar otra vez</button></div></div></div></section>
<div class="wrap two"><section><h2>Cruce por cruce</h2><p class="m">Coincidiste con la mayoría en ${same} de ${voted.length}. <a class="u" href="#pagina">Ver cómo votó la gente</a></p>${rows((r) => picks[r], (r, p) => (p === null ? "Pasas" : r + 1), true)}</section>
<section><h2>Para compartir</h2><div class="story"><div style="${vars(0)};flex:${30 + s.score[0] * 5}"><b>${s.score[0]}</b><span>${g.sides[0].name}</span></div><div style="${vars(1)};flex:${30 + s.score[1] * 5}"><span>${g.sides[1].name}</span><b>${s.score[1]}</b></div><p>${best.length ? `Me quedo con ${best.map(([, r]) => it(s.win, r).t).join(", ")}` : ""}</p><small>music-platform/duelo/ejemplo</small></div></section></div></main>`;
}

/* ——— Página de la comunidad ——— */
const split = (r) => { const a = g.crowd[r % g.crowd.length]; return `<span class="pc">${a}<i>–</i>${100 - a}</span>`; };
function pagina() {
  const seen = state().done || peek, cs = crowdScore(), even = cs[0] === cs[1];
  return `${header}<main class="wrap page"><a class="back" href="#inicio">← Torneos</a><h1>${g.sides[0].name} contra ${g.sides[1].name}</h1><p class="m sub">${plural(n, CR)} de ${g.unit[1]}. Lo jugaron ${g.plays} personas.</p>
<div class="acts"><button class="b p big" data-a="${state().done ? "again" : "resume"}">${state().done ? "Jugar otra vez" : hist.length ? "Seguir jugando" : "Jugar"}</button><button class="b big" data-no>Compartir</button>${seen ? "" : `<button class="lnk" data-a="peek">Ver el resultado sin jugar</button>`}</div>${swap()}
${big(seen ? cs : null, seen ? (even ? "La comunidad está en empate" : `La comunidad se queda con ${g.sides[cs[0] > cs[1] ? 0 : 1].name}`) : "El resultado de la comunidad aparece cuando termines el tuyo")}
${seen ? rows((r) => crowdWin(r) ?? undefined, split, true) + `<p class="m">Los números son el porcentaje de votos de cada lado.</p>` : ""}</main>`;
}

/* ——— En vivo ——— */
function vivo() {
  const done = Object.keys(live).length, left = n - done, cs = crowdScore(), hit = Object.entries(live).filter(([r, p]) => crowdWin(+r) === p).length;
  return `${header}<main class="wrap page lv"><div class="lvh"><div><h1>${g.sides[0].name} contra ${g.sides[1].name}</h1><p class="m sub">${closed ? "Terminó hoy a las 21:00." : "Todos los cruces están abiertos. Puedes cambiar tus votos hasta el cierre."}</p></div><p class="clock">${closed ? "Cerrado" : "Cierra en <b>5 h 12 min</b>"}</p></div>
${big(closed ? cs : null, closed ? (cs[0] === cs[1] ? "Terminó en empate" : `Ganó ${g.sides[cs[0] > cs[1] ? 0 : 1].name}${done ? `. Acertaste ${hit} de ${done}` : ""}`) : "El marcador se revela al cierre")}
${rows((r) => (closed ? crowdWin(r) ?? undefined : live[r]), (r, p) => (closed || p !== undefined ? split(r) : r + 1), closed)}
<div class="lvtry"><button class="b" data-a="close">${closed ? "Volver a la votación abierta" : "Adelantar al cierre"}</button><span class="m">Solo para probar la maqueta.</span></div>
${closed ? "" : `<div class="dock"><span>${left ? `Te ${left === 1 ? "falta" : "faltan"} <b>${left}</b> de ${n}` : "Votaste todo. El resultado sale a las 21:00."}</span>${left ? `<button class="b p" data-a="next">Siguiente sin votar</button>` : ""}</div>`}</main>`;
}

/* ——— Render y acciones ——— */
const VIEWS = { inicio: ["Propuestas", inicio], ficha: ["Desde la ficha", ficha], crear: ["Crear", crear], a: ["A · Marcador", 0], b: ["B · Dos listas", 0], c: ["C · Terreno", 0], fin: ["Resultado", fin], pagina: ["Comunidad", pagina], vivo: ["En vivo", vivo] };
const now = () => (VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : "inicio");
function render(focus) {
  const v = now(), play = PLAY[v], keep = document.querySelector(".sheet")?.scrollTop;
  if (play && v !== "b" && state().done) reset();
  document.body.classList.toggle("play", !!play);
  $("app").innerHTML = play ? `<div class="game g-${v}">${play(state())}</div>` : VIEWS[v][1]();
  $("nav").innerHTML = Object.entries(VIEWS).map(([k, [t]]) => `<a href="#${k}" ${k === v ? "aria-current='page'" : ""}>${t}</a>`).join("");
  $("nav").querySelector("[aria-current]").scrollIntoView({ block: "nearest", inline: "center" });
  if (keep && document.querySelector(".sheet")) document.querySelector(".sheet").scrollTop = keep;
  if (focus) document.querySelector(focus)?.focus({ preventScroll: true });
}
let timer;
function toast(t) { $("toast").textContent = t; $("toast").hidden = false; clearTimeout(timer); timer = setTimeout(() => ($("toast").hidden = true), 2600); }
function vote(p) {
  if (busy) return;
  const s = state();
  if (s.done) return;
  busy = true;
  document.querySelectorAll("#app .card, #app .fld").forEach((e) => e.classList.add(+e.dataset.p === p ? "w" : p === null ? "" : "l"));
  setTimeout(() => {
    busy = false;
    if (s.askTie) tie = p; else { picks[s.cur] = p; hist.push(s.cur); }
    if (state().done) location.hash = "fin"; else render(p === null ? "" : `[data-p="${p}"]`);
  }, still ? 60 : 380);
}
const ACT = {
  undo() { if (busy || !hist.length) return; if (tie !== null) tie = null; else picks[hist.pop()] = undefined; render(); },
  skip() { vote(null); toast("Este cruce no suma para nadie."); },
  create() { reset(); live = {}; location.hash = last; },
  again() { reset(); location.hash = last; },
  resume() { location.hash = last; },
  peek() { peek = true; render(); },
  close() { closed = !closed; render(); scrollTo(0, 0); },
  next() { const e = document.querySelector(".vs2 .open"); e?.scrollIntoView({ block: "center", behavior: still ? "auto" : "smooth" }); e?.querySelector("button").focus({ preventScroll: true }); },
};
document.addEventListener("change", (e) => {
  const d = e.target.dataset;
  if (e.target.id === "ej") { load(e.target.value); render("#ej"); }
  else if (d.off) { const [j, i] = d.off.split("-").map(Number), was = n === cap(); off[j].has(i) ? off[j].delete(i) : off[j].add(i); if (was) n = cap(); edited(); render(`#k${d.off}`); }
});
document.addEventListener("click", (e) => {
  const t = e.target.closest("button, a[data-game]");
  if (!t) return;
  const d = t.dataset;
  if (d.game) { load(d.game); if (t.tagName === "BUTTON") render(`[data-game="${d.game}"]`); }
  else if (d.a) ACT[d.a]();
  else if (d.p) vote(+d.p);
  else if (d.n) { n += +d.n; reset(); live = {}; sel = null; render(`[data-n="${d.n}"]`); }
  else if (d.mode) { mode = d.mode; edited(); render(`[data-mode="${d.mode}"]`); }
  else if (d.sw) {
    const [j, r] = d.sw.split("-").map(Number), [j0, r0] = sel ? sel.split("-").map(Number) : [];
    if (sel === d.sw) sel = null;
    else if (sel && j0 === j) { [lanes[j][r], lanes[j][r0]] = [lanes[j][r0], lanes[j][r]]; sel = null; reset(); live = {}; }
    else sel = d.sw;
    render(`[data-sw="${d.sw}"]`);
  } else if (d.r) {
    const [r, j] = d.r.split("-").map(Number);
    if (now() === "vivo") live[r] = j; else { if (picks[r] === undefined) hist.push(r); picks[r] = j; tie = null; }
    render(`[data-r="${d.r}"]`);
  } else if ("no" in d) toast("No está dibujado en esta maqueta.");
});
document.addEventListener("keydown", (e) => {
  if (!PLAY[now()] || e.ctrlKey || e.metaKey) return;
  if (e.key === "z") return ACT.undo();
  const p = { ArrowLeft: 0, ArrowRight: 1 }[e.key];
  if (p !== undefined && now() !== "b") { e.preventDefault(); vote(p); }
});
addEventListener("hashchange", () => { if (PLAY[now()]) last = now(); render(); scrollTo(0, 0); });
last = "c";
load("sabrina");
render();
