// «El que gana sigue»: una sola partida que comparten las tres propuestas de pantalla. La vista va en el hash.
const PH = {
  "Sabrina Carpenter": ["sabrinacarpenter", "Raph_PH · CC BY 2.0"], "Dua Lipa": ["dualipa", "Harald Krichel · CC BY-SA 4.0"],
  Lorde: ["lorde", "Raph_PH · CC BY 4.0"], "Taylor Swift": ["taylorswift", "iHeartRadioCA · CC BY 3.0"],
  "Chappell Roan": ["chappellroan", "Raph_PH · CC BY 4.0"], "Kendrick Lamar": ["kendricklamar", "Fuzheado · CC BY-SA 4.0"],
  "Fiona Apple": ["fionaapple", "Sachyn · CC BY-SA 3.0"], "Tame Impala": ["tameimpala", "Abby Gillardi · CC BY 2.0"], Radiohead: ["radiohead", "Raph_PH · CC BY 4.0"],
};
const HUE = { "Olivia Rodrigo": "#5a3a6a", "Beyoncé": "#6b4a2f", "Billie Eilish": "#3c5a3a" };
const START = ["Olivia Rodrigo", "Sabrina Carpenter", "Dua Lipa", "Beyoncé", "Lorde", "Taylor Swift", "Billie Eilish", "Fiona Apple", "Chappell Roan", "Tame Impala", "Kendrick Lamar", "Radiohead"];
// De menor a mayor nota de ejemplo: así entran con «Los fuertes al final».
const BYNOTE = ["Tame Impala", "Dua Lipa", "Olivia Rodrigo", "Sabrina Carpenter", "Billie Eilish", "Taylor Swift", "Chappell Roan", "Lorde", "Beyoncé", "Radiohead", "Fiona Apple", "Kendrick Lamar"];
const SAMPLE = ["Olivia Rodrigo", "Dua Lipa", "Dua Lipa", "Dua Lipa", "Dua Lipa", "Billie Eilish", "Fiona Apple", "Chappell Roan", "Chappell Roan", "Kendrick Lamar", "Kendrick Lamar"];
// Partida de 32: con más de 14 la torre no dibuja a todos (towerLong).
const BIG = [...START.slice(0, 5), "Rosalía", "Lady Gaga", "Björk", "SZA", "Taylor Swift", "Bad Bunny", "Adele", "Billie Eilish", "Fiona Apple", "Rihanna", "The Weeknd", "Chappell Roan", "Charli XCX", "Frank Ocean", "Tame Impala", "Karol G", "Mitski", "Kendrick Lamar", "Harry Styles", "Bruno Mars", "Radiohead", "Lana Del Rey", "Shakira", "Arctic Monkeys", "Doechii", "Tyla", "Coldplay"];
const BIGLOG = ["Olivia Rodrigo", "Dua Lipa", "Dua Lipa", "Lorde", "Rosalía", "Rosalía", "Björk", "Björk", "Björk", "Björk", "Björk", "Björk"];
let saved = null;
const TITLE = "Mis artistas de cabecera";
let order = [...START], log = SAMPLE.slice(0, 4), mode = "azar", busy = false, entering = null;

const face = (n) => n ? `<span class="face" style="--hue:${HUE[n] ?? "#444"}">${PH[n] ? `<img src="img/${PH[n][0]}.webp" alt="">` : `<b aria-hidden="true">${n.split(" ").map((w) => w[0]).join("").slice(0, 2)}</b>`}</span>` : `<span class="face q"><b>?</b></span>`;
const total = () => order.length - 1;
const plural = (k, one, many) => `${k} ${k === 1 ? one : many}`;

