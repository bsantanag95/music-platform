shell("a-tablero", (c) => {
  const used = LV.map((_, i) => c.ranked.filter((d) => lvOf(d.score) === i));
  const last = used.findLastIndex((u) => u.length);
  const waiting = (small) => `<ul class="wait ${small ? "s" : ""}">${c.wait.map((d) => `<li><a href="#" title="${d.t}">${cov(d)}${pips(d.n)}${small ? "" : `<span class="t">${d.t}</span>`}<span class="small">${d.n} de 5</span></a></li>`).join("")}</ul>`;
  const main = c.on
    ? `<h3>El tier de la comunidad</h3><p class="note">Según la nota media de cada disco, a partir de 5 valoraciones.</p>
      <div class="board">${used.slice(0, last + 1).map((u, i) => `<div class="lvl">${lv(i)}<ul>${u.map((d) => `<li><a href="#" title="${d.t}">${cov(d)}<span class="sc">${chip(d.score)}</span></a></li>`).join("")}</ul></div>`).join("")}</div>
      ${last < 6 ? `<p class="none">${LV.slice(last + 1).map((_, i) => lv(i + last + 1)).join("")}<span class="small">sin discos</span></p>` : ""}
      <div class="sub"><h4>Les faltan votos</h4><p class="note">Cada disco necesita 5 valoraciones para tener nivel.</p>${waiting(true)}</div>`
    : `<h3>El tier se arma con tus votos</h3><p class="note">Un disco entra cuando llega a 5 valoraciones. Toca uno para valorarlo.</p>${waiting(false)}`;
  const mine = !c.yo
    ? `<h3>¿Cómo los ordenarías tú?</h3><p class="note">Coloca los discos de ${c.name} de S a F. Necesitas una cuenta.</p><a href="#" class="btn p">Arma tu tier list</a>`
    : c.on
      ? `<div class="head"><h3>Tu tier list</h3><span class="small">Solo tú</span></div><div class="prev">${c.own.slice(0, 3).map(([t, ds]) => `<div>${lv(t)}${ds.map((d) => cov(d)).join("")}</div>`).join("")}</div><a href="#" class="btn s">Abrir la tuya</a>`
      : `<div class="head"><h3>Tu tier list</h3><span class="small">Solo tú</span></div><p class="note">La creaste, pero sus 9 discos siguen sin nivel.</p><a href="#" class="btn p">Ubicar los discos</a>`;
  const lists = c.on ? `<div><div class="head"><h3>Las de otras personas</h3><a href="#" class="link">Ver las 8</a></div><ul class="rows">${people(c).map((p) => `<li><a href="#"><span class="av">${p.o[0]}</span><span class="g"><span class="t">${p.t}</span><span class="small">${p.o} · ${p.n} discos</span></span><span class="mini">${p.ds.slice(0, 3).map((d) => cov(d)).join("")}</span></a></li>`).join("")}</ul></div>` : "";
  const duels = c.on ? `<div><h3>Duelos y torneos</h3><ul class="rows"><li><a href="#"><span class="g"><span class="t">Contra Ratt</span><span class="small">1 voto</span></span><span class="link">Votar</span></a></li><li><a href="#"><span class="g"><span class="t">Aparece en 1 torneo</span></span><span class="link">Ver</span></a></li></ul></div>` : "";
  return `<header><h2>Comunidad</h2>${c.on ? `<p class="facts">${c.ranked.length} de ${c.all.length} discos con nivel</p>` : ""}</header><div class="grid"><div>${main}</div><aside><div class="mine">${mine}</div>${lists}${duels}</aside></div>`;
});
