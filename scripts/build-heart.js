// Builds a soft, romantic heart and covers it with flowers. Everything is made of letters.
// The shape is a signed distance field (SDF): sdf(p) tells how far p is from the surface.
// Result: public/heart.bin, 20 numbers per letter (see FIELDS at the bottom).
import fs from 'node:fs';

const STEP = 0.0165;  // distance between letters in a row
const ROW = 0.0215;   // distance between rows
const MAX = 90000;

// ---------- small vector helpers ----------
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1e-9; return [a[0] / l, a[1] / l, a[2] / l]; };
const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// smooth curve through control points [x, y, z, radius]
function curve(P, n) {
  const ext = (a, b) => a.map((v, i) => 2 * v - b[i]);
  const Q = [ext(P[0], P[1]), ...P, ext(P.at(-1), P.at(-2))], out = [];
  for (let i = 1; i < Q.length - 2; i++) for (let k = 0; k < n; k++) {
    const t = k / n, [a, b, c, d] = Q.slice(i - 1, i + 3);
    out.push(a.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3)));
  }
  out.push(P.at(-1)); return out;
}

// ---------- shape ----------
// Two soft lobes that meet in one tip: [x, y, z, radius] from the top of a lobe to the tip.
const BODY = [
  [[-.345, .245, .02, .445], [-.27, -.10, .05, .375], [-.06, -.50, .08, .215], [.085, -.86, .09, .055]],
  [[.355, .265, -.02, .425], [.30, -.08, .02, .365], [.17, -.48, .06, .215], [.095, -.86, .09, .055]],
];
const FLAT_Z = 1.16;                             // a little flatter from front to back
// kind: 1 = warm vessel, 2 = violet vessel. Short, and a rose opens from each one.
const VESSELS = [
  [1, [[-.03, .30, -.06, .15], [-.05, .62, -.05, .135], [-.07, .98, -.01, .115]]],
  [2, [[.10, .28, .10, .13], [.17, .60, .09, .125], [.31, .88, .07, .105]]],
  [2, [[-.34, .45, -.10, .11], [-.37, .74, -.10, .095], [-.40, .93, -.06, .08]]],
];

// ---------- distance field ----------
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
function capsules(pts) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; out.push([...a, ...d, b[3] - a[3], 1 / (dot(d, d) + 1e-12)]); }
  return out;
}
const capDist = (p, s) => {
  const x = p[0] - s[0], y = p[1] - s[1], z = p[2] - s[2];
  const t = clamp((x * s[4] + y * s[5] + z * s[6]) * s[8]), a = x - t * s[4], b = y - t * s[5], c = z - t * s[6];
  return Math.sqrt(a * a + b * b + c * c) - s[3] - t * s[7];
};
const tubes = VESSELS.map(([kind, P]) => { const pts = curve(P, 8); return { kind, pts, caps: capsules(pts) }; });
const tubeDist = (p, t) => { let m = 9; for (const s of t.caps) { const d = capDist(p, s); if (d < m) m = d; } return m; };
const lobes = BODY.map((P) => capsules(curve(P, 5)));
const lobeDist = (p, caps) => { const q = [p[0], p[1], p[2] * FLAT_Z]; let m = 9; for (const s of caps) { const d = capDist(q, s); if (d < m) m = d; } return m / 1.06; };
function sdf(p) {
  let d = smin(lobeDist(p, lobes[0]), lobeDist(p, lobes[1]), .10);
  for (const t of tubes) d = smin(d, tubeDist(p, t), .06);
  return d;
}
function gradient(p) {
  const h = .004, g = [0, 0, 0];
  for (let i = 0; i < 3; i++) { const q = [...p]; q[i] += h; const a = sdf(q); q[i] -= 2 * h; g[i] = a - sdf(q); }
  return norm(g);
}
const snap = (p, n) => { for (let i = 0; i < n; i++) p = add(p, gradient(p), -sdf(p) * .95); return p; };

const AXIS = norm([.09, -1, .08]);

function nearestTube(p) { let k = 0, m = 9; tubes.forEach((t, i) => { const d = tubeDist(p, t); if (d < m) { m = d; k = i; } }); return [k, m]; }

// direction of the text: spiral like real muscle fibres, rings around vessels
function flow(p, n) {
  const [k, d] = nearestTube(p), w = clamp(1 - Math.max(0, d) / .05);
  const ring = norm(cross(n, AXIS)), down = norm(add(AXIS, n, -dot(AXIS, n)));
  const f = add([ring[0] * .84, ring[1] * .84, ring[2] * .84], down, .54);
  let best = 9, a = [0, 1, 0];
  for (const s of tubes[k].caps) { const e = capDist(p, s); if (e < best) { best = e; a = [s[4], s[5], s[6]]; } }
  a = norm(a); if (a[1] < 0) a = a.map((v) => -v);
  let t = add(norm(cross(a, n)), a, .22);
  if (w < 1 && dot(t, f) < 0) t = t.map((v) => -v);
  const o = [0, 1, 2].map((i) => f[i] * (1 - w) + t[i] * w);
  return norm(add(o, n, -dot(o, n)));
}

