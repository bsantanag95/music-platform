shell("b-cara-a-cara", (c) => {
  if (!c.on) {
    const votes = `<ul class="rows votes">${c.wait.map((d) => `<li><a href="#">${cov(d)}<span class="g"><span class="t">${d.t}</span><span class="small">${faltan(d.n)}</span></span>${pips(d.n)}</a></li>`).join("")}</ul>`;
    const mine = `<h3>${c.yo ? "Tu orden" : "¿Y el tuyo?"}</h3><p class="note">${c.yo ? "Tu tier list tiene sus 9 discos sin nivel. Cuando los ubiques, aquí verás en qué coincides con los demás." : "Ordena los discos de S a F y compáralos con los de la comunidad cuando haya votos."}</p><div class="tray">${c.all.map((d) => cov(d)).join("")}</div><a href="#" class="btn p">${c.yo ? "Ubicar los discos" : "Arma tu tier list"}</a>`;
    return `<header><h2>La comunidad y tú</h2></header><div class="two"><div><h3>La comunidad aún no decide</h3><p class="note">Cada disco necesita 5 valoraciones.</p>${votes}</div><div>${mine}</div></div>`;
  }
  const ownOf = Object.fromEntries(c.own.map(([t, ds]) => [t, ds]));
  const place = new Map(c.own.flatMap(([t, ds]) => ds.map((d) => [d, t])));
  const diff = c.ranked.map((d) => ({ d, a: lvOf(d.score), b: place.get(d) })).filter((x) => x.b !== undefined && x.a !== x.b).sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b)).slice(0, 3);
  const top = new Set(diff.map((x) => x.d));
  const it = (d) => `<a href="#" title="${d.t}" class="${c.yo && top.has(d) ? "sw" : ""}">${cov(d)}</a>`;
  const rows = LV.slice(0, 5).map((_, i) => { const l = c.ranked.filter((d) => lvOf(d.score) === i), r = ownOf[i] ?? []; return `<div class="side l ${l.length ? "" : "e"}" style="grid-column:1;grid-row:${i + 2}">${l.map(it).join("")}</div><span style="grid-column:2;grid-row:${i + 2};display:grid">${lv(i)}</span>${c.yo ? `<div class="side ${r.length ? "" : "e"}" style="grid-column:3;grid-row:${i + 2}">${r.map(it).join("")}</div>` : ""}`; }).join("");
  return `<header><h2>La comunidad y tú</h2><p class="facts">${c.ranked.length} de ${c.all.length} discos con nivel</p></header>
  <div class="vs"><div class="hd l"><h3>La comunidad</h3></div><span></span><div class="hd"><h3>${c.yo ? "Tú" : ""}</h3></div>${rows}${c.yo ? "" : `<div class="ghost"><h4>¿Coincides?</h4><p class="note">Ordena los discos de ${c.name} y mira dónde piensas distinto.</p><a href="#" class="btn p">Arma tu tier list</a></div>`}</div>
  ${c.yo ? `<div class="diff">${diff.map((x) => `<a href="#">${cov(x.d)}<span><span class="t">${x.d.t}</span><span class="p small">${lv(x.a)} ellos ${lv(x.b)} tú</span></span></a>`).join("")}</div>` : ""}
  <div class="foot"><div><h3>Tier lists de otras personas</h3><ul class="rows">${people(c).map((p) => `<li><a href="#"><span class="av">${p.o[0]}</span><span class="g"><span class="t">${p.t}</span><span class="small">${p.o} · ${p.n} discos</span></span><span class="mini">${p.ds.map((d) => cov(d)).join("")}</span></a></li>`).join("")}</ul></div><div><h3>Duelos y torneos</h3><ul class="rows"><li><a href="#"><span class="g"><span class="t">Contra Ratt</span><span class="small">1 voto</span></span><span class="link">Votar</span></a></li></ul></div></div>`;
});
