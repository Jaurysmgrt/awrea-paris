/**
 * Dentelle de Chantilly de l'enveloppe (page après paiement, 23/12) : tulle fin, grandes fleurs ombrées
 * au fil (grillé, mat, jours), cordonnet, bord festonné et cils posés un par un. Dessin original fait
 * pour la Maison, d'après le modèle montré par la Maison sans en reprendre l'image (RESSOURCES.md).
 * Dessiné dans un canvas par scripts/dentelle/rendre.mjs, puis mis en tissu par scripts/dentelle/tissu.py.
 */
const L = 1200,
  H = 1020,
  M = 70,
  F = 560,
  K = 2,
  N = "9,9,9";
function hasard(g) {
  return () => {
    g |= 0;
    g = (g + 0x6d2b79f5) | 0;
    let t = Math.imul(g ^ (g >>> 15), 1 | g);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const toile = (w, h) => {
  const c = document.createElement("canvas");
  c.width = w * K;
  c.height = h * K;
  const x = c.getContext("2d");
  x.scale(K, K);
  x.lineCap = "round";
  x.lineJoin = "round";
  return [c, x];
};
const trait = (x, a, l, clair = 0) => {
  const v = 9 + clair;
  x.strokeStyle = `rgba(${v},${v},${v},${a})`;
  x.lineWidth = l;
};
const TAU = Math.PI * 2;
function tulle(x, w, h, r, pas = 9.4) {
  // mailles hexagonales fines, à peine irrégulières
  const s = new Map(),
    q = pas / Math.sqrt(3);
  const som = (i, j) => {
    const k = i + "," + j;
    if (!s.has(k)) s.set(k, [i * pas * 0.5 + (r() - 0.5) * 1.5, j * q * 0.5 + (r() - 0.5) * 1.5]);
    return s.get(k);
  };
  x.beginPath();
  for (let l = -1; l < h / (q * 1.5) + 1; l++)
    for (let c = -1; c < w / pas + 1; c++) {
      const i = c * 2 + (l & 1),
        j = l * 3;
      const A = som(i, j),
        B = som(i + 1, j + 1),
        C = som(i + 2, j),
        D = som(i + 1, j + 3);
      x.moveTo(...A);
      x.lineTo(...B);
      x.lineTo(...C);
      x.moveTo(...B);
      x.lineTo(...D);
    }
  trait(x, 0.82, 1.15);
  x.stroke();
}
function cordonnet(x, r, pts, l) {
  // fil de contour brillant, d'épaisseur vivante
  for (let k = 0; k < 2; k++) {
    let e = 1;
    for (let i = 1; i < pts.length; i++) {
      e = e * 0.8 + 0.2 * (0.6 + r() * 0.9);
      trait(x, 0.97, l * e * (k ? 0.55 : 1));
      const o = k ? (r() - 0.5) * l * 0.9 : 0;
      x.beginPath();
      x.moveTo(pts[i - 1][0] + o, pts[i - 1][1] + o);
      x.lineTo(pts[i][0] + o, pts[i][1] + o);
      x.stroke();
    }
  }
}
function petale(x, r, R, sp, o = {}) {
  const ph = r() * TAU,
    pl = o.pli ?? 0.045,
    bi = (r() - 0.5) * 0.5,
    creux = 0.05 + r() * 0.09; // bord ondé, tombé de côté, creux au milieu
  const long = (s) =>
    R *
    (1 - 0.25 * Math.pow(Math.abs(s), 3.2) - creux * Math.exp(-s * s * 22) + pl * Math.sin(s * 4.6 + ph) + pl * 0.45 * Math.sin(s * 9.5 + ph * 1.7));
  const pt = (s, f = 1) => {
    const l = long(s) * f,
      a = s * sp * (0.55 + 0.45 * f) + bi * f * f * 0.45;
    return [Math.sin(a) * l, -Math.cos(a) * l];
  };
  const bord = [];
  for (let s = -1; s <= 1.001; s += 0.04) bord.push(pt(s));
  const g1 = [],
    d1 = [];
  for (let f = 0.04; f < 1; f += 0.08) {
    g1.push(pt(-1, f));
    d1.push(pt(1, f));
  }
  const pts = [...g1, ...bord, ...d1.reverse()],
    p = new Path2D();
  pts.forEach((q, i) => p[i ? "lineTo" : "moveTo"](...q));
  p.closePath();
  x.save();
  x.globalCompositeOperation = "destination-out";
  x.fill(p);
  x.restore();
  const T = o.ton ?? 0.3 + r() * 0.3;
  x.save();
  x.clip(p);
  const g = x.createRadialGradient(0, 0, R * 0.04, 0, 0, R * 1.02);
  g.addColorStop(0, `rgba(${N},.92)`);
  g.addColorStop(0.3, `rgba(${N},${T + 0.22})`);
  g.addColorStop(0.62, `rgba(${N},${T * 0.55})`);
  g.addColorStop(0.88, `rgba(${N},${T + 0.08})`);
  g.addColorStop(1, `rgba(${N},.82)`);
  x.fillStyle = g;
  x.fill(p);
  const n = Math.max(6, Math.round((R * sp * 2) / 3.1));
  for (let i = 0; i <= n; i++) {
    const s = -1 + (2 * i) / n,
      f0 = 0.1 + r() * 0.12,
      f1 = r() < 0.3 ? 0.6 + r() * 0.3 : 1;
    trait(x, 0.55 + r() * 0.35, 0.65 + r() * 0.6);
    x.beginPath();
    x.moveTo(...pt(s, f0));
    for (let f = f0; f <= f1; f += 0.15) x.lineTo(...pt(s + Math.sin(f * 6 + ph) * 0.02, f));
    x.stroke();
  } // grillé
  for (let f = 0.24; f < 0.99; f += 4.2 / R) {
    trait(x, 0.22 + r() * 0.16, 0.7);
    x.beginPath();
    for (let s = -1; s <= 1.01; s += 0.2) x[s === -1 ? "moveTo" : "lineTo"](...pt(s, f));
    x.stroke();
  }
  if (R > 34 && r() < 0.5) {
    x.globalCompositeOperation = "destination-out";
    x.fillStyle = "#000";
    const m = Math.round((R * sp) / 5.2);
    for (let i = 1; i < m; i++) {
      const [a, b] = pt(-0.8 + (1.6 * i) / m, 0.78);
      x.beginPath();
      x.arc(a, b, 1.5 + r() * 0.5, 0, TAU);
      x.fill();
    }
  } // jours
  x.restore();
  cordonnet(x, r, pts, o.fil ?? 2.1);
}
function fleur(x, r, cx, cy, R, o = {}) {
  // pivoine un peu de biais, jamais deux fois la même
  x.save();
  x.translate(cx, cy);
  x.rotate(r() * TAU);
  if (!o.face) {
    const e = 0.78 + r() * 0.22;
    x.scale(1, e);
  }
  x.rotate(r() * TAU);
  const c = o.couches ?? [
    [6 + (r() < 0.5), 1, 0.6],
    [5 + (r() < 0.5), 0.74, 0.66],
    [5, 0.5, 0.72],
    [4, 0.29, 0.85],
  ];
  c.forEach(([n, e, sp], q) => {
    const d = r() * TAU,
      od = Array.from({ length: n }, (_, i) => i).sort(() => r() - 0.5);
    for (const i of od) {
      x.save();
      x.rotate(d + (i * TAU) / n + (r() - 0.5) * 0.34);
      petale(x, r, R * e * (0.86 + r() * 0.26), sp * (0.88 + r() * 0.3), { fil: 1.1 + R * 0.0105, ton: 0.32 + q * 0.12 + r() * 0.24 });
      x.restore();
    }
  });
  for (let i = 0; i < 11; i++) {
    const a = r() * TAU,
      d = Math.sqrt(r()) * R * 0.1;
    x.fillStyle = `rgba(${N},.98)`;
    x.beginPath();
    x.arc(Math.cos(a) * d, Math.sin(a) * d, R * 0.026 + 0.7, 0, TAU);
    x.fill();
  }
  x.restore();
}
function feuille(x, r, cx, cy, a, l, g = 0.34) {
  // feuille dentée : une moitié mate, l'autre grillée
  x.save();
  x.translate(cx, cy);
  x.rotate(a);
  const c = (r() - 0.5) * 0.5,
    ax = (f) => [Math.sin(c * f) * l * f, -Math.cos(c * f) * l * f];
  const cote = (sg) => {
    const q = [];
    for (let f = 0; f <= 1.001; f += 0.04) {
      const [px, py] = ax(f),
        w = l * g * Math.pow(Math.sin(Math.PI * Math.pow(f, 0.8)), 0.85) * (1 + 0.09 * Math.sin(f * 30));
      q.push([px + sg * w, py]);
    }
    return q;
  };
  const gg = cote(-1),
    dd = cote(1),
    ner = Array.from({ length: 14 }, (_, i) => ax(i / 13));
  const P = (q) => {
    const p = new Path2D();
    q.forEach((k, i) => p[i ? "lineTo" : "moveTo"](...k));
    p.closePath();
    return p;
  };
  const tout = P([...gg, ...[...dd].reverse()]),
    mat = P([...dd, ...[...ner].reverse()]);
  x.save();
  x.globalCompositeOperation = "destination-out";
  x.fill(tout);
  x.restore();
  x.save();
  x.clip(tout);
  x.fillStyle = `rgba(${N},.3)`;
  x.fill(tout);
  x.fillStyle = `rgba(${N},.5)`;
  x.fill(mat);
  for (let f = -0.2; f < 1; f += 3 / l) {
    const [px, py] = ax(Math.max(0, f));
    trait(x, 0.5 + r() * 0.35, 0.7 + r() * 0.5);
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px - l * g, py - l * 0.24);
    x.moveTo(px, py);
    x.lineTo(px + l * g, py - l * 0.24);
    x.stroke();
  }
  x.restore();
  cordonnet(x, r, gg, 1.7);
  cordonnet(x, r, dd, 1.7);
  cordonnet(x, r, ner, 1.7);
  x.restore();
}
function branche(x, r, cx, cy, a, l) {
  const sens = r() < 0.5 ? -1 : 1,
    pts = [[cx, cy, a]];
  let px = cx,
    py = cy;
  const n = 22;
  for (let i = 0; i < n; i++) {
    a += sens * (0.05 + 0.05 * (i / n));
    px += Math.sin(a) * (l / n);
    py -= Math.cos(a) * (l / n);
    pts.push([px, py, a]);
  }
  cordonnet(x, r, pts, 2.6);
  for (let i = 5; i < n; i += 4) {
    const k = pts[i],
      t = 0.7 + r() * 0.5;
    feuille(x, r, k[0], k[1], k[2] + 0.8, 30 * t);
    feuille(x, r, k[0], k[1], k[2] - 0.8, 30 * t);
  }
  const f = pts.at(-1);
  fleur(x, r, f[0], f[1], 17 + r() * 9, {
    couches: [
      [5, 1, 0.62],
      [4, 0.5, 0.8],
    ],
  });
}
function semis(x, w, h, r, o = {}) {
  tulle(x, w, h, r);
  const g = [...(o.fixes ?? [])],
    libre = (px, py, d, e) => g.every(([a, b, c]) => Math.hypot(a - px, b - py) > (c + d) * e);
  for (let e = 0; e < 2500; e++) {
    const R = 62 + r() * 46,
      px = r() * w,
      py = r() * h;
    if (libre(px, py, R, o.serre ?? 1.12)) g.push([px, py, R]);
  }
  for (const [px, py, R] of g)
    for (let i = 0, n = R > 55 ? 3 : 1, d = r() * TAU; i < n; i++)
      branche(x, r, px, py, d + (i * TAU) / n + (r() - 0.5) * 0.7, R * (1.6 + r() * 0.6));
  for (const [px, py, R] of g)
    for (let i = 0, d = r() * TAU, n = 4; i < n; i++) {
      const a = d + (i * TAU) / n + (r() - 0.5) * 0.6;
      feuille(x, r, px + Math.sin(a) * R * 0.72, py - Math.cos(a) * R * 0.72, a, R * (0.62 + r() * 0.2), 0.36);
    }
  for (const [px, py, R] of g) fleur(x, r, px, py, R);
  for (let e = 0; e < 1600; e++) {
    const px = r() * w,
      py = r() * h;
    if (libre(px, py, 7, 1.12)) {
      g.push([px, py, 9]);
      if (r() < 0.55) fleur(x, r, px, py, 9 + r() * 5, { couches: [[5, 1, 0.65]] });
      else {
        x.fillStyle = `rgba(${N},.95)`;
        x.beginPath();
        x.arc(px, py, 2.6, 0, TAU);
        x.fill();
      }
    }
  }
}
const decoupe = (x, p) => {
  x.save();
  x.globalCompositeOperation = "destination-in";
  x.fill(p);
  x.restore();
};
const voile = (x, p, a) => {
  x.save();
  x.globalCompositeOperation = "destination-over";
  x.fillStyle = `rgba(${N},${a})`;
  x.fill(p);
  x.restore();
};
function festons(b, r, mini, maxi, rentre = 0.45) {
  const lob = [];
  let i = 2;
  while (i < b.length - 1) {
    const R = mini + r() * (maxi - mini),
      dx = b[i + 1][0] - b[i - 1][0],
      dy = b[i + 1][1] - b[i - 1][1],
      n = Math.hypot(dx, dy);
    lob.push([b[i][0] - (dy / n) * R * rentre, b[i][1] + (dx / n) * R * rentre, R]);
    let s = 0;
    while (s < R * 1.62 && i < b.length - 1) {
      i++;
      s += Math.hypot(b[i][0] - b[i - 1][0], b[i][1] - b[i - 1][1]);
    }
  }
  return lob;
}
function bordure(x, r, p, lob, court, long, garde) {
  // ganse du feston, picots, puis les cils, un par un
  const onde = (R, a, i) => R * (1 + 0.03 * Math.sin(a * 6 + i));
  lob.forEach(([cx, cy, R], i) => {
    let suite = [];
    const pose = () => {
      if (suite.length > 2) cordonnet(x, r, suite, 2.3);
      suite = [];
    };
    const pas = 4.7 / R;
    let reste = 0;
    for (let a = 0; a <= TAU + 0.02; a += 0.03) {
      const f = onde(R, a, i),
        px = cx + Math.cos(a) * f,
        py = cy + Math.sin(a) * f;
      x.save();
      x.setTransform(1, 0, 0, 1, 0, 0);
      const d = x.isPointInPath(p, px, py);
      x.restore();
      if (d || (garde && !garde(px, py)) || lob.some(([u, v, w], k) => k !== i && Math.hypot(px - u, py - v) < w)) {
        pose();
        continue;
      }
      suite.push([px, py]);
      reste += 0.03;
      if (reste < pas) continue;
      reste = 0;
      const brins = r() < 0.3 ? 2 : 1;
      for (let b = 0; b < brins; b++) {
        const l = court + r() * (long - court);
        let t = a + (r() - 0.5) * 0.34,
          X = px,
          Y = py;
        const tour = (r() - 0.5) * 0.16;
        const q = [
          [X - Math.cos(a) * 2, Y - Math.sin(a) * 2],
          [X, Y],
        ];
        for (let k = 0; k < 7; k++) {
          t += tour;
          X += (Math.cos(t) * l) / 7;
          Y += (Math.sin(t) * l) / 7;
          q.push([X, Y]);
        }
        q.forEach((_, k) => {
          if (!k) return;
          trait(x, 0.94, 1.35 - k * 0.11);
          x.beginPath();
          x.moveTo(...q[k - 1]);
          x.lineTo(...q[k]);
          x.stroke();
        });
      }
    }
    pose();
  });
}
function liseré(x, r, pts, l) {
  for (let k = 0; k < 4; k++) {
    const o = (k - 1.5) * l * 0.28;
    cordonnet(
      x,
      r,
      pts.map(([a, b]) => [a + o, b + o * 0.6]),
      l * 0.42,
    );
  }
  trait(x, 0.75, l * 1.1);
  x.beginPath();
  pts.forEach((p, i) => x[i ? "lineTo" : "moveTo"](...p));
  x.stroke();
}
const ligne = (p, pas = 3) => {
  const o = [p[0]];
  for (let i = 1; i < p.length; i++) {
    const [a, b] = p[i - 1],
      [c, d] = p[i],
      n = Math.max(1, Math.round(Math.hypot(c - a, d - b) / pas));
    for (let k = 1; k <= n; k++) o.push([a + ((c - a) * k) / n, b + ((d - b) * k) / n]);
  }
  return o;
};
function piece(w, h, graine, p, lob, o) {
  const [c, x] = toile(w, h);
  x.translate(M, M);
  const r = hasard(graine),
    q = new Path2D(p);
  lob.forEach(([a, b, R], i) => {
    const e = new Path2D();
    for (let t = 0; t < TAU; t += 0.05) {
      const f = R * (1 + 0.03 * Math.sin(t * 6 + i));
      e[t ? "lineTo" : "moveTo"](a + Math.cos(t) * f, b + Math.sin(t) * f);
    }
    e.closePath();
    q.addPath(e);
  });
  semis(x, w - 2 * M, h - 2 * M, r, { ...o, fixes: [...(o.fixes ?? []), ...lob.map(([a, b, R]) => [a, b, R * 0.96])] });
  decoupe(x, q);
  voile(x, q, o.voile);
  bordure(x, r, p, lob, o.court, o.long, o.garde);
  return [c, x, r];
}
function dos() {
  const p = new Path2D();
  p.rect(0, 0, L, H);
  const [c, x, r] = piece(L + 2 * M, H + 2 * M, 11, p, [], { voile: 0.04, serre: 1.1 });
  liseré(
    x,
    r,
    [
      [4, 2],
      [4, H - 4],
      [L - 4, H - 4],
      [L - 4, 2],
    ],
    5,
  );
  return c;
}
function rabat() {
  const r = hasard(29),
    b = ligne([
      [8, F],
      [20, F - 54],
      [48, F - 92],
      [L / 2, 34],
    ]);
  const g = festons(b, r, 30, 50, 0.4).filter((q) => q[0] < L / 2 - 40 && q[1] < F - 40),
    lob = [...g, [L / 2, 62, 44], ...g.map(([a, y, R]) => [L - a, y, R])];
  const p = new Path2D();
  b.forEach((q, i) => p[i ? "lineTo" : "moveTo"](...q));
  [...b].reverse().forEach(([a, y]) => p.lineTo(L - a, y));
  p.closePath();
  return piece(L + 2 * M, F + 2 * M, 31, p, lob, {
    voile: 0.1,
    court: 13,
    long: 34,
    fixes: [[L / 2, 330, 112]],
    serre: 1.08,
    garde: (a, y) => y < F - 24,
  })[0];
}
function devant() {
  const [c, x] = toile(L + 2 * M, H + 2 * M);
  x.translate(M, M);
  const colle = (k, mir) => {
    x.save();
    x.setTransform(1, 0, 0, 1, 0, 0);
    if (mir) {
      x.translate(c.width, 0);
      x.scale(-1, 1);
    }
    x.drawImage(k, 0, 0);
    x.restore();
  };
  const cote = (graine) => {
    const r = hasard(graine + 1),
      b = [];
    for (let t = 0; t <= 1.0001; t += 0.004) {
      const u = 1 - t;
      b.push([
        u ** 3 * -8 + 3 * u * u * t * 250 + 3 * u * t * t * 236 + t ** 3 * 604,
        u ** 3 * 104 + 3 * u * u * t * 118 + 3 * u * t * t * 416 + t ** 3 * 604,
      ]);
    }
    const lob = festons(b, r, 36, 66);
    const p = new Path2D();
    p.moveTo(-8, H);
    b.forEach((q) => p.lineTo(...q));
    p.lineTo(700, H);
    p.closePath();
    return piece(L + 2 * M, H + 2 * M, graine, p, lob, { voile: 0.05, court: 17, long: 44, serre: 1.1 })[0];
  };
  colle(cote(47));
  colle(cote(90), true);
  {
    const r = hasard(6),
      b = ligne([
        [372, 590],
        [L - 372, 590],
      ]),
      lob = festons(b, r, 24, 38, 0.4);
    const p = new Path2D();
    p.moveTo(0, H);
    p.lineTo(318, 632);
    p.quadraticCurveTo(345, 594, 392, 590);
    p.lineTo(L - 392, 590);
    p.quadraticCurveTo(L - 345, 594, L - 318, 632);
    p.lineTo(L, H);
    p.closePath();
    const [k, y] = piece(L + 2 * M, H + 2 * M, 5, p, lob, { voile: 0.2, court: 12, long: 30, serre: 0.98 });
    cordonnet(
      y,
      r,
      ligne([
        [30, H - 36],
        [318, 632],
        [345, 600],
        [380, 591],
      ]),
      3,
    );
    cordonnet(
      y,
      r,
      ligne([
        [L - 30, H - 36],
        [L - 318, 632],
        [L - 345, 600],
        [L - 380, 591],
      ]),
      3,
    );
    colle(k);
  }
  x.save();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.clearRect(0, 0, M * K, c.height);
  x.clearRect((L + M) * K, 0, M * K, c.height);
  x.restore();
  liseré(
    x,
    hasard(3),
    [
      [4, 2],
      [4, H - 4],
      [L - 4, H - 4],
      [L - 4, 2],
    ],
    7,
  );
  return c;
}