// ---------- lay rows of letters so they never overlap ----------
const grid = new Map(), cell = ROW * 1.01;
const key = (i, j, k) => (i + 200) * 1e6 + (j + 200) * 1e3 + k + 200;
const L = [];
function busy(p, row, idx, first) {
  const c = p.map((v) => Math.floor(v / cell));
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) {
    const list = grid.get(key(c[0] + a, c[1] + b, c[2] + d)); if (!list) continue;
    for (const q of list) {
      const lim = L[q].row === row && Math.abs(L[q].idx - idx) < 7 ? STEP * .7 : first ? ROW : ROW * .82;
      if ((L[q].p[0] - p[0]) ** 2 + (L[q].p[1] - p[1]) ** 2 + (L[q].p[2] - p[2]) ** 2 < lim * lim) return true;
    }
  }
  return false;
}
const cellOf = (p) => key(...p.map((v) => Math.floor(v / cell)));
function trace(p0, row) {
  const start = L.length;
  for (const dir of [1, -1]) {
    let p = p0, prev = null;
    for (let i = 0; i < 240; i++) {
      p = snap(p, 2); const n = gradient(p); let f = flow(p, n);
      if (prev) { if (dot(f, prev) < 0) f = f.map((v) => -v); if (dot(f, prev) < .8) break; }
      if (dir > 0 || i > 0) {
        if (busy(p, row, dir * i, i === 0)) { if (i === 0) return false; break; }
        const c = cellOf(p); grid.has(c) ? grid.get(c).push(L.length) : grid.set(c, [L.length]);
        L.push({ p, n, f, row, idx: dir * i });
      }
      prev = f; p = add(p, f, STEP * dir);
    }
  }
  if (L.length - start < 4) { while (L.length > start) { const c = cellOf(L.at(-1).p); grid.get(c).pop(); L.pop(); } return false; }
  return true;
}
let row = 0, t0 = Date.now();
for (let i = 0; i < 90000 && L.length < MAX; i++) {
  let p = [-.95 + 1.9 * rnd(), -1 + 2.1 * rnd(), -.5 + 1.05 * rnd()];
  if (Math.abs(sdf(p)) > .12) continue;
  p = snap(p, 4); if (Math.abs(sdf(p)) > .004 || busy(p, -1, 0, true)) continue;
  if (trace(p, row)) row++;
}

// ---------- save helpers ----------
// FIELDS: position xyz, normal xyz, direction xyz, text index, kind, vessel, gold, end, occlusion,
//         flower center xyz, letter size, place on petal (0 = not a petal, .01 base .. 1 edge)
// kind: 0 heart, 1 warm vessel, 2 violet vessel, 3 rose, 4 gold
const out = []; let textPos = 0;
const save = (p, n, f, kind, ves, gold, end, ao, center, size, petal) => out.push(...p, ...n, ...f, textPos++, kind, ves, gold, end, ao, ...center, size, petal);
function occlusion(p, n) { let s = 0, w = 1; for (const h of [.03, .07, .13, .22, .34]) { s += w * Math.max(0, h - sdf(add(p, n, h))) / h; w *= .8; } return clamp(1 - .42 * s); }
const mix3 = (a, b, c, x, y, z) => [0, 1, 2].map((i) => a[i] * x + b[i] * y + c[i] * z);

// the skin under the flowers
const rows = []; L.forEach((l) => (rows[l.row] ??= []).push(l));
for (const r of rows) { r.sort((a, b) => a.idx - b.idx); for (const l of r) {
  const [k, d] = nearestTube(l.p), e = tubes[k].pts.at(-1), v = norm(add(e, tubes[k].pts.at(-3), -1));
  if (d < .03 && dot(add(e, l.p, -1), v) < 0) { textPos++; continue; }
  save(l.p, l.n, l.f, d < .03 ? tubes[k].kind : 0, clamp(1 - Math.max(0, d) / .05), 0, 1, occlusion(l.p, l.n), l.p, 1.5, 0);
} }

