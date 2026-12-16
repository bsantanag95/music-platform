shell("c-recta", (c) => {
  const lo = 71, span = 30, x = (s) => ((s - lo + 0.5) / span) * 100;
  let chart = "";
  if (c.on) {
    const placed = [];
    for (const d of [...c.ranked].reverse()) { let r = 0; while (placed.some((p) => p.r === r && Math.abs(x(p.d.score) - x(d.score)) < 6.6)) r++; placed.push({ d, r }); }
    const h = (Math.max(...placed.map((p) => p.r)) + 1) * 82;
    chart = `<div class="axis" style="--h:${h}px">${placed.map((p) => `<a href="#" title="${p.d.t}" style="left:${x(p.d.score)}%;bottom:${p.r * 82 + 6}px">${cov(p.d)}${chip(p.d.score)}</a>`).join("")}</div>
      <div class="scale">${[2, 1, 0].map((i) => `<span style="flex:1;background:${LV[i][3]}">${LV[i][0]}</span>`).join("")}</div><p class="ticks small"><span>71</span><span>81</span><span>91</span><span>100</span></p>
      <ul class="vert">${c.ranked.map((d) => `<li><a href="#">${cov(d)}<span class="bar"><span class="t">${d.t}</span><i style="width:${d.score}%;background:${LV[lvOf(d.score)][3]}"></i></span>${chip(d.score)}</a></li>`).join("")}</ul>`;
  }
  const queue = `<ul class="queue">${c.wait.map((d) => `<li><a href="#">${cov(d)}<span class="g"><span class="t">${d.t}</span><span class="small">${faltan(d.n)}</span></span>${pips(d.n)}</a></li>`).join("")}</ul>`;
  return `<header><h2>${c.on ? "Cómo los puntúa la comunidad" : "Todavía sin nota de la comunidad"}</h2>${c.on ? `<p class="facts">${c.ranked.length} de ${c.all.length} discos con nota</p>` : ""}</header>
  ${c.on ? `${chart}<h3 style="margin-top:30px">Les faltan votos</h3>` : `<p class="note" style="margin-top:-14px">Un disco tiene nota cuando llega a 5 valoraciones.</p>`}${queue}
  <div class="strip"><div><h3>${c.yo ? "Tu tier list" : "¿Cómo los ordenarías tú?"}</h3><p class="note">${c.yo ? (c.on ? "9 discos ubicados. Solo tú la ves." : "Sus 9 discos siguen sin nivel.") : "De S a F, con tus notas como punto de partida."}</p><a href="#" class="btn ${c.yo && c.on ? "s" : "p"}">${c.yo ? (c.on ? "Abrir la tuya" : "Ubicar los discos") : "Arma tu tier list"}</a></div>
  ${c.on ? `<div><h3>Las de otras personas</h3><ul class="rows">${people(c).slice(0, 2).map((p) => `<li><a href="#"><span class="av">${p.o[0]}</span><span class="g"><span class="t">${p.t}</span><span class="small">${p.o} · ${p.n} discos</span></span></a></li>`).join("")}</ul></div><div><h3>Duelos y torneos</h3><ul class="rows"><li><a href="#"><span class="g"><span class="t">Contra Ratt</span><span class="small">1 voto</span></span><span class="link">Votar</span></a></li></ul></div>` : ""}</div>`;
});
