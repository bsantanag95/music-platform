// Común a los mockups de /activity: cabecera del sitio (la vigente, sin sesión), utilidades de pintado (carátula,
// avatar, valoración) y la barra para cambiar de propuesta. Los datos salen de data.js.
(function () {
  var DISC =
    '<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="20"/></g><circle cx="50" cy="50" r="3" fill="currentColor"/></svg>';
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var num = function (n) { return String(n).replace(".", ","); };
  var album = function (key) { return window.ALBUMS[key]; };
  var person = function (key) { return window.PEOPLE[key]; };

  // Carátula (como `CoverThumb`): imagen o el disco de reserva.
  var cover = function (key, cls) {
    var a = album(key);
    if (!a || !a.cv) return '<span class="disc ' + (cls || "") + '">' + DISC + "</span>";
    return '<img class="cv ' + (cls || "") + '" src="' + a.cv + '" alt="">';
  };

  // Avatar de inicial con las cuatro variantes de `AuthorAvatar`.
  var AV = [
    "background:#4a7c7c;color:#f2ede4",
    "background:#2e2a24;color:#f2ede4",
    "background:#6a9e9e;color:#14120f",
    "background:#a89e8e;color:#14120f",
  ];
  var avatar = function (key, size) {
    var p = person(key);
    var s = size || 22;
    return (
      '<span class="av" style="' + AV[p.v] + ";width:" + s + "px;height:" + s + "px;font-size:" + Math.round(s * 0.45) + 'px" aria-hidden="true">' +
      esc(p.n.charAt(0)) + "</span>"
    );
  };
  var handle = function (key) { return '<a class="who" href="#">@' + esc(person(key).h) + "</a>"; };

  // Valoración según rating-display: estrellas + valor, o la forma compacta «★ 4,5» / «★ 92/100». Nunca ambas
  // escalas a la vez y sin color por puntaje.
  var starsRow = function (v) {
    var out = "";
    for (var i = 1; i <= 5; i++) {
      var fill = v >= i ? 100 : v >= i - 0.5 ? 50 : 0;
      out += '<i style="--f:' + fill + '%">★</i>';
    }
    return '<span class="stars" aria-hidden="true">' + out + "</span>";
  };
  var rating = function (r, compact) {
    if (!r) return "";
    var label = r.s != null ? num(r.s.toFixed(1)) : r.p + "/100";
    if (compact) return '<span class="rt c"><b class="star">★</b> ' + label + "</span>";
    var v = r.s != null ? r.s : Math.round(r.p / 10) / 2;
    return '<span class="rt">' + starsRow(v) + " <b>" + label + "</b></span>";
  };
  var ratingOf = function (e) { return e.s != null ? { s: e.s } : e.p != null ? { p: e.p } : null; };

  window.UI = { DISC: DISC, esc: esc, num: num, album: album, person: person, cover: cover, avatar: avatar, handle: handle, rating: rating, ratingOf: ratingOf };

  var ICON = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
    review: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
    comment: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
    rating: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>',
    people: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 14.2A6.5 6.5 0 0 1 21.5 20"/></svg>',
  };
  window.ICON = ICON;

  var header = function () {
    return (
      '<div class="bar">' +
      '<a class="brand" href="#"><i><svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 18a3 3 0 1 1-2-2.83V5l11-2v11.17A3 3 0 1 1 16 17V7.4l-7 1.27V18z"/></svg></i>music-platform</a>' +
      '<nav class="site-nav" aria-label="Principal"><a href="#">Explorar</a><a href="#">Listas</a><a href="#" aria-current="page">Comunidad</a></nav>' +
      '<label class="hsearch">' + ICON.search + "<span>Buscar artistas</span><kbd>/</kbd></label>" +
      '<div class="acct"><span class="lang"><span>ES</span><span>EN</span></span><a href="#">Iniciar sesión</a><a class="btn-amber" href="#">Crear cuenta</a></div>' +
      '<div class="icons"><button class="icon-btn" aria-label="Abrir búsqueda">' + ICON.search + '</button><button class="icon-btn" aria-label="Abrir menú"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button></div>' +
      "</div>"
    );
  };
  window.paintHeader = function () {
    var h = document.querySelector(".site-header");
    if (h) h.innerHTML = header();
  };

  window.mockBar = function (current) {
    var files = [["index.html", "Resumen"], ["a-tablon.html", "A · Tablón"], ["b-pulso.html", "B · Pulso"], ["c-sala.html", "C · Sala"]];
    var bar = document.createElement("nav");
    bar.className = "mock-bar";
    bar.setAttribute("aria-label", "Mockups");
    bar.innerHTML =
      files.map(function (f) { return '<a href="' + f[0] + '"' + (f[0] === current ? ' aria-current="page"' : "") + ">" + f[1] + "</a>"; }).join("") +
      (current === "index.html" ? "" : "<span>sin sesión · comunidad de ejemplo</span>");
    document.body.appendChild(bar);
  };
})();
