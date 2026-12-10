// Datos de ejemplo y utilidades de los mockups de torneos. Vista por hash (#duelo, #torneo…); `?shot` oculta la barra.
(function () {
  var P = {
    ts: ["Taylor Swift", "#8c5b6e"], dc: ["Doja Cat", "#a0526b"], cx: ["Charli XCX", "#6f8c3a"], lo: ["Lorde", "#4f5f78"],
    lg: ["Lady Gaga", "#6e5b8c"], kp: ["Katy Perry", "#b0656f"], be: ["Billie Eilish", "#3f7a5e"], sz: ["SZA", "#8c6a4a"],
    by: ["Beyoncé", "#9a7a2e"], dl: ["Dua Lipa", "#4a5d9a"], or: ["Olivia Rodrigo", "#7a4a8c"], cr: ["Chappell Roan", "#a3485a"],
    ri: ["Rihanna", "#7c3a3a"], ag: ["Ariana Grande", "#8a7a9a"], sc: ["Sabrina Carpenter", "#b08a4a"], bs: ["Britney Spears", "#5b7c8c"],
    sl: ["Slayyyter", "#9a4a8a"], ad: ["Adela", "#4a8a7c"], ka: ["Kim Petras", "#8a5a3a"], ca: ["Caroline Polachek", "#5a6a8a"]
  };
  // [a, b, % de a, % de b, estado]. "open" = abierto; sin estado = cerrado.
  var R = [
    { name: "Octavos", short: "8vos", m: [["ts","dc",71,29],["cx","lo",46,54],["lg","kp",63,37],["be","sz",52,48],["by","dl",66,34],["or","cr",41,59],["ri","ag",57,43],["sc","bs",61,39]] },
    { name: "Cuartos", short: "4tos", m: [["ts","lo",58,42],["lg","be",55,45],["by","cr",49,51],["ri","sc",47,53]] },
    { name: "Semifinal", short: "Semi", m: [["ts","lg",54,46,"open"],["cr","sc",52,48,"open"]] },
    { name: "Final", short: "Final", m: [[null,null,0,0,"next"]] }
  ];
  function name(id) { return id ? P[id][0] : "Por definir"; }
  function initials(id) { return id ? P[id][0].split(/\s+/).map(function (w) { return w[0]; }).slice(0, 2).join("") : "?"; }
  function tile(id, cls) {
    var c = id ? P[id][1] : "#2e2a24";
    return '<span class="pt ' + (cls || "") + '" style="--c:' + c + '">' + initials(id) + "</span>";
  }
  function winner(m) { if (!m[0] || m[4]) return null; return m[2] > m[3] ? m[0] : m[1]; }
  window.T = { P: P, R: R, name: name, tile: tile, winner: winner, color: function (id) { return P[id][1]; } };

  function apply() {
    var views = Array.prototype.map.call(document.querySelectorAll(".view"), function (v) { return v.dataset.view; });
    var v = (location.hash || "").slice(1);
    if (views.indexOf(v) < 0) v = views[0];
    document.querySelectorAll(".view").forEach(function (el) { el.classList.toggle("on", el.dataset.view === v); });
    document.querySelectorAll(".mock-bar a[href^='#']").forEach(function (a) { a.classList.toggle("on", a.getAttribute("href") === "#" + v); });
    document.body.dataset.view = v;
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", apply);
  document.addEventListener("DOMContentLoaded", function () {
    if (location.search.indexOf("shot") >= 0) document.body.classList.add("shot");
    document.querySelectorAll("[data-tile]").forEach(function (el) {
      var box = document.createElement("div");
      box.innerHTML = tile(el.dataset.tile, el.className);
      var node = box.firstChild;
      if (el.style.cssText) node.style.cssText += ";" + el.style.cssText;
      el.replaceWith(node);
    });
    apply();
    // Votar en un duelo de demostración: marca el lado y revela los porcentajes.
    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-vote]");
      if (!b) return;
      var duel = b.closest(".duel");
      duel.classList.add("voted");
      duel.dataset.pick = b.dataset.vote;
      duel.querySelectorAll("[data-vote]").forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
    });
  });
})();
