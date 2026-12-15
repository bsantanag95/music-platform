// Base compartida: carátulas por nombre, estrellas, cabecera, barra del mockup y estado
// (cuenta con uso / cuenta nueva) desde ?estado=nueva.
(function () {
  var COVERS = {
    "too-fast": "covers/too-fast.jpg", feelgood: "covers/feelgood.jpg", shout: "covers/shout.jpg",
    hysteria: "covers/hysteria.jpg", pyromania: "covers/pyromania.jpg", bonjovi: "covers/bonjovi.jpg",
    mbf: "covers/mbf1.jpg", newjersey: "covers/newjersey.jpg", inrainbows: "covers/inrainbows.jpg",
    okcomputer: "covers/okcomputer.jpg", thebends: "covers/thebends.jpg", pablohoney: "covers/pablohoney.jpg",
    lake: "covers/lake.jpg", qotsa: "covers/qotsa.webp", editors: "covers/editors.webp", kol: "covers/kol.webp",
    laroux: "covers/laroux.webp", zimmer: "covers/zimmer.webp", eminem: "covers/eminem.webp", u2: "covers/u2.webp",
    toro: "covers/toro.webp"
  };
  document.querySelectorAll("[data-cover]").forEach(function (el) {
    var key = el.dataset.cover;
    if (COVERS[key]) el.style.backgroundImage = "url(" + COVERS[key] + ")";
    else if (/^w\d+$/.test(key)) {
      var i = +key.slice(1);
      el.style.backgroundImage = "url(wall.webp)";
      el.style.backgroundSize = "800% 400%";
      el.style.backgroundPosition = (i % 8) * 100 / 7 + "% " + Math.floor(i / 8) * 100 / 3 + "%";
    } else el.classList.add("disc");
  });

  var STAR = '<path d="M7.5 1l1.9 4 4.4.6-3.2 3 .8 4.4-3.9-2.1-3.9 2.1.8-4.4-3.2-3 4.4-.6z"/>';
  var row = '<g fill="currentColor">' + [0, 16.5, 33, 49.5, 66].map(function (x) { return '<g transform="translate(' + x + ' 0)">' + STAR + "</g>"; }).join("") + "</g>";
  document.querySelectorAll("[data-stars]").forEach(function (el) {
    var v = +el.dataset.stars;
    el.classList.add("stars");
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", String(v).replace(".", ",") + " estrellas");
    el.innerHTML = '<svg class="bg" viewBox="0 0 82 15">' + row + '</svg><span class="clip" style="width:' + (v / 5) * 100 + '%"><svg class="fg" viewBox="0 0 82 15" style="width:82px">' + row + "</svg></span>";
  });

  var params = new URLSearchParams(location.search);
  var state = params.get("estado") === "nueva" ? "nueva" : "usada";
  document.body.dataset.state = state;

  var page = document.body.dataset.page;
  var bar = document.createElement("nav");
  bar.className = "mock-bar";
  bar.setAttribute("aria-label", "Mockups");
  var pages = [["index.html", "Resumen"], ["a-escritorio.html", "A · Escritorio"], ["b-diario.html", "B · Diario"], ["c-continuidad.html", "C · Continuidad"], ["propuesta.html", "Elegida"]];
  bar.innerHTML = pages.map(function (p) {
    var href = p[0] === "index.html" ? p[0] : p[0] + (state === "nueva" ? "?estado=nueva" : "");
    return '<a href="' + href + '"' + (page === p[0] ? ' aria-current="page"' : "") + ">" + p[1] + "</a>";
  }).join("") + (page === "index.html" ? "" :
    '<span class="sep"></span><button type="button" data-set="usada" aria-pressed="' + (state === "usada") + '">Cuenta con uso</button><button type="button" data-set="nueva" aria-pressed="' + (state === "nueva") + '">Cuenta nueva</button>');
  document.body.appendChild(bar);
  bar.querySelectorAll("[data-set]").forEach(function (b) {
    b.addEventListener("click", function () {
      var url = new URL(location.href);
      if (b.dataset.set === "nueva") url.searchParams.set("estado", "nueva"); else url.searchParams.delete("estado");
      location.href = url.toString();
    });
  });
})();
