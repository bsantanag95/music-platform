// Datos, íconos y comportamiento compartidos por los mockups del menú de usuario (2026-12).
// Los destinos y el orden son los de `src/components/layout/user-menu-items.ts`.
const ICONS = {
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  diary: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  ratings: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  favorites: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  wantToListen: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  collection: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.5"/>',
  concerts: '<path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z"/><path d="M14 7v10" stroke-dasharray="2 2"/>',
  lists: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
  laminas: '<rect x="3" y="6" width="14" height="15" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
  progress: '<path d="M4 4v16h16"/><path d="M8 15l4-4 3 3 5-6"/>',
  feed: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
  artists: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  followers: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20c.8-3.5 3.2-5.5 6-5.5s5.2 2 6 5.5M16 4.5a3.5 3.5 0 0 1 0 7M21 20c-.5-2.5-2-4.3-4-5"/>',
  following: '<circle cx="10" cy="8" r="4"/><path d="M3 21c1.2-4 3.8-6 7-6M15 18l2 2 4-4"/>',
  followRequests: '<circle cx="10" cy="8" r="4"/><path d="M3 21c1.2-4 3.8-6 7-6M19 14v6M16 17h6"/>',
  moderation: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  administration: '<path d="M4 20h16M6 20V10M10 20V10M14 20V10M18 20V10M3 10l9-6 9 6z"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.9 4.9 7 7M17 17l2.1 2.1M2 12h3M19 12h3M4.9 19.1 7 17M17 7l2.1-2.1"/>',
  logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20a2 2 0 0 0 4 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
};
const icon = (name, cls = "i") => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const USER = { name: "Ana Torres", username: "anatorres", initial: "A" };
const STATS = { ratings: 412, lists: 9, followers: 86 };
const MUSIC = [
  ["diary", "Diario", "/me/diary"], ["ratings", "Valoraciones", "/me/ratings"], ["favorites", "Favoritos", "/me/favorites"],
  ["wantToListen", "Pendientes", "/me/want-to-listen"], ["collection", "Colección física", "/me/collection"],
  ["concerts", "Conciertos", "/me/concerts"], ["lists", "Listas", "/me/lists"], ["laminas", "Láminas", "/me/cards"],
  ["progress", "Progreso", "/me/progress"],
];
const SOCIAL = [
  ["feed", "Actividad", "/me/feed"], ["artists", "Artistas seguidos", "/me/artists"], ["followers", "Seguidores", "#"],
  ["following", "Seguidos", "#"], ["followRequests", "Solicitudes", "/me/follow-requests"],
];
const TOOLS = [["moderation", "Moderación", "/moderation"], ["administration", "Administración", "/admin"]];
// Página en la que «está» el usuario en la demo, para mostrar el estado activo.
const CURRENT = "ratings";

function siteHeader(menuHtml) {
  return `<header class="site"><div class="row">
    <div class="left"><a class="brand" href="#"><i>♪</i>music-platform</a>
      <nav class="gnav"><a href="#">Explorar</a><a href="#">Listas</a><a href="#">Comunidad</a></nav></div>
    <div class="hsearch">${icon("search")}<span>Buscar artistas, discos, canciones…</span><kbd>/</kbd></div>
    <div class="right"><div class="lang"><span class="on">ES</span><span>EN</span></div>
      <button class="add">${icon("plus")}Añadir</button><button class="bell">${icon("bell")}<b>3</b></button>
      <div class="um" id="um"><button class="trigger" id="trigger" aria-haspopup="true" aria-expanded="false" aria-controls="drop">
        <span class="av s">${USER.initial}</span><span>${USER.name}</span>${icon("chev", "i chev")}</button>
        <div class="drop" id="drop" hidden>${menuHtml}</div></div></div>
  </div></header><main class="bg">${"<div></div>".repeat(24)}</main>`;
}

// Comportamiento propuesto para todas las variantes (y ya aplicado en el sitio): abre al posar
// el cursor; al salir espera 400 ms antes de cerrar; desplazar, pulsar dentro o abrir con clic
// lo fija. Con `opts.openDelay` añade intención de apertura (evita aperturas al pasar de largo).
function wireMenu(opts = {}) {
  const um = document.getElementById("um"), trigger = document.getElementById("trigger"), drop = document.getElementById("drop");
  let open = false, pinned = false, closeT = null, openT = null;
  const note = document.getElementById("state");
  const paint = () => { drop.hidden = !open; trigger.setAttribute("aria-expanded", String(open)); if (note) note.textContent = open ? (pinned ? "abierto · fijado" : "abierto por cursor") : "cerrado"; };
  const set = (v) => { clearTimeout(closeT); clearTimeout(openT); open = v; if (!v) pinned = false; paint(); };
  const pin = () => { clearTimeout(closeT); if (open) { pinned = true; paint(); } };
  um.addEventListener("mouseenter", () => { clearTimeout(closeT); if (open) return; if (opts.openDelay) openT = setTimeout(() => set(true), opts.openDelay); else set(true); });
  um.addEventListener("mouseleave", () => { clearTimeout(openT); if (!open || pinned || opts.legacy) { if (opts.legacy) set(false); return; } closeT = setTimeout(() => set(false), 400); });
  trigger.addEventListener("click", () => { if (opts.legacy) return set(!open); if (!open) { set(true); pinned = true; paint(); } else if (!pinned) pin(); else set(false); });
  if (!opts.legacy) ["wheel", "pointerdown", "touchmove"].forEach((e) => drop.addEventListener(e, pin, { passive: true }));
  document.addEventListener("pointerdown", (e) => { if (open && !um.contains(e.target)) set(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && open) { set(false); trigger.focus(); } });
  drop.addEventListener("click", (e) => { if (e.target.closest("a")) e.preventDefault(); });
  if (new URLSearchParams(location.search).has("open")) { set(true); pinned = true; paint(); }
}

function mockBar(active) {
  const pages = [["0-actual.html", "Actual"], ["a-lista.html", "A · Lista afinada"], ["b-columnas.html", "B · Dos columnas"], ["c-estanteria.html", "C · Estantería"]];
  return `<div class="mock-bar"><a href="index.html">Índice</a><span class="sep"></span>${pages.map(([h, l]) => `<a href="${h}"${h === active ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</div>`;
}