// Reglas: el duelo i enfrenta a quien ganó el anterior con el participante i + 1; el ganador no cambia de lado.
function state() {
  let side = [order[0], order[1]], king = null, run = 0;
  const reigns = [];
  log.forEach((w, i) => {
    const loser = side[0] === w ? side[1] : side[0];
    if (w === king) { run++; reigns.at(-1).beat.push(loser); } else { king = w; run = 1; reigns.push({ n: w, beat: [loser] }); }
    if (i + 2 < order.length) side = side.map((n) => (n === w ? n : order[i + 2]));
  });
  const best = reigns.reduce((a, r) => (!a || r.beat.length > a.beat.length ? r : a), null);
  return { side, king, run, reigns, best, i: log.length, done: log.length >= total() };
}

const header = `<header class="site-header"><div class="bar"><span class="brand"><i>♪</i> music-platform</span><nav class="site-nav"><a>Explorar</a><a>Listas</a><a aria-current="page">Torneos</a><a>Comunidad</a></nav><span class="hsearch">Buscar artistas <kbd>/</kbd></span><span class="acct">Mi cuenta</span></div></header>`;

/* ——— Portada ——— */
const prop = (id, name, img, text, pros) => `<section class="prop"><a href="#${id}"><img src="shots/${id}.jpg" width="1280" height="800" alt="Pantalla de la propuesta ${name}"></a><div><h3>${name}</h3><p>${text}</p><p class="m">${pros}</p><div class="acts"><a class="b ${id === "a" ? "p" : ""}" href="#${id}">Jugar</a></div></div></section>`;
const inicio = () => `<main class="doc"><h1>El que gana sigue</h1>
<p class="lead">Dos participantes, eliges uno. El que pierde se va y entra otro a retar al que ganó, hasta que no queda nadie. Es un formato más de Torneos, junto a Cuadro, En vivo, Liga y Enfrentamiento.</p>
<div class="acts"><a class="b p big" href="#crear">Empezar por crear uno</a><a class="b big" href="#a">Ir directo a jugar</a></div>
<h2>Tres formas de jugarlo</h2><p>Las tres comparten la partida: puedes cambiar de una a otra en la barra de abajo sin perder lo elegido.</p>
${prop("a", "A · Escenario (recomendada)", "", "Dos fotos a pantalla completa, como hoy se juega un cuadro. El ganador no se mueve de su lado y lleva la cuenta de su racha; el rival nuevo entra por el otro.", "A favor: ya se conoce, reutiliza la pantalla actual y la racha se entiende sin explicarla. En contra: no se ve de un vistazo a quiénes ya eliminaste.")}
${prop("b", "B · Torre", "", "A un lado, la torre de participantes: los que cayeron, quién reina y cuántos faltan, tapados.", "A favor: da sensación de avance y es la más parecida a una torre de rivales. En contra: quita espacio a las fotos, y con más de 20 participantes la torre ya no cabe entera: se resume, como en «B con 32».")}
${prop("c", "C · Entrevista", "", "Un encuadre vertical con la pregunta en grande, pensado para grabar la pantalla y subirla.", "A favor: es el formato de las redes tal cual. En contra: en escritorio deja mucho vacío y las fotos quedan chicas. Podría ser después una vista «Para grabar» dentro de A.")}
<h2>Reglas que proponen las maquetas</h2><ul class="t">
<li><b>De 4 a 64 participantes, el número que sea.</b> Con 12 son 11 duelos. No hay cuadro ni pases directos.</li>
<li><b>El siguiente está tapado.</b> Solo se sabe cuántos faltan.</li>
<li><b>El orden importa.</b> El último en entrar se corona con un solo duelo. Por eso se elige al crear: al azar, los fuertes al final o a mano. Es el mismo para todos los que lo jueguen.</li>
<li><b>Al azar, tampoco lo ve quien lo crea.</b> Así la sorpresa también es suya.</li>
<li><b>La racha más larga se premia aparte del campeón.</b> Compensa el peso del orden y da otra cosa que contar.</li>
<li><b>«No conozco al nuevo»</b> deja a quien venía ganando y no cuenta como voto.</li>
<li><b>Se deshace de a un duelo.</b> Cambiar uno anterior alteraría todos los que siguen.</li></ul>
<h2>Sin dibujar</h2><ul class="t"><li>Con muchos participantes, los puntos de avance pasarían a ser una barra.</li><li>«Escuchar» iría en cada lado, igual que hoy.</li><li>Sin foto libre, la app usa una carátula; aquí se ven iniciales.</li><li>Con discos y canciones funciona igual, con la carátula a 250 px como máximo.</li></ul>
<h2>Créditos de las fotos</h2><p class="m" style="font-size:14px">${Object.entries(PH).map(([n, p]) => `${n}: ${p[1]}`).join(" / ")}. Wikimedia Commons, recortadas. Las partidas y cifras son de ejemplo.</p></main>`;

