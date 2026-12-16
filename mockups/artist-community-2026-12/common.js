// Contexto de página, estados y piezas comunes. ?votos=0|1 &yo=0|1 &shot=1
const P = new URLSearchParams(location.search);
const ST = { votos: P.get("votos") ?? "0", yo: P.get("yo") ?? "0" };
const LV = [["S",91,100,"#2fae5a"],["A",81,90,"#86c96a"],["B",71,80,"#b3cd4c"],["C",61,70,"#e6d94f"],["D",51,60,"#ec9a45"],["E",21,50,"#e0614f"],["F",1,20,"#b2352f"]];
const ink = (i) => (i === 6 ? "#f2ede4" : "#14120f");
const lvOf = (s) => LV.findIndex((l) => s >= l[1] && s <= l[2]);
const lv = (i, st = "") => `<span class="lv" style="background:${LV[i][3]};color:${ink(i)};${st}">${LV[i][0]}</span>`;
const chip = (s) => `<span class="chip" style="background:${LV[lvOf(s)][3]};color:${ink(lvOf(s))}">${s}</span>`;
const cov = (d, st = "") => `<span class="cov" style="${st}"><img src="covers/${d.c}" alt="${d.t}" loading="eager">${d.ep ? '<span class="ep">EP</span>' : ""}</span>`;
const pips = (n) => `<span class="pips" aria-hidden="true">${[1,2,3,4,5].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</span>`;
const faltan = (n) => (n === 4 ? "Falta 1 voto" : `Faltan ${5 - n} votos`);
const ctx = () => {
  const on = ST.votos === "1", name = on ? "Mötley Crüe" : "Sabrina Carpenter", all = DISCS[on ? "motley" : "sabrina"];
  const ranked = all.filter((d) => d.score !== null).sort((a, b) => b.score - a.score || a.y - b.y);
  const wait = all.filter((d) => d.score === null).sort((a, b) => b.n - a.n || b.y - a.y);
  // Tier list propia de ejemplo: con votos, ubicada; sin votos, todo en la bandeja.
  const own = on ? [[0,[1,5,0]],[1,[3,10]],[2,[2,11]],[3,[7]],[4,[9]]].map(([t, ids]) => [t, ids.map((i) => all[i])]) : [];
  return { on, name, all, ranked, wait, own, yo: ST.yo === "1" };
};
const people = (c) => [["Ana R.","Lo mejor de los ochenta",9,[1,0,5,3]],["Marcos V.","Sin nostalgia",11,[7,1,10,11]],["Julia P.","Del peor al mejor",14,[5,1,3,2]]].map(([o, t, n, ids]) => ({ o, t, n, ds: ids.map((i) => c.all[i]) }));
function shell(current, render) {
  const draw = () => {
    const c = ctx();
    document.body.innerHTML = `<div class="site-header"><div class="bar"><span class="brand"><i>♪</i> music-platform</span></div></div>
    <main class="wrap"><div class="ctx"><p class="crumbs">Inicio / <b>${c.name}</b></p><h1>${c.name}</h1><div class="tabs2"><span>Discografía</span><span>Integrantes</span><span>Biografía</span><span>Conciertos</span></div><p class="gap">[La discografía queda igual]</p></div>
    <section class="com">${render(c)}</section><section class="cmt"><h2>Comentarios</h2><p>[Quedan igual]</p></section></main>
    <div class="state"><div><button data-k="votos" data-v="0">Sin votos</button><button data-k="votos" data-v="1">Con votos</button></div><div><button data-k="yo" data-v="0">Visitante</button><button data-k="yo" data-v="1">Con tu tier list</button></div></div>
    <nav class="mock-bar"><a href="index.html">Auditoría</a>${[["a-tablero","A · Tablero"],["b-cara-a-cara","B · Cara a cara"],["c-recta","C · La recta"]].map(([h, l]) => `<a href="${h}.html?votos=${ST.votos}&yo=${ST.yo}" ${h === current ? "aria-current=page" : ""}>${l}</a>`).join("")}</nav>`;
    document.querySelectorAll(".state button").forEach((b) => { b.setAttribute("aria-pressed", ST[b.dataset.k] === b.dataset.v); b.onclick = () => { ST[b.dataset.k] = b.dataset.v; history.replaceState(null, "", `?votos=${ST.votos}&yo=${ST.yo}`); draw(); }; });
    document.querySelectorAll('.com a[href="#"]').forEach((a) => a.addEventListener("click", (e) => e.preventDefault()));
    if (P.get("shot")) document.body.classList.add("shot");
  };
  draw();
}
