/** Plane geometry used by the campus compiler. Points are [x, z] in metres. */
export const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
export const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
/** `poly` is an outer ring followed by its holes. */
export const inside = (x, y, poly) => inRing(x, y, poly[0]) && !poly.slice(1).some((h) => inRing(x, y, h));
export const bounds = (r) => r.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e9, 1e9, -1e9, -1e9]);
const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02;
export const open = (r) => (r.length > 1 && same(r[0], r.at(-1)) ? r.slice(0, -1) : r);

/** Joins the member ways of a multipolygon into closed rings. */
export function rings(ways) {
  const left = ways.map((w) => w.slice()), out = [];
  while (left.length) {
    let ring = left.pop();
    while (!same(ring[0], ring.at(-1))) {
      const i = left.findIndex((w) => [w[0], w.at(-1)].some((p) => same(p, ring.at(-1))));
      if (i < 0) break;
      const [w] = left.splice(i, 1);
      ring = ring.concat((same(w[0], ring.at(-1)) ? w : w.reverse()).slice(1));
    }
    if (ring.length > 3) out.push(open(ring));
  }
  return out;
}

export function simplify(points, tolerance) {
  const keep = new Uint8Array(points.length); keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop(), [ax, ay] = points[a], dx = points[b][0] - ax, dy = points[b][1] - ay, l = Math.hypot(dx, dy);
    let far = -1, most = tolerance;
    for (let i = a + 1; i < b; i++) {
      const d = l > 1e-6 ? Math.abs((points[i][0] - ax) * dy - (points[i][1] - ay) * dx) / l : Math.hypot(points[i][0] - ax, points[i][1] - ay);
      if (d > most) { most = d; far = i; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return points.filter((_, i) => keep[i]);
}
export function simplifyRing(ring, tolerance) {
  let far = 0, most = 0;
  ring.forEach((p, i) => { const d = Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1]); if (d > most) { most = d; far = i; } });
  return [...simplify(ring.slice(0, far + 1), tolerance).slice(0, -1), ...simplify([...ring.slice(far), ring[0]], tolerance).slice(0, -1)];
}

/** The way most of the walls of a ring run, in radians from 0 to a quarter turn. */
export function bearing(ring) {
  const bins = new Float64Array(90);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > 0.5) bins[((Math.round(Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI) % 90) + 90) % 90] += l;
  });
  let best = 0, most = -1;
  for (let i = 0; i < 90; i++) { const s = bins[i] * 1.01 + bins[(i + 1) % 90] + bins[(i + 89) % 90]; if (s > most) { most = s; best = i; } }
  return best * Math.PI / 180;
}

/** Outline of the set cells of a grid, straightened along the grid. Returns closed rings in cell units, holes included. */
export function outline(mask, w, h, tolerance) {
  const at = (x, y) => x >= 0 && y >= 0 && x < w && y < h && mask[y * w + x] === 1, next = new Map();
  const add = (x, y, X, Y) => { const k = y * (w + 1) + x; if (!next.has(k)) next.set(k, []); next.get(k).push(Y * (w + 1) + X); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y)) {
    if (!at(x, y - 1)) add(x, y, x + 1, y);
    if (!at(x + 1, y)) add(x + 1, y, x + 1, y + 1);
    if (!at(x, y + 1)) add(x + 1, y + 1, x, y + 1);
    if (!at(x - 1, y)) add(x, y + 1, x, y);
  }
  const out = [];
  while (next.size) {
    const start = next.keys().next().value, ring = [];
    let k = start;
    do {
      ring.push([k % (w + 1), Math.floor(k / (w + 1))]);
      const to = next.get(k), n = to.pop();
      if (!to.length) next.delete(k);
      k = n;
    } while (k !== start && next.has(k));
    if (ring.length < 4) continue;
    const r = simplifyRing(ring, tolerance), n = r.length;
    if (n < 4) continue;
    // Walls that nearly follow the grid are laid exactly along it.
    const kind = r.map((p, i) => { const q = r[(i + 1) % n], dx = Math.abs(q[0] - p[0]), dy = Math.abs(q[1] - p[1]); return dy < dx * 0.35 ? 'h' : dx < dy * 0.35 ? 'v' : 'd'; });
    const line = r.map((p, i) => { const q = r[(i + 1) % n]; return kind[i] === 'h' ? (p[1] + q[1]) / 2 : (p[0] + q[0]) / 2; });
    out.push(r.map((p, i) => {
      const j = (i + n - 1) % n, q = [...p];
      for (const e of [j, i]) { if (kind[e] === 'h') q[1] = line[e]; if (kind[e] === 'v') q[0] = line[e]; }
      return q;
    }));
  }
  return out;
}

/** Shrinks (or with `grow` widens) a mask by one cell. */
export function shift(mask, w, h, grow) {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let n = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < w && Y < h && mask[Y * w + X]) n++; }
    out[y * w + x] = grow ? +(n > 0) : +(n === 9);
  }
  return out;
}
/** Separate patches of a mask with at least `least` cells. */
export function patches(mask, w, h, least) {
  const seen = new Uint8Array(mask.length), out = [];
  for (let s = 0; s < mask.length; s++) if (mask[s] && !seen[s]) {
    const cells = [s]; seen[s] = 1;
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i], x = c % w;
      for (const n of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (n >= 0 && n < mask.length && mask[n] && !seen[n]) { seen[n] = 1; cells.push(n); }
    }
    if (cells.length >= least) { const m = new Uint8Array(mask.length); for (const c of cells) m[c] = 1; out.push({ mask: m, size: cells.length, cells }); }
  }
  return out;
}