// ---------- flowers: every petal is a few short rows of text ----------
function petal(c, A, T, B, angle, R, tilt, curl, size, kind, ves, ao, wide) {
  const e = mix3(T, B, A, Math.cos(angle), Math.sin(angle), 0), S = cross(A, e);
  const read = e[1] < 0 ? 1 : -1;               // keep the text upright on every petal
  const stepU = .0135 * size / R, n = Math.max(3, Math.round(1 / stepU)); let p = add(c, e, R * .05);
  for (let i = 0; i < n; i++) {
    const u = (i + .5) / n, th = tilt + .45 - curl * u * u, D = mix3(e, A, S, Math.cos(th), Math.sin(th), 0);
    p = add(p, D, R / n);
    const w = R * wide * Math.sin(Math.PI * (.10 + .80 * u ** 1.25)) ** .75, m = Math.max(1, Math.round(2 * w / (.0102 * size)));
    for (let j = 0; j < m; j++) {
      const v = m > 1 ? ((j + .5) / m * 2 - 1) * read : 0, ruffle = .10 * R * u * Math.sin(v * 5 + angle * 7);
      const q = add(add(p, S, v * w), A, .30 * w * v * v + ruffle * .5), N = norm(add(cross(D, S), S, -.55 * v));
      save(q, N, S.map((x) => x * read), kind, ves, 0, 1, ao * (kind === 3 ? 1 : .22 + .78 * clamp(sdf(q) / (R * .46))), c, size, Math.max(.01, u));
    }
  }
}
function flower(c, A, R, size, layers, kind, ves, ao) {
  const T = norm(cross(A, [.3, .9, .2])), B = cross(A, T); let turn = rnd() * 6.3;
  for (const [count, length, tilt, curl, wide] of layers) { for (let i = 0; i < count; i++) petal(c, A, T, B, turn + (i + (rnd() - .5) * .16) / count * 6.2832, R * length, tilt, curl, size, kind, ves, ao, wide); turn += Math.PI / count + .25; }
}
function stamens(c, A, R, count, high) { // golden threads in the middle
  const T = norm(cross(A, [.3, .9, .2])), B = cross(A, T);
  for (let i = 0; i < count; i++) { const a = i * 2.4, s = Math.sqrt((i + .5) / count) * .24;
    for (let k = 0; k < high; k++) { const h = (k + 1) / high, q = add(add(c, mix3(T, B, A, Math.cos(a), Math.sin(a), 0), R * s * (.4 + .6 * h)), A, R * (.22 + .34 * h)); save(q, norm(add(A, T, .3)), B, 4, 0, k === high - 1 ? 1 : .35, 1, 1, c, k === high - 1 ? .62 : .4, 0); } }
}
const BLOOM = [[6, 1, .10, .8, .47], [5, .70, .50, .8, .50], [3, .42, .95, .6, .56]];   // petals, length, tilt, curl, width
const spots = [];
for (const [min, max, tries] of [[.175, .20, 500], [.135, .165, 2500], [.095, .125, 8000], [.055, .085, 24000]]) for (let i = 0; i < tries; i++) {
  let p = [-.95 + 1.9 * rnd(), -1 + 2.0 * rnd(), -.5 + 1.05 * rnd()]; if (Math.abs(sdf(p)) > .09) continue;
  let R = min + (max - min) * rnd(); p = snap(p, 4);
  const [k, d] = nearestTube(p), onTube = d < .025, back = p[2] < -.18;
  if (onTube) { if (R > .085) continue; if (dot(add(tubes[k].pts.at(-1), p, -1), norm(add(tubes[k].pts.at(-1), tubes[k].pts.at(-3), -1))) < .10) continue; }
  if (back && R < .08 && !onTube) continue; if (p[1] < -.72 && R > .10) continue;
  if (spots.some((s) => Math.hypot(s.p[0] - p[0], s.p[1] - p[1], s.p[2] - p[2]) < (s.R + R) * .66)) continue;
  spots.push({ p, R, kind: onTube ? tubes[k].kind : 0, ves: onTube ? 1 : 0 });
}
for (const s of spots) {
  const n = gradient(s.p), A = norm(add(n, [rnd() - .5, rnd() - .3, rnd() - .5], .45)), c = add(s.p, n, .004);
  flower(c, A, s.R * 1.12, s.R > .13 ? 1.2 : s.R > .09 ? 1.05 : .9, s.R > .05 ? BLOOM : BLOOM.slice(0, 2), s.kind, s.ves, .35 + .65 * occlusion(add(s.p, n, .03), n));
  if (s.R > .09) stamens(c, A, s.R * 1.1, 13, 2);
}
// roses that open from the vessels: many petals, tight in the middle
const ROSE = [[5, 1.08, .20, 1.0, .62], [5, .96, .48, 1.0, .64], [5, .80, .74, .95, .64], [4, .62, .98, .75, .72], [3, .46, 1.18, .5, .85], [3, .30, 1.32, .3, .9]];
tubes.forEach((t, i) => { const e = t.pts.at(-1).slice(0, 3), v = norm(add(t.pts.at(-1), t.pts.at(-3), -1)); flower(add(e, v, .035), norm(add(v, [0, .05, 1.05])), [.265, .225, .175][i], 1.0, ROSE, 3, 1, 1); });
fs.writeFileSync(new URL('../public/heart.bin', import.meta.url), Buffer.from(new Float32Array(out).buffer));
console.log(out.length / 20, 'letters,', spots.length, 'flowers,', (Date.now() - t0) / 1000, 's');
