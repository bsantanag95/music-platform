// Utilidades de los mockups de /me/collection (2026-12). No es código de la app.
(function () {
  const q = new URLSearchParams(location.search);
  const big = q.get("n") === "31";
  const ATTR = { "limited-edition": "Edición limitada", numbered: "Numerada", "first-press": "Primer prensado", reissue: "Reedición", remaster: "Remasterizada", "anniversary-edition": "Aniversario", "deluxe-edition": "Deluxe", "colored-vinyl": "Vinilo de color", "picture-disc": "Picture disc", "180g": "180 g", gatefold: "Tapa gatefold", "bonus-tracks": "Con bonus tracks", "extra-disc": "Con disco extra", signed: "Firmada", promo: "Promocional" };
  const FMT = { vinyl: "Vinilo", cd: "CD", cassette: "Casete" };
  const FMTS = { vinyl: "Vinilos", cd: "CD", cassette: "Casetes" };
  const AUD = { followers: "Seguidores", public: "Público", private: "Privado" };
  const VINYL_ONLY = ["colored-vinyl", "picture-disc", "180g", "gatefold"];
  const own = (big ? [...window.SIM, ...window.OWN] : [...window.OWN]).sort((a, b) => b.on.localeCompare(a.on));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  // Copia heredada con un atributo que no le corresponde (CD con «Vinilo de color»).
  const bad = (e) => e.f && e.f !== "vinyl" && e.at.some((a) => VINYL_ONLY.includes(a));
  const attrs = (e) => e.at.filter((a) => !(bad(e) && VINYL_ONLY.includes(a))).map((a) => ATTR[a]);
  const disc = '<svg viewBox="0 0 60 60" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="30" cy="30" r="28"/><circle cx="30" cy="30" r="12"/><circle cx="30" cy="30" r="1.5" fill="currentColor"/></svg>';
  const art = (e) => (e.c ? `<img class="art" src="${e.c}" alt="">` : `<span class="noart">${disc}</span>`);

  // Dibuja la copia como el objeto que es. `w` es el ancho de la funda o de la caja.
  function obj(e, w, hype = true) {
    const a = attrs(e);
    const st = hype && a.length ? `<span class="hype">${a[0]}${a.length > 1 ? " +" + (a.length - 1) : ""}</span>` : "";
    const cls = e.f + (e.f === "vinyl" && e.at.includes("colored-vinyl") ? " color" : "") + (e.at.includes("picture-disc") ? " pic" : "");
    const style = `--w:${w};--c1:${e.c1};--c2:${e.c2};--img:url('${e.c || ""}')`;
    if (e.f === "vinyl") return `<span class="obj ${cls}" style="${style}"><span class="disc"></span><span class="sleeve">${art(e)}${st}</span></span>`;
    if (e.f === "cassette") return `<span class="obj ${cls}" style="${style}"><span class="case">${art(e)}<span class="jc"><i></i><i></i></span></span></span>`;
    return `<span class="obj cd" style="${style}"><span class="case"><span class="hinge"></span>${art(e)}</span>${st}</span>`;
  }

  const S = (p) => `<svg class="fic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${p}</svg>`;
  const ICON = {
    vinyl: S('<circle cx="12" cy="12" r="9.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="12" cy="12" r=".6"/>'),
    cd: S('<rect x="2.5" y="4" width="19" height="16" rx="1.5"/><path d="M6 4v16"/><circle cx="13.6" cy="12" r="4.6"/><circle cx="13.6" cy="12" r="1"/>'),
    cassette: S('<rect x="2" y="5" width="20" height="14" rx="1.5"/><circle cx="8" cy="11.5" r="2"/><circle cx="16" cy="11.5" r="2"/><path d="M7 19l1.5-3h7L17 19"/>'),
    plus: S('<path d="M12 5v14M5 12h14"/>'),
    more: S('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
    edit: S('<path d="M4 20l1-4L16 5l3 3L8 19z"/>'),
    share: S('<path d="M12 15V4M8 7.5L12 4l4 3.5M5 13v6h14v-6"/>'),
    sort: S('<path d="M4 7h16M4 12h10M4 17h5"/>'),
    close: S('<path d="M6 6l12 12M18 6L6 18"/>'),
  };
  const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"];
  const date = (d) => `${+d.slice(8)} ${MES[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;
  const by = (e) => esc(e.a) + (e.y ? " · " + e.y : "");
  const lum = (h) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const inkOn = (h) => (lum(h) > 0.19 ? "#14120f" : "#f2ede4");
  const artists = new Set(own.map((e) => e.a)).size;
  const count = (f) => own.filter((e) => e.f === f).length;
  const have = (w) => own.filter((e) => e.t === w.t && e.a === w.a);
  const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const match = (e, s) => norm(e.t + " " + e.a).includes(norm(s.trim()));

  document.body.insertAdjacentHTML("afterbegin", `<header class="site"><div class="wrap"><a class="brand" href="index.html"><i>♪</i>music-platform</a><nav><span>Explorar</span><span>Listas</span><span>Torneos</span><span>Comunidad</span></nav><span class="hsearch">Buscar artistas</span><span class="hauth"><span class="chip">+ Añadir</span><span>besantanag95</span></span></div></header>`);
  const here = location.pathname.split("/").pop();
  if (!q.has("clean")) {
    const pages = [["a-mueble.html", "A Mueble"], ["b-vitrina.html", "B Vitrina"], ["c-fichero.html", "C Fichero"]];
    document.body.insertAdjacentHTML("beforeend", `<nav class="mock-bar" aria-label="Mockups"><a href="index.html">Auditoría</a><span class="sep"></span>${pages.map(([h, l]) => `<a href="${h}${big ? "?n=31" : ""}" ${h === here ? 'aria-current="page"' : ""}>${l}</a>`).join("")}<span class="sep"></span><a href="${here}" ${big ? "" : 'aria-current="true"'}>Tus 13</a><a href="${here}?n=31" ${big ? 'aria-current="true"' : ""}>31 (simulada)</a></nav>`);
  }
  window.C = { own, want: window.WANT, big, ATTR, FMT, FMTS, AUD, esc, bad, attrs, obj, ICON, date, by, inkOn, artists, count, have, match, disc, q };
})();