/* ——— Crear ——— */
const MODES = { azar: "Al azar", fuertes: "Los fuertes al final", mano: "A mano" };
function crear() {
  const hide = mode === "azar", v = (i) => (hide ? null : order[i]);
  return `${header}<main class="wrap page"><a class="back" href="#inicio">← Torneos</a><h1>Crear un «El que gana sigue»</h1>
<div class="make"><div>
<div class="field"><h2>Qué se enfrenta</h2><div class="seg"><button aria-pressed="true">Artistas</button><button aria-pressed="false" data-no>Discos</button><button aria-pressed="false" data-no>Canciones</button></div></div>
<div class="field"><h2>Quiénes <span class="m">${order.length} de 64</span></h2><div class="fake">Buscar un artista para agregarlo</div><ul class="chips">${[...order].sort().map((n) => `<li>${face(n)}${n}<button data-del="${n}" aria-label="Quitar a ${n}" ${order.length <= 4 ? "disabled" : ""}>✕</button></li>`).join("")}</ul>
${order.length < 12 ? `<button class="lnk" data-a="refill">Volver a los 12 de ejemplo</button>` : ""}</div>
<div class="field"><h2>En qué orden entran <details class="help"><summary aria-label="Ayuda sobre el orden">?</summary><p>Quien entra al final necesita ganar menos duelos. El orden es el mismo para todos los que jueguen este torneo.</p></details></h2><div class="seg">${Object.entries(MODES).map(([k, t]) => `<button data-mode="${k}" aria-pressed="${mode === k}">${t}</button>`).join("")}</div></div>
<div class="acts"><button class="b p big" data-a="create">Crear y jugar</button><span class="m">Solo lo ves tú hasta que lo publiques.</span></div></div>
<aside class="prev"><h2>${plural(total(), "duelo", "duelos")}, un campeón</h2>
<div class="first"><div>${face(v(0))}${v(0) ?? "Sorpresa"}</div><i>o</i><div>${face(v(1))}${v(1) ?? "Sorpresa"}</div></div>
${hide ? `<p class="m" style="margin-top:14px">El orden se sortea al crearlo. Nadie sabe quién viene, tampoco tú.</p>` : `<p class="m" style="margin:14px 0 8px">Después van entrando:</p><ol class="queue">${order.slice(2).map((n, i) => `<li><span class="n">${i + 3}</span>${face(n)}<span class="nm">${n}</span>${mode === "mano" ? `<button data-up="${i + 2}" aria-label="Subir a ${n}">↑</button><button data-down="${i + 2}" aria-label="Bajar a ${n}" ${i + 3 >= order.length ? "disabled" : ""}>↓</button>` : ""}</li>`).join("")}</ol>`}</aside></div></main>`;
}

