// Página del torneo en vivo: motor común de las tres propuestas (VARIANT a|b|c). Se puede votar; nada se guarda.
// ?t=pop|glam|disc (torneo) · &s=soon|open|voted|end (momento) · &anon=1 (sin sesión) · &shot=1 (sin barra)
const Q = new URLSearchParams(location.search), V = window.VARIANT, SHOT = Q.has("shot"), ANON = Q.has("anon");
const T = Q.get("t") ?? "pop", S0 = Q.get("s") ?? "open", isDisc = T === "disc";
const DISC = window.DISCS.motley.filter((d) => !d.ep).slice(0, 8), COVER = Object.fromEntries(DISC.map((d) => [d.t, d]));
const DATA = {
  pop: { title: "Torneo de artistas", seeds: ["Chappell Roan", "Sabrina Carpenter", "Olivia Rodrigo", "Dua Lipa"], start: 1, len: "3 días", left: 2 * 864e5 + 86222e3, dates: ["jue 24", "dom 27"] },
  glam: { title: "Glam metal: la copa", seeds: ["Quiet Riot", "Ratt", "Def Leppard", "Bon Jovi", "Mötley Crüe", "Dokken", "Warrant", "W.A.S.P.", "Whitesnake", "Poison", "Europe", "KIX", "Keel", "FireHouse", "Winger", "L.A. Guns"], start: 2, len: "1 día", left: 82751e3, dates: ["lun 21", "mar 22", "mié 23", "jue 24"] },
  disc: { title: "Discos de Mötley Crüe", seeds: DISC.map((d) => d.t), start: 1, len: "1 hora", left: 2712e3, dates: ["18:00", "19:00", "20:00"] },
}[T];
const seeds = DATA.seeds, N = seeds.length, R = Math.log2(N), NOUN = isDisc ? "discos" : "artistas";
const POS = { 4: [1, 4, 2, 3], 8: [1, 8, 4, 5, 2, 7, 3, 6], 16: [1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11] };
const STAGE = { 2: "Final", 4: "Semifinales", 8: "Cuartos de final", 16: "Octavos de final" }, stage = (r) => STAGE[N >> (r - 1)];
const NEXT = { 2: "La final empieza", 4: "Las semifinales empiezan", 8: "Los cuartos empiezan" };
const HUES = ["#6b4a2f", "#3f5a5a", "#5a3a4a", "#4a5230", "#4a4468", "#6a3d33", "#2f5068", "#5c5228"];
const h = (n) => [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7), hue = (n) => HUES[h(n) % 8];
const ini = (n) => (n === "W.A.S.P." ? "W" : n.replace(/[^\p{L} ]/gu, "").split(" ").filter(Boolean).map((w) => w[0]).slice(0, 2).join("").toUpperCase());
const src = (n) => (isDisc ? `../artist-community-2026-12/covers/${COVER[n].c}` : PH[n] ? `../tournaments-2026-12/img/${PH[n].f}` : null);
const face = (n) => `<span class="face" style="--hue:${hue(n)}">${src(n) ? `<img src="${src(n)}" alt="">` : `<b>${ini(n)}</b>`}</span>`;
const seed = (n) => seeds.indexOf(n) + 1, key = (r, s) => `${r}:${s}`;
const EAR = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/></svg>`;

let cur = DATA.start, screen = S0, mine = {}, wins = {}, at = 0, tab = null, invite = null, tip = false, end = Date.now() + DATA.left, justClosed = null;
const entrant = (r, s, d) => (r === 1 ? seeds[POS[N][s * 2 + d] - 1] : (wins[key(r - 1, s * 2 + d)] ?? null));
const match = (r, s) => { const a = entrant(r, s, 0), b = entrant(r, s, 1); return { r, s, a, b, w: wins[key(r, s)] ?? null, me: mine[key(r, s)] ?? null }; };
const round = (r) => Array.from({ length: N >> r }, (_, s) => match(r, s)), all = () => Array.from({ length: R }, (_, i) => round(i + 1)).flat();
function tally(m) {
  const x = 9 + (h(m.a + m.b) % 14), base = { a: x, b: 6 + (h(m.b + m.a) % 17) };
  if (m.me === m.a) base.a++; if (m.me === m.b) base.b++;
  const n = base.a + base.b, pa = Math.round((base.a / n) * 100);
  return { n, [m.a]: pa, [m.b]: 100 - pa };
}
const winner = (m) => { const t = tally(m); return t[m.a] === t[m.b] ? (seed(m.a) < seed(m.b) ? m.a : m.b) : t[m.a] > t[m.b] ? m.a : m.b; };
const closeRound = (r) => round(r).forEach((m) => (wins[key(r, m.s)] = winner(m)));
for (let r = 1; r < cur; r++) { round(r).forEach((m, i) => i % 3 && !ANON && (mine[key(r, m.s)] = m.a)); closeRound(r); }
if (screen === "soon") { cur = 1; wins = {}; mine = {}; end = Date.now() + 9e6; }
if (screen === "voted") round(cur).forEach((m, i) => (mine[key(cur, m.s)] = i % 2 ? m.b : m.a));
if (screen === "end") { while (cur <= R) { round(cur).forEach((m) => !ANON && (mine[key(cur, m.s)] = h(m.a) % 2 ? m.a : m.b)); closeRound(cur++); } cur = R; }
const champ = () => wins[key(R, 0)] ?? null, live = () => screen === "open" || screen === "voted";
const now = () => round(cur), left = () => now().filter((m) => !m.me).length;

/* ——— Votar ——— */
function side(m, n) {
  const t = tally(m), show = !!m.me && live();
  return `<div class="sd2 ${isDisc ? "cv" : ""} ${live() ? "" : "off"} ${m.me === n ? "mine" : show ? "other" : ""}" style="--hue:${hue(n)}">${face(n)}<button class="hit" ${live() ? "" : "disabled"} data-v="${m.s}" data-n="${n}" aria-pressed="${m.me === n}" aria-label="Votar por ${n}${show ? `, ${t[n]} %` : ""}">${show ? `<span class="pct">${t[n]}%</span>` : ""}<strong>${n}</strong>${isDisc ? `<small>${COVER[n].y}</small>` : ""}</button>${show ? `<span class="bar2"><i style="width:${t[n]}%"></i></span>` : ""}<button class="ls" aria-label="Escuchar: ${n}" title="Escuchar">${EAR}</button></div>`;
}
const duo = (m) => `<div class="duo ${m.me ? "v" : ""}" role="group" aria-label="${m.a} contra ${m.b}">${side(m, m.a)}<span class="vs" aria-hidden="true">VS</span>${side(m, m.b)}</div>`;
const inv = (m) => (invite && invite.s === m.s ? `<div class="inv" role="status">Entra para votar por ${invite.n}<span class="acts"><a class="b" style="display:inline-flex;align-items:center" href="#">Iniciar sesión</a><a class="b p" style="display:inline-flex;align-items:center" href="#">Crear cuenta</a></span></div>` : "");
const foot = (m) => `<div class="ft"><span>${screen === "soon" ? "Se abre al empezar" : `${tally(m).n} votos`}</span><a href="#">Comentar</a></div>`;

/* ——— Cuadro ——— */
function slot(m, n) {
  if (!n) return `<span class="s tbd">Por definir</span>`;
  return `<span class="s ${m.w === n ? "won" : m.w ? "lost" : ""} ${m.me === n ? "you" : ""}">${face(n)}<span class="nm">${n}</span><span class="sd">${m.w ? `${tally(m)[n]}%` : seed(n)}</span></span>`;
}
const card = (m) => `<div class="mt ${live() && m.r === cur ? "live" : ""}">${slot(m, m.a)}${slot(m, m.b)}</div>`;
const cell = (m) => (V === "c" && m.r === cur && screen !== "end" ? `<div style="width:100%">${duo(m)}${foot(m)}${inv(m)}</div>` : card(m));
function bracket() {
  const c = champ(), rs = Array.from({ length: R - 1 }, (_, i) => i + 1), big = V === "c" && screen !== "end";
  const fr = (r) => (big && r === cur ? (N === 4 ? "minmax(0, 2.4fr)" : "minmax(260px, 2fr)") : "minmax(0, 1fr)");
  const cols = [...rs.map(fr), big && cur === R ? "minmax(420px, 3fr)" : "minmax(150px, 1.1fr)", ...[...rs].reverse().map(fr)].join(" ");
  const col = (r, sd) => { const ms = round(r), part = sd === "L" ? ms.slice(0, ms.length / 2) : ms.slice(ms.length / 2); return `<div class="rd ${sd}"><h3>${stage(r)}</h3><div class="ms ${r === 1 ? "first" : ""} ${r === R - 1 ? "last" : ""}">${part.map((m) => `<div class="mw ${big && r === cur ? "now" : ""} ${c && m.w === c ? "hot" : ""}">${cell(m)}</div>`).join("")}</div></div>`; };
  const cup = `<div class="cup">${c ? `${face(c)}<small>Campeón</small><strong>${c}</strong>` : big && cur === R ? "" : `<div class="slot">?</div><small>Campeón</small>`}</div>`;
  const tb = tab ?? cur;
  return `<div class="bk n${R - 1}" style="--n:${R - 1};--cols:${cols}">${rs.map((r) => col(r, "L")).join("")}<div class="ctr"><div class="fin">${cup}<h3>Final</h3>${cell(match(R, 0))}</div></div>${[...rs].reverse().map((r) => col(r, "R")).join("")}</div>
  <div class="bkm"><div class="rt" role="group" aria-label="Ronda">${Array.from({ length: R }, (_, i) => `<button data-r="${i + 1}" aria-pressed="${tb === i + 1}">${stage(i + 1)}</button>`).join("")}</div><ul>${round(tb).map((m) => `<li>${cell(m)}</li>`).join("")}</ul></div>`;
}
const why = `<button class="q" data-a="tip" aria-expanded="TIP" aria-label="Cómo se decide quién avanza">?</button>`;
const board = (title) => `<section class="br"><div class="sub"><h2>${title}${why.replace("TIP", tip)}</h2>${tip ? `<p class="qt" role="status">Avanza el más votado. Si empatan, decide el enfrentamiento directo; después, la nota media de la comunidad y, al final, la siembra.</p>` : ""}</div>${bracket()}</section>`;

/* ——— Página ——— */
const site = `<header class="site-header"><div class="bar"><span class="brand"><i>♪</i> music-platform</span><nav class="site-nav"><a>Explorar</a><a>Listas</a><a aria-current="page">Torneos</a><a>Comunidad</a></nav><span class="hsearch">Buscar artistas <kbd>/</kbd></span><span class="acct">${ANON ? `Iniciar sesión <span class="btn-amber">Crear cuenta</span>` : "Mi cuenta"}</span></div></header>`;
const clock = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1e3)), p = (x) => String(x).padStart(2, "0"), d = Math.floor(s / 86400); return `${d ? `${d} d ` : ""}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
const way = () => `<ol class="way" aria-label="Rondas">${Array.from({ length: R }, (_, i) => { const r = i + 1, over = screen === "end" || r < cur, on = !over && r === cur; return `<li class="${over ? "past" : on ? "on" : ""}" ${on ? 'aria-current="step"' : ""}>${stage(r)}<small>${over ? "cerrada" : on && live() ? `se vota hasta ${DATA.dates[i]}` : `cierra ${DATA.dates[i]}`}</small></li>`; }).join("")}</ol>`;
const prog = () => { const n = now().length, k = n - left(); if (!live()) return `<span class="pg">Se vota cuando empiece</span>`; return `<span class="pg" role="status">${k === n ? `<b>Votaste ${n === 1 ? "la final" : `los ${n} cruces`}</b>` : k ? `<span>Te ${left() === 1 ? "falta" : "faltan"} <b>${left()} de ${n}</b></span>` : `<span>${n === 1 ? "Un cruce" : `${n} cruces`} por votar</span>`}<span class="dots big" aria-hidden="true">${now().map((m) => `<i class="${m.me ? "d" : ""}"></i>`).join("")}</span></span>`; };
const done = () => (live() && !left() ? `<div class="dn"><div><strong>${cur === R ? "Falta que cierre la final" : `${NEXT[N >> cur]} ${DATA.dates[cur - 1]}`}</strong><p>Puedes cambiar tus votos hasta entonces.</p></div><button class="b p">Compartir el torneo</button></div>` : "");
function head() {
  return `<div class="top"><span class="crumbs">Torneos / En vivo / <b>${DATA.title}</b></span><span class="acts">${T === "pop" && !ANON ? `<button class="b">Enlaces para escuchar</button>` : ""}<button class="b">Compartir</button></span></div>
  <div class="hd"><div><h1>${DATA.title}</h1><p>${N} ${NOUN}, rondas de ${DATA.len}. Vota todo el mundo a la vez.</p></div><div class="clk"><small>${screen === "soon" ? "Empieza en" : `${stage(cur)}: ${cur === R ? "cierra" : "cierran"} en`}</small><strong data-clk>${clock()}</strong></div></div>${way()}${justClosed ? `<p class="pg" role="status" style="margin:-10px 0 20px"><b>Cerraron ${stage(justClosed).toLowerCase()}.</b> Pasan ${round(justClosed).map((m) => m.w).join(", ").replace(/, ([^,]*)$/, " y $1")}.</p>` : ""}`;
}
const names = () => (isDisc ? [] : seeds.filter((n) => PH[n])), cred = () => (names().length ? `<details class="cred"><summary>Créditos de las fotos</summary><p>${names().map((n) => `${n}: ${PH[n].c}`).join(" / ")}. Wikimedia Commons.</p></details>` : "");
function page() {
  const c = champ();
  if (screen === "end") {
    const path = all().filter((m) => m.w === c).map((m) => [m, m.a === c ? m.b : m.a]).reverse(), hit = all().filter((m) => m.me === m.w).length;
    return `${site}<main class="wrap lv"><div class="top"><span class="crumbs">Torneos / En vivo / <b>${DATA.title}</b></span></div><section class="champ"><div class="pic ${isDisc ? "cv" : ""}">${face(c)}</div><div><p class="lb">Campeón de ${DATA.title}</p><h1>${c}</h1><ul class="beat" aria-label="A quién le ganó">${path.map(([m, n]) => `<li>${face(n)}<span>${n}<small>${stage(m.r)}, ${tally(m)[c] === 50 ? "empate, pasó por siembra" : `${tally(m)[c]} % a ${tally(m)[n]} %`}</small></span></li>`).join("")}</ul><div class="acts"><button class="b p big">Compartir</button><button class="b big">Arma tu propio cuadro</button></div>${ANON ? "" : `<p style="margin-top:18px;color:var(--muted)">Votaste al que avanzó en ${hit} de ${all().length} cruces.</p>`}</div></section>${board("Así terminó el cuadro")}${cred()}</main>`;
  }
  const ms = now(), rh = `<div class="rh"><h2>${stage(cur)}</h2>${prog()}</div>`;
  if (V === "a") {
    at = Math.min(at, ms.length - 1);
    const m = ms[at], nx = ms.findIndex((x, i) => i !== at && !x.me);
    return `${site}<main class="wrap lv">${head()}<section class="stage">${rh}${duo(m)}${inv(m)}<div class="under"><div class="ft"><span>${screen === "soon" ? "Se abre al empezar" : `${tally(m).n} votos`}</span><a href="#">Comentar</a></div>${ms.length > 1 && m.me && nx >= 0 ? `<button class="b p" data-g="${nx}">Siguiente cruce</button>` : !m.me && live() ? `<span class="pg">Toca a quien gana. El reparto se ve al votar.</span>` : ""}</div>${ms.length > 1 ? `<div class="strip" style="--c:${ms.length}" role="group" aria-label="Cruces de la ronda">${ms.map((x, i) => `<button data-g="${i}" ${i === at ? 'aria-current="true"' : ""}>${face(x.a)}${face(x.b)}<span class="t">${x.a} – ${x.b}</span>${x.me ? `<span class="tk" aria-label="Votado">✓</span>` : ""}</button>`).join("")}</div>` : ""}${done()}</section>${board("Así va el cuadro")}${cred()}</main>`;
  }
  if (V === "b") return `${site}<main class="wrap lv">${head()}<div class="stick"><div class="rh"><h2>${stage(cur)}</h2>${prog()}</div></div>${live() && left() === ms.length ? `<p class="pg" style="margin-bottom:14px">Toca a quien gana. El reparto se ve al votar.</p>` : ""}<ul class="cart ${ms.length === 1 ? "one" : ms.length > 2 ? "four" : ""}">${ms.map((m) => `<li>${duo(m)}${foot(m)}${inv(m)}</li>`).join("")}</ul>${done()}${board("Así va el cuadro")}${cred()}</main>`;
  return `${site}<main class="wrap lv cuad">${head()}${rh}<p class="pg" style="margin-bottom:14px">${live() ? "Toca a quien gana. El reparto se ve al votar." : ""}${why.replace("TIP", tip)}</p>${tip ? `<p class="qt" role="status" style="margin-bottom:14px">Avanza el más votado. Si empatan, decide el enfrentamiento directo; después, la nota media de la comunidad y, al final, la siembra.</p>` : ""}${bracket()}${done()}${cred()}</main>`;
}
const F = { a: "a-escenario", b: "b-cartel", c: "c-cuadro" };
function bar() {
  if (SHOT) return "";
  const l = (v, t, s, an, label, on) => `<a href="${F[v]}.html?t=${t}&s=${s}${an ? "&anon=1" : ""}" ${on ? "aria-current='page'" : ""}>${label}</a>`;
  return `<nav class="proto-bar" aria-label="Mockups"><a href="index.html">Índice</a><i></i>${[["a", "A · Escenario"], ["b", "B · Cartel"], ["c", "C · Cuadro"]].map(([v, x]) => l(v, T, S0, ANON, x, v === V)).join("")}<i></i>${[["pop", "4 artistas"], ["glam", "16 artistas"], ["disc", "8 discos"]].map(([t, x]) => l(V, t, S0, ANON, x, t === T)).join("")}<i></i>${[["soon", "Antes"], ["open", "En juego"], ["voted", "Todo votado"], ["end", "Terminado"]].map(([s, x]) => l(V, T, s, ANON, x, s === S0)).join("")}<i></i>${l(V, T, S0, !ANON, "Sin sesión", ANON)}${live() ? `<i></i><a href="#" data-a="close">Cerrar la ronda ya</a>` : ""}</nav>`;
}
function render() { const y = scrollY, x = document.querySelector(".strip")?.scrollLeft; document.body.className = SHOT ? "shot" : ""; document.body.innerHTML = page() + bar(); if (x) document.querySelector(".strip").scrollLeft = x; const on = document.querySelector(".way .on"); if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.offsetLeft; scrollTo(0, y); }
document.addEventListener("click", (e) => {
  const t = (s) => e.target.closest(s), v = t("[data-v]"), g = t("[data-g]"), r = t("[data-r]"), a = t("[data-a]");
  if (t("a[href='#']")) e.preventDefault();
  if (v) { const s = +v.dataset.v; if (ANON) invite = { s, n: v.dataset.n }; else mine[key(cur, s)] = v.dataset.n; render(); return document.querySelector(`[data-v="${s}"][data-n="${CSS.escape(v.dataset.n)}"]`)?.focus({ preventScroll: true }); }
  if (g) { at = +g.dataset.g; return render(); }
  if (r) { tab = +r.dataset.r; return render(); }
  if (a?.dataset.a === "tip") { tip = !tip; return render(); }
  if (a?.dataset.a === "close") { closeRound(cur); tab = null; at = 0; invite = null; if (cur === R) screen = "end"; else { justClosed = cur++; end = Date.now() + 864e5; } render(); scrollTo(0, 0); }
});
setInterval(() => document.querySelectorAll("[data-clk]").forEach((e) => (e.textContent = clock())), 1000);
render();
