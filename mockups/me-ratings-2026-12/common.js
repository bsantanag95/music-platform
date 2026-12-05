// Utilidades compartidas por los mockups de /me/ratings (2026-12). No es código de la app.
(function () {
  const R = window.RATINGS.map((e, i) => ({ ...e, id: "r" + i }));

  // Orden "Mejor nota" de la app: estrellas, después puntaje (sin puntaje al final), después fecha.
  function byBest(a, b) {
    if (b.s !== a.s) return b.s - a.s;
    if ((b.d ?? -1) !== (a.d ?? -1)) return (b.d ?? -1) - (a.d ?? -1);
    return b.at.localeCompare(a.at);
  }

  // Banda de 10 puntos de unas estrellas: ½★ = 1–10 … 5★ = 91–100.
  function band(stars) {
    const hi = stars * 20;
    return [hi - 9, hi];
  }

  const fmt = (n, d = 1) => n.toLocaleString("es", { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmtStars = (s) => (Number.isInteger(s) ? String(s) : fmt(s));

  // Fila de cinco estrellas con media estrella dibujada (no el carácter ½).
  function starsRow(value, size = 12) {
    let html = `<span class="stars" role="img" aria-label="${fmtStars(value)} estrellas" style="--sz:${size}px">`;
    for (let i = 1; i <= 5; i++) {
      const fill = value >= i ? 1 : value >= i - 0.5 ? 0.5 : 0;
      const id = "h" + Math.random().toString(36).slice(2, 8);
      html += `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="0" width="${24 * fill}" height="24"/></clipPath></defs>` +
        `<path class="o" d="M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.87l-5.5 2.88 1.05-6.12L3.1 9.3l6.15-.9z"/>` +
        (fill ? `<path class="f" clip-path="url(#${id})" d="M12 2.8l2.75 5.6 6.15.9-4.45 4.33 1.05 6.12L12 16.87l-5.5 2.88 1.05-6.12L3.1 9.3l6.15-.9z"/>` : "") +
        `</svg>`;
    }
    return html + "</span>";
  }

  function cover(e, cls = "") {
    return e.c
      ? `<img class="cv ${cls}" src="${e.c}" alt="" loading="lazy">`
      : `<span class="cv cv-empty ${cls}" aria-hidden="true">${e.k === "A" ? "◎" : "♪"}</span>`;
  }

  const scored = R.filter((e) => e.d !== null);
  const scores = scored.map((e) => e.d).sort((a, b) => a - b);
  const mean = scores.reduce((s, v) => s + v, 0) / scores.length;
  const median = scores.length % 2 ? scores[(scores.length - 1) / 2] : (scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2;
  const meanStars = R.reduce((s, e) => s + e.s, 0) / R.length;

  window.MR = {
    all: R,
    best: [...R].sort(byBest),
    albums: R.filter((e) => e.k === "A").sort(byBest),
    songs: R.filter((e) => e.k === "S").sort(byBest),
    scored,
    unscored: R.filter((e) => e.d === null),
    stats: { mean, median, meanStars, min: scores[0], max: scores[scores.length - 1], n: R.length },
    band, fmt, fmtStars, starsRow, cover,
    typeLabel: (e) => (e.k === "A" ? "Álbum" : "Canción"),
  };
})();