/* ——— Jugar ——— */
const runText = (s) => `<b>${s.run}</b> ${s.run === 1 ? "ganado" : "seguidos"}`;
function half(s, j) {
  const n = s.side[j], k = n === s.king;
  return `<button class="half ${j ? "r" : "l"} ${entering === n ? "new" : ""}" style="--hue:${HUE[n] ?? "#222"}" data-n="${n}" aria-label="Elegir a ${n}${k ? `, lleva ${s.run}` : ""}">${face(n)}<span class="cap">${k ? `<span class="run">${runText(s)}</span>` : ""}<strong>${n}</strong>${s.king && !k ? "<small>Entra a retar</small>" : ""}</span></button>`;
}
const arena = (s) => `<div class="arena" role="group" aria-label="${s.side[0]} o ${s.side[1]}">${half(s, 0)}<span class="vs" aria-hidden="true">o</span>${half(s, 1)}${s.side.some((n) => PH[n]) ? `<span class="cr">Fotos: ${s.side.filter((n) => PH[n]).map((n) => PH[n][1]).join(" / ")}</span>` : ""}</div>`;
function tower(s) {
  return `<ol aria-label="Participantes">${order.map((n, i) => {
    const seen = i <= s.i + 1, king = n === s.king, now = s.side.includes(n);
    return `<li class="${!seen ? "" : king ? "king" : now ? "now" : "out"}">${face(seen ? n : null)}<span class="nm">${seen ? n : i === s.i + 2 ? "El siguiente" : ""}</span>${king ? `<small>${s.run}</small>` : ""}</li>`;
  }).join("")}</ol>`;
}
// Torre larga: siempre a la vista el duelo y los últimos que cayeron; el resto se resume en un número y se abre con un toque.
function towerLong(s) {
  const out = log.map((w, i) => { const a = i ? log[i - 1] : order[0]; return w === a ? order[i + 1] : a; }).reverse();
  const now = s.side.find((n) => n !== s.king), hidden = order.length - s.i - 2, near = out.slice(0, 5), rest = out.slice(5);
  const row = (n, c, extra = "") => `<li class="${c}">${face(n)}<span class="nm">${n ?? "El siguiente"}</span>${extra}</li>`;
  return `<div class="long">${hidden ? `<p class="left"><b>${hidden}</b> por entrar</p>` : `<p class="left">No queda nadie más</p>`}<ul>${hidden ? row(null, "next") : ""}${row(now, "now")}${s.king ? row(s.king, "king", `<small>${s.run}</small>`) : row(s.side[0], "now")}</ul>
<div class="fallen"><h3>Cayeron ${out.length || ""}</h3><ul>${near.map((n) => row(n, "out")).join("")}</ul>${out.length ? `<button class="more ${rest.length ? "" : "few"}" data-a="fallen" aria-label="Ver a los que cayeron: ${out.length}"><span class="pile wide">${rest.slice(0, 5).map(face).join("")}</span><span class="pile slim">${near.map(face).join("")}</span>Ver a todos</button>` : ""}</div></div>
<dialog id="fallen"><h2>Cayeron ${out.length}</h2><ul class="chips">${out.map((n) => `<li>${face(n)}<span style="padding-right:12px">${n}</span></li>`).join("")}</ul><form method="dialog"><button class="b">Cerrar</button></form></dialog>`;
}
function say(s, j) {
  const n = s.side[j], k = s.king ? n === s.king : j === 0;
  return `<button class="say ${k ? "k" : "c"} ${entering === n ? "new" : ""}" data-n="${n}" aria-label="Elegir a ${n}">${face(n)}<strong>${n}</strong>${n === s.king ? `<em>${s.run === 1 ? "Ganó 1" : `Lleva ${s.run} seguidos`}</em>` : ""}</button>`;
}
function jugar(v) {
  const s = state(), left = total() - s.i - 1;
  const stage = v === "a" ? arena(s) : v[0] === "b" ? `<div class="tower">${order.length > 14 ? towerLong(s) : tower(s)}${arena(s)}</div>` : `<div class="talk"><div class="vert">${say(s, 0)}<div class="or"><small>${s.i + 1}/${total()}</small>o<small>${left ? `faltan ${left}` : "última"}</small></div>${say(s, 1)}</div></div>`;
  return `<div class="game"><header class="ph"><div><a class="x" style="display:grid;place-items:center" href="#crear" aria-label="Salir. Queda guardado">✕</a><span>${TITLE}</span></div>
<div class="mid">${left ? `Duelo ${s.i + 1} de ${total()}` : "Último duelo"}${total() > 14 ? `<div class="prog" aria-hidden="true"><i style="width:${(s.i / total()) * 100}%"></i></div>` : ""}<div class="dots" aria-hidden="true">${total() > 14 ? "" : Array.from({ length: total() }, (_, i) => `<i class="${i < s.i ? "d" : i === s.i ? "c" : ""}"></i>`).join("")}</div></div>
<div class="rec">${s.best ? `Mejor racha<br><b>${s.best.n}, ${s.best.beat.length}</b>` : ""}</div></header>${stage}
<footer class="pf"><button class="lnk" data-a="undo" ${s.i ? "" : "disabled"}>Deshacer<kbd>Z</kbd></button><button class="lnk" data-a="skip">${s.king ? `No conozco a ${s.side.find((n) => n !== s.king)}` : "No conozco a ninguno"}</button></footer></div>`;
}

