// Estado del mockup por hash: #signed (por defecto), #anon, #empty. `?shot` oculta la barra.
(function () {
  function apply() {
    var state = (location.hash || "#signed").slice(1).split("&")[0];
    if (["signed", "anon", "empty"].indexOf(state) < 0) state = "signed";
    document.body.dataset.state = state;
    document.querySelectorAll(".mock-bar a[href^='#']").forEach(function (a) {
      a.classList.toggle("on", a.getAttribute("href") === "#" + state);
    });
  }
  if (location.search.indexOf("shot") >= 0) document.body.classList.add("shot");
  window.addEventListener("hashchange", apply);
  apply();
  // Menús ⋯ y bloques desplegables de demostración.
  document.addEventListener("click", function (event) {
    var toggle = event.target.closest("[data-toggle]");
    document.querySelectorAll(".menu.open").forEach(function (m) {
      if (!toggle || m.id !== toggle.dataset.toggle) m.classList.remove("open");
    });
    if (toggle) {
      var target = document.getElementById(toggle.dataset.toggle);
      if (target) {
        var open = target.classList.toggle("open");
        toggle.setAttribute("aria-expanded", String(open));
      }
    }
  });
})();
