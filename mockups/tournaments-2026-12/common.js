// Datos, estados y piezas comunes. ?act=0 (hoy: lo que hay en la base) | 1 (con actividad: ejemplo) &shot=1 (sin barra)
const Q = new URLSearchParams(location.search), ACT = (Q.get("act") ?? "0") === "1";
const SEEDS = ["Quiet Riot","Ratt","Def Leppard","Bon Jovi","Mötley Crüe","Dokken","Warrant","W.A.S.P.","Whitesnake","Poison","Europe","KIX","Keel","FireHouse","Winger","L.A. Guns"];
const PAIRS = [[1,16],[8,9],[4,13],[5,12],[2,15],[7,10],[3,14],[6,11]].map((p) => p.map((i) => SEEDS[i - 1]));
const HUES = ["#6b4a2f","#3f5a5a","#5a3a4a","#4a5230","#4a4468","#6a3d33","#2f5068","#5c5228"];
const hue = (n) => HUES[[...n].reduce((a, c) => a + c.charCodeAt(0), 0) % HUES.length];
const ini = (n) => n.replace(/[^\p{L} ]/gu, "").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
// Cara de un participante: su foto o sus iniciales sobre un color.
const face = (n, cls = "") => `<span class="face ${cls}" style="background-color:${hue(n)}">${PH[n] ? `<img src="img/${PH[n].f}" alt="">` : `<b>${ini(n)}</b>`}</span>`;
const credit = (...ns) => `Fotos: ${ns.filter((n) => PH[n]).map((n) => PH[n].c).join(" / ")}`;
const DUELS = ACT
  ? [["Ratt","Mötley Crüe",64],["Radiohead","Tame Impala",48],["Taylor Swift","Lorde",41],["Guns N’ Roses","Def Leppard",27],["Kendrick Lamar","Killer Mike",12]]
  : [["Ratt","Mötley Crüe",1]];
const plays = ACT ? 14 : 1;
const votes = (n) => `${n} ${n === 1 ? "voto" : "votos"}`;
const BRACKETS = ACT ? [["Glam Metal Bands","16 artistas",14,"Poison",["Poison","Bon Jovi","Ratt","Europe"]],["Voces del pop actual","8 artistas",9,"Chappell Roan",["Chappell Roan","Dua Lipa","Lorde","Sabrina Carpenter"]],["Alternativo de cabecera","4 artistas",5,"Radiohead",["Radiohead","Fiona Apple","Tame Impala","Lorde"]]] : [];
const LIVE = { t: "Pop en vivo", stage: "Cuartos de final", closes: "Cierra hoy a las 21:00", m: [["Sabrina Carpenter","Fiona Apple"],["Dua Lipa","Lorde"],["Chappell Roan","Tame Impala"],["Taylor Swift","Radiohead"]] };
const TABLE = [["Def Leppard",10],["Ratt",7],["Poison",6],["Dokken",4]];
const btn = (t, cls = "") => `<button class="b ${cls}">${t}</button>`;
// Duelo horizontal: dos mitades que se tocan para votar.
const duel = ([a, b, n], cls = "") => `<div class="duel ${cls}" role="group" aria-label="Duelo: ${a} contra ${b}">
  ${[a, b].map((x) => `<button class="side" data-v="${x}" aria-label="Votar por ${x}">${face(x)}<span class="nm"><strong>${x}</strong><small>Toca para votar</small></span></button>`).join('<i class="vs" aria-hidden="true">VS</i>')}</div>
  <div class="invite" hidden><span><b></b>Tu voto cuenta con una cuenta; al entrar vuelves a este duelo.</span><span class="ac">${btn("Iniciar sesión")}${btn("Crear cuenta", "p")}</span></div>
  <div class="dfoot"><span>${votes(n)}</span><button class="lnk">No conozco a ninguno</button><span class="cr">${credit(a, b)}</span></div>`;
const pair = (a, b) => `<span class="pair">${face(a)}${face(b)}</span>`;
const CREATE = [["Cuadro","Tú decides quién gana cada cruce."],["Torneo en vivo","Todos votan los mismos cruces y avanzan los más votados."],["Liga","Todos contra todos, con tabla y ascensos."],["Enfrentamiento","Dos artistas, discos o canciones frente a frente."]];
const PAGES = [["a-cartel","A · Cartel"],["b-cuadro","B · El cuadro"],["c-cartelera","C · Cartelera"],["d-combinada","D · Combinada"]];
function shell(cur, body, lead = "Vota duelos, juega cuadros y sigue ligas y torneos en vivo.") {
  document.body.innerHTML = `<header class="site-header"><div class="bar"><span class="brand"><i>♪</i> music-platform</span><nav class="site-nav"><a>Explorar</a><a>Listas</a><a aria-current="page">Torneos</a><a>Comunidad</a></nav><span class="hsearch">Buscar artistas <kbd>/</kbd></span><span class="acct"><span>Iniciar sesión</span><span class="btn-amber">Crear cuenta</span></span></div></header>
  <main class="w"><div class="top"><div><h1>Torneos</h1><p>${lead}</p></div>${btn("Crear <span aria-hidden='true'>▾</span>", "p")}</div>
  <nav class="tabs3"><a aria-current="page">Todo</a><a>En vivo</a><a>Cuadros</a><a>Enfrentamientos</a><a>Ligas</a></nav>${body}</main>
  ${Q.get("shot") ? "" : `<nav class="mock-bar"><a href="index.html">Índice</a>${PAGES.map(([f, t]) => `<a href="${f}.html?act=${+ACT}" ${f === cur ? 'aria-current="page"' : ""}>${t}</a>`).join("")}<a href="?act=${+!ACT}">${ACT ? "Ver hoy" : "Ver con actividad"}</a></nav>`}`;
  document.querySelectorAll(".side").forEach((s) => s.onclick = () => { const i = s.parentElement.nextElementSibling; i.hidden = false; i.querySelector("b").textContent = `Entra para votar por ${s.dataset.v}. `; s.parentElement.querySelectorAll(".side").forEach((o) => o.classList.toggle("on", o === s)); });
}