/* ——— Final ——— */
function fin() {
  if (!state().done) { order = [...START]; log = [...SAMPLE]; }
  const s = state(), c = s.king, own = s.best.n === c;
  return `${header}<main class="wrap page"><a class="back" href="#torneo">← Página del torneo</a>
<section class="champ">${face(c)}<div><p class="lb">Quedó en pie en ${TITLE}</p><h1>${c}</h1><p class="s">${s.run === 1 ? "Entró al final y ganó el último duelo." : `Ganó los últimos ${s.run} duelos.`}</p>
<div class="best">${face(s.best.n)}<span class="m">${own ? "También tiene la mejor racha" : "La mejor racha fue de"}<b style="color:var(--paper)">${own ? plural(s.run, "duelo", "duelos seguidos") : `${s.best.n}, con ${s.best.beat.length}`}</b></span></div>
<div class="acts"><button class="b p big" data-no>Compartir</button><button class="b big" data-a="again">Jugar otra vez</button></div></div></section>
<div class="two"><section><h2>Así fue la cadena</h2><ol class="reigns">${s.reigns.map((r, i) => `<li class="${r === s.best ? "max" : ""} ${i === s.reigns.length - 1 ? "last" : ""}"><div class="who">${face(r.n)}<span><b>${r.n}</b><small>${plural(r.beat.length, "duelo ganado", "duelos ganados")}${i === s.reigns.length - 1 ? ", sigue en pie" : ""}</small></span></div><ul class="fell" aria-label="Le ganó a">${r.beat.map((n) => `<li>${face(n)}${n}</li>`).join("")}</ul></li>`).join("")}</ol></section>
<section><h2>Para compartir</h2><div class="story">${face(c)}<div><p>El que gana sigue</p><strong>${c}</strong><p>${own ? `Ganó ${s.run} seguidos y nadie pudo sacarle el puesto.` : `Nadie pudo sacarle el puesto. ${s.best.n} aguantó ${s.best.beat.length}.`}</p><small>¿Y tú, con quién terminas?</small></div></div></section></div></main>`;
}

/* ——— Página del torneo ——— */
const COMMUNITY = [["Kendrick Lamar", 9], ["Chappell Roan", 6], ["Radiohead", 5], ["Fiona Apple", 3], ["Beyoncé", 1]], RUNS = [["Beyoncé", 8, "la partida de ana.m"], ["Dua Lipa", 6, "la partida de teo"], ["Fiona Apple", 5, "la partida de luz_r"]];
const torneo = () => `${header}<main class="wrap page"><a class="back" href="#inicio">← Torneos</a><h1>${TITLE}</h1><p class="m" style="margin:8px 0 22px;font-size:17px">El que gana sigue, con 12 artistas. Lo jugaron 24 personas, todas con el mismo orden.</p>
<div class="acts"><button class="b p big" data-a="again">Jugarlo</button><button class="b big" data-no>Compartir</button></div>
<section class="sec"><h2>Con quién termina la gente</h2><ol class="bars">${COMMUNITY.map(([n, k]) => `<li>${face(n)}<span>${n}</span><i style="width:${(k / 9) * 100}%"></i><span>${k} de 24</span></li>`).join("")}</ol></section>
<section class="sec"><h2>Las rachas más largas</h2><ol class="kings">${RUNS.map(([n, k, w]) => `<li>${face(n)}<span>${n}, ${k} seguidos<small>En ${w}</small></span></li>`).join("")}</ol></section>
<p class="m" style="margin-top:34px;font-size:14px">Cifras de ejemplo.</p></main>`;

