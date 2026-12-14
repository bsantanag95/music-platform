// Común a los mockups de /me/lists: cabecera, mosaico, selector de tema, filtros y barra de propuestas.
(function () {
  const T = (window.THEMES = {
    start_here: ["Por dónde empezar", "#e8b84b"],
    recommendations: ["Recomendaciones", "#8fc1a0"],
    personal_ranking: ["Ranking personal", "#e89a6b"],
    hidden_gems: ["Joyas ocultas", "#c9a0dc"],
    moment: ["Para un momento", "#7fb2d9"],
    history: ["Historia y contexto", "#d6c08f"],
    connections: ["Conexiones", "#8fc4c4"],
    year_review: ["Balance del año", "#e3a3a3"],
    curiosities: ["Curiosidades", "#b9b39a"],
    other: ["Otro", "#a89e8e"],
  });
  // [segmento, singular, plural]
  const TY = (window.TYPES = {
    "release-group": ["Álbumes", "álbum", "álbumes"],
    artist: ["Artistas", "artista", "artistas"],
    recording: ["Canciones", "canción", "canciones"],
  });
  const sv = (d) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = (window.I = {
    dots: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>',
    search: sv('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    menu: sv('<path d="M4 7h16M4 12h16M4 17h16"/>'),
    public: sv('<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><ellipse cx="12" cy="12" rx="4" ry="9"/>'),
    followers: sv('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2A6.5 6.5 0 0 1 21.5 20"/>'),
    private: sv('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    disc: sv('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>'),
  });
  const L = window.LISTS;
  L.forEach((l, i) => (l.id = i));
  const st = (window.st = { q: "", ty: "", th: "", sort: "recent" });

  window.cnt = (l) => (l.n === 0 ? "Vacía" : `${l.n} ${TY[l.ty][l.n === 1 ? 1 : 2]}`);
  const AUD = { public: "Público", followers: "Seguidores", private: "Solo tú" };
  window.aud = (l) => `<span class="aud" role="img" aria-label="La ven: ${AUD[l.a]}" title="${AUD[l.a]}">${I[l.a]}</span>`;
  window.when = (l) => new Date(l.up + "T12:00").toLocaleDateString("es", { day: "numeric", month: "short" });
  window.mos = (l) => {
    const im = (x) => `<img src="covers/${x}" alt="">`;
    if (!l.cv.length) return `<span class="mos"><i>${I.disc}</i></span>`;
    if (l.cv.length === 1) return `<span class="mos">${im(l.cv[0])}</span>`;
    if (l.cv.length === 2) return `<span class="mos m2">${l.cv.map(im).join("")}</span>`;
    return `<span class="mos m4">${l.cv.slice(0, 4).map(im).join("")}${l.cv.length === 3 ? "<i></i>" : ""}</span>`;
  };
  window.chip = (l) =>
    l.th
      ? `<button class="th" style="--c:${T[l.th][1]}" data-th="${l.id}" aria-label="Tema de ${l.t}: ${T[l.th][0]}. Cambiar">${T[l.th][0]}</button>`
      : `<button class="th none" data-th="${l.id}" aria-label="Poner tema a ${l.t}">Tema</button>`;
  window.more = (l) => `<button class="more" aria-label="Opciones de ${l.t}">${I.dots}</button>`;
  window.noTheme = () => L.filter((l) => !l.th).length;

  const fold = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  window.shown = () =>
    L.filter(
      (l) =>
        (!st.ty || l.ty === st.ty) &&
        (!st.th || (st.th === "none" ? !l.th : l.th === st.th)) &&
        fold(l.t).includes(fold(st.q)),
    ).sort((a, b) =>
      st.sort === "title" ? a.t.localeCompare(b.t) : st.sort === "items" ? b.n - a.n : b.up.localeCompare(a.up),
    );

  window.opts = (v) =>
    `<div class="opts">${Object.entries(T)
      .map(([k, [n, c]]) => `<button style="--c:${c}" data-set="${k}" aria-pressed="${v === k}">${n}</button>`)
      .join("")}</div>`;

  window.toast = (msg, undo) => {
    document.querySelector(".toast")?.remove();
    const d = document.createElement("div");
    d.className = "toast";
    d.setAttribute("role", "status");
    d.innerHTML = `<span>${msg}</span><button>Deshacer</button>`;
    d.querySelector("button").onclick = () => { undo(); d.remove(); };
    document.body.append(d);
    setTimeout(() => d.remove(), 6000);
  };
  window.assign = (ids, th) => {
    const old = ids.map((i) => [i, L[i].th]);
    ids.forEach((i) => (L[i].th = th));
    paint();
    toast(ids.length === 1 ? `Tema: ${T[th][0]}` : `${ids.length} listas: ${T[th][0]}`, () => {
      old.forEach(([i, v]) => (L[i].th = v));
      paint();
    });
  };

  // Un solo selector para toda la página: se abre junto al chip pulsado.
  window.pick = (btn, title, v, cb) => {
    const d = document.createElement("dialog");
    d.className = "pick";
    d.innerHTML = `<h3>${title}</h3>${opts(v)}`;
    document.body.append(d);
    d.showModal();
    const r = btn.getBoundingClientRect();
    const below = r.bottom + 6;
    d.style.left = Math.max(12, Math.min(r.left, innerWidth - d.offsetWidth - 12)) + "px";
    d.style.top = (below + d.offsetHeight > innerHeight ? Math.max(12, r.top - d.offsetHeight - 6) : below) + "px";
    d.onclick = (e) => {
      const b = e.target.closest("[data-set]");
      if (b) { d.close(); cb(b.dataset.set); } else if (e.target === d) d.close();
    };
    d.onclose = () => d.remove();
  };

  document.addEventListener("click", (e) => {
    const th = e.target.closest("[data-th]");
    if (th) {
      const l = L[+th.dataset.th];
      pick(th, `Tema de <span>${l.t}</span>`, l.th, (v) => assign([l.id], v));
    }
    const f = e.target.closest("[data-filter]");
    if (f) { st.th = st.th === f.dataset.filter ? "" : f.dataset.filter; paint(); }
    const t = e.target.closest("[data-type]");
    if (t) { st.ty = t.dataset.type; paint(); }
  });
  // Buscar sin perder el foco al repintar.
  document.addEventListener("input", (e) => {
    if (e.target.id !== "q") return;
    st.q = e.target.value;
    const p = e.target.selectionStart;
    paint();
    const q = document.querySelector("#q");
    q.focus();
    q.setSelectionRange(p, p);
  });

  window.searchBox = () => `<input id="q" type="search" placeholder="Buscar en tus listas" aria-label="Buscar en tus listas" value="${st.q}">`;
  window.seg = () => {
    const o = [["", "Todo", L.length], ...Object.entries(TY).map(([k, v]) => [k, v[0], L.filter((l) => l.ty === k).length])];
    return `<div class="seg" role="group" aria-label="Tipo">${o.map(([k, n, c]) => `<button data-type="${k}" aria-pressed="${st.ty === k}">${n} ${c}</button>`).join("")}</div>`;
  };
  const option = (k, n, cur) => `<option value="${k}" ${cur === k ? "selected" : ""}>${n}</option>`;
  window.sortSel = () =>
    `<select aria-label="Ordenar" onchange="st.sort=this.value;paint()">${option("recent", "Recientes", st.sort)}${option("title", "Título", st.sort)}${option("items", "Más elementos", st.sort)}</select>`;
  window.themeSel = () =>
    `<select aria-label="Tema" onchange="st.th=this.value;paint()">${option("", "Todos los temas", st.th)}${Object.entries(T)
      .filter(([k]) => L.some((l) => l.th === k))
      .map(([k, [n]]) => option(k, n, st.th))
      .join("")}${noTheme() || st.th === "none" ? option("none", `Sin tema (${noTheme()})`, st.th) : ""}</select>`;

  window.topBar = () => {
    document.querySelector("#top").innerHTML = `<header class="site-header"><div class="bar"><a class="brand" href="#"><i>♪</i>music-platform</a><nav class="site-nav" aria-label="Principal"><a href="#">Explorar</a><a href="#">Listas</a><a href="#">Torneos</a><a href="#">Comunidad</a></nav><div class="hsearch">${I.search}Buscar artistas<kbd>/</kbd></div><div class="acct"><span class="btn" style="color:var(--amber)">+ Añadir</span><span>B</span></div><div class="icons"><button class="icon-btn" aria-label="Buscar">${I.search}</button><button class="icon-btn" aria-label="Menú">${I.menu}</button></div></div></header>
      <div class="wrap"><div class="head"><h1>Listas</h1><button class="btn amber">+ Nueva lista</button></div><nav class="tabsrow" role="tablist"><a href="#" role="tab" aria-selected="true">Mis listas <small>${L.length}</small></a><a href="#" role="tab">Guardadas <small>0</small></a><a href="#">Descubrir →</a></nav></div>`;
  };
  window.mockBar = (cur) => {
    const n = document.createElement("nav");
    n.className = "mock-bar";
    n.setAttribute("aria-label", "Propuestas");
    n.innerHTML = [["index.html", "Resumen"], ["a-estanteria.html", "A · Estantería"], ["b-registro.html", "B · Registro"], ["c-temas.html", "C · Temas"]]
      .map(([f, t]) => `<a href="${f}" ${f === cur ? 'aria-current="page"' : ""}>${t}</a>`)
      .join("");
    document.body.append(n);
  };
})();