/* ——— Render y acciones ——— */
const VIEWS = { inicio: ["Propuestas", inicio], crear: ["Crear", crear], a: ["A · Escenario", () => jugar("a")], b: ["B · Torre", () => jugar("b")], b32: ["B con 32", () => jugar("b32")], c: ["C · Entrevista", () => jugar("c")], fin: ["Final", fin], torneo: ["Página del torneo", torneo] };
const $ = (id) => document.getElementById(id);
const now = () => (VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : "inicio");
const isPlay = (v) => /^(a|b|c|b32)$/.test(v);
function render() {
  const v = now(), play = isPlay(v);
  if (v === "b32") { saved ??= { order, log }; if (order.length !== BIG.length) { order = [...BIG]; log = [...BIGLOG]; } }
  else if (v !== "fin" && saved) { ({ order, log } = saved); saved = null; }
  if (play && state().done) log = [];
  document.body.classList.toggle("play", play);
  $("app").innerHTML = VIEWS[v][1]();
  $("nav").innerHTML = Object.entries(VIEWS).map(([k, [t]]) => `<a href="#${k}" ${k === v ? "aria-current='page'" : ""}>${t}</a>`).join("");
  entering = null;
}
let timer;
function toast(t) { $("toast").textContent = t; $("toast").hidden = false; clearTimeout(timer); timer = setTimeout(() => ($("toast").hidden = true), 2600); }
const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
let last = "a";
function choose(n) {
  if (busy) return;
  busy = true;
  document.querySelectorAll("#app [data-n]").forEach((e) => e.classList.add(e.dataset.n === n ? "w" : "out"));
  setTimeout(() => {
    busy = false;
    log.push(n);
    const s = state();
    if (s.done) return (location.hash = "fin");
    entering = s.side.find((x) => x !== n);
    render();
  }, still ? 200 : 620);
}
function sort(m) {
  mode = m;
  if (m === "fuertes") order = BYNOTE.filter((n) => order.includes(n));
}
const ACT = {
  undo() { if (!busy && log.length) { log.pop(); render(); } },
  skip() { const s = state(); choose(s.king ?? s.side[0]); toast("No cuenta como voto."); },
  refill() { order = [...START]; sort(mode); render(); },
  create() { if (mode === "azar") order = order.map((n) => [Math.random(), n]).sort((x, y) => x[0] - y[0]).map((x) => x[1]); log = []; location.hash = "a"; },
  fallen() { $("fallen").showModal(); },
  again() { log = []; location.hash = last; },
};
document.addEventListener("click", (e) => {
  const t = e.target.closest("button");
  if (!t) return;
  const d = t.dataset;
  if (d.a) ACT[d.a]();
  else if (d.n) choose(d.n);
  else if (d.mode) { sort(d.mode); log = []; render(); }
  else if (d.del) { order = order.filter((n) => n !== d.del); log = []; render(); }
  else if (d.up || d.down) { const i = +(d.up ?? d.down), j = d.up ? i - 1 : i + 1; [order[i], order[j]] = [order[j], order[i]]; log = []; render(); }
  else if ("no" in d) toast("No está dibujado en esta maqueta.");
});
document.addEventListener("keydown", (e) => {
  if (!isPlay(now())) return;
  if (document.querySelector("dialog[open]")) return;
  if (e.key === "z") return ACT.undo();
  const h = document.querySelectorAll("#app [data-n]"), i = { ArrowLeft: 0, ArrowUp: 0, ArrowRight: 1, ArrowDown: 1 }[e.key];
  if (i !== undefined && h[i]) { e.preventDefault(); choose(h[i].dataset.n); }
});
addEventListener("hashchange", () => { if (isPlay(now())) last = now(); render(); scrollTo(0, 0); });
render();
