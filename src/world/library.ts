/** The University Library: a raised terrace, tall tapered columns under a wide roof, and the grand stair down to the lawn. */
import * as THREE from 'three';
import { campus, groundAt, type Ring } from './campus';
import { createFacadeMaterial, Walls } from './facade';
import { matte, Shape } from './mesh';
import { signBoard } from './signs';
import { solids } from './solids';

const STONE = 0xd8c9ab, PANEL = 0xf0b483, DARK = 0x3a332c;
/** Height of the terrace over the lawn. */
const DECK = 5.2, STAIR = 14.2, STAIR_TOP = -17.5, STAIR_FOOT = -5.6;

export function buildLibrary(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), walls = new Walls();
  group.name = 'library';
  const body = campus.buildings.find((b) => b.name === 'University Library')!, roof = campus.buildings.find((b) => b.kind === 'canopy' && b.tiers[0].rings[0].includes(-98.8))!;
  const ring = body.tiers[0].rings[0], edge = roof.tiers[0].rings[0], top = roof.tiers[0].y, soffit = top - 1.25;

  // Panelled walls, with dark glass between the middle columns.
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length, a: [number, number] = [ring[j], ring[j + 1]], b: [number, number] = [ring[i], ring[i + 1]];
    const front = Math.abs(a[1] + 40.9) < 0.6 && Math.abs(b[1] + 40.9) < 0.6;
    walls.add(...a, ...b, body.foot - 1.2, DECK, body.foot, 'ribbon', STONE, 0.3);
    if (!front) {
      const n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 7.6));
      for (let k = 0; k < n; k++) {
        const at = (t: number): [number, number] => [a[0] + (b[0] - a[0]) * t / n, a[1] + (b[1] - a[1]) * t / n];
        walls.add(...at(k), ...at(k + 1), DECK, soffit, DECK, 'blank', k % 2 ? PANEL : 0xf6c194, 0.1 + k * 0.07);
      }
    }
  }
  const z = -40.9;
  // West to east along the front: three panels, three of glass, three panels.
  for (let k = 0; k < 9; k++) {
    const x0 = -31.2 + k * 6.94, x1 = x0 + 6.94, glass = k >= 3 && k < 6;
    walls.add(x0, z, x1, z, DECK, soffit, DECK, glass ? 'curtain' : 'blank', glass ? DARK : k % 2 ? PANEL : 0xf6c194, 0.2 + k * 0.05);
    if (!glass) for (let y = DECK + 2.7; y < soffit; y += 2.7) s.paint(0xa98268).box((x0 + x1) / 2, y, z + 0.02, 6.94, 0.05, 0.06);
  }
  const mesh = walls.mesh(createFacadeMaterial())!;
  group.add(mesh);
  solids.add([ring], body.foot - 2, top);

  // The roof with its deep pale edge.
  s.paint(0xe2d7bf).prism([edge], soffit + 0.35, top).paint(0xcbb78f);
  const inner = edge.map((v, i) => i % 2 ? v + (v < -70 ? 0.9 : -0.9) : v * (1 - 0.9 / Math.max(1, Math.abs(v))));
  s.prism([inner], soffit, soffit + 0.35);
  solids.add([edge], soffit, top);

  // Columns thicken towards the roof and carry a sloping bracket.
  const column = (x: number, zz: number, ox: number, oz: number, foot: number): void => {
    const w = 0.95, d = 1.35, along = ox ? 1 : 0;
    s.paint(STONE).box(x, foot, zz, along ? d : w, soffit - foot, along ? w : d);
    s.box(x + ox * 0.55, soffit - 1.5, zz + oz * 0.55, along ? d + 1.1 : w, 1.5, along ? w : d + 1.1);
    s.box(x + ox * 1.2, soffit - 0.7, zz + oz * 1.2, along ? d + 2 : w, 0.7, along ? w : d + 2);
    solids.box(x - 0.6, zz - 0.6, x + 0.6, zz + 0.6, foot, soffit);
  };
  for (let k = 0; k < 11; k++) column(-34.7 + k * 6.94, -32.6, 0, 1, DECK);
  for (const x of [-60.4, 61.4]) for (let k = 0; k < 7; k++) column(x, -49 - k * 7.4, Math.sign(x), 0, body.foot - 0.5);
  for (const x of [-56, -49, -42, 43, 50, 57]) column(x, -47.4, 0, 1, DECK);
  for (let k = 0; k < 17; k++) column(-56 + k * 7.05, -96.4, 0, -1, body.foot - 0.5);

  // Terrace on posts, with planters for a railing and square lamps on the piers.
  const deck: Ring = [-61, -51, -61, STAIR_TOP, 62, STAIR_TOP, 62, -51];
  s.paint(0xcabd9f).prism([deck], DECK - 0.85, DECK);
  solids.add([deck], DECK - 0.85, DECK);
  const rail = (x0: number, z0: number, x1: number, z1: number): void => {
    const l = Math.hypot(x1 - x0, z1 - z0), yaw = -Math.atan2(z1 - z0, x1 - x0), n = Math.max(1, Math.round(l / 7));
    s.paint(0x7a4a3a).box((x0 + x1) / 2, DECK, (z0 + z1) / 2, l, 0.95, 0.5, yaw);
    solids.turned((x0 + x1) / 2, (z0 + z1) / 2, yaw, l / 2, 0.25, DECK - 0.5, DECK + 1);
    for (let k = 0; k <= n; k++) {
      const x = x0 + (x1 - x0) * k / n, zz = z0 + (z1 - z0) * k / n;
      s.paint(STONE).box(x, DECK - 0.85, zz, 0.75, 1.95, 0.75).paint(0x2a2623).box(x, DECK + 1.1, zz, 0.5, 0.08, 0.5).box(x, DECK + 1.68, zz, 0.56, 0.1, 0.56);
      s.paint(0xfff1cf).box(x, DECK + 1.18, zz, 0.42, 0.5, 0.42);
    }
  };
  rail(-61, STAIR_TOP - 0.3, -STAIR - 0.6, STAIR_TOP - 0.3); rail(STAIR + 0.6, STAIR_TOP - 0.3, 62, STAIR_TOP - 0.3);
  rail(-60.7, -50, -60.7, STAIR_TOP - 0.3); rail(61.7, STAIR_TOP - 0.3, 61.7, -50);
  for (let x = -54; x < 62; x += 7) for (const zz of [STAIR_TOP - 1, -29]) {
    if (Math.abs(x) < STAIR + 1) continue;
    const y = groundAt(x, zz) - 0.5;
    s.paint(STONE).box(x, y, zz, 0.8, DECK - 0.85 - y, 0.8);
    solids.post(x, zz, 0.5, DECK - 0.4);
  }

  // The stair: a slope to walk on, drawn as steps.
  const low = Math.min(groundAt(-STAIR, STAIR_FOOT), groundAt(STAIR, STAIR_FOOT)), steps = Math.round((DECK - low) / 0.155), run = (STAIR_FOOT - STAIR_TOP) / steps;
  for (let k = 0; k < steps; k++) {
    const y = DECK - (k + 1) * (DECK - low) / steps, zz = STAIR_TOP + (k + 1) * run, flare = Math.max(0, k - steps * 0.6) * 0.16;
    s.paint(k % 2 ? 0xdccfb4 : 0xd3c5a8).quad([-STAIR - flare, y, zz], [STAIR + flare, y, zz], [STAIR + flare, y, zz - run], [-STAIR - flare, y, zz - run]);
    s.paint(k % 2 ? 0x9f9074 : 0xb3a486).quad([-STAIR - flare, y - 0.155, zz], [STAIR + flare, y - 0.155, zz], [STAIR + flare, y, zz], [-STAIR - flare, y, zz]);
  }
  solids.add([[-STAIR, STAIR_TOP - 0.05, STAIR, STAIR_TOP - 0.05, STAIR, STAIR_FOOT, -STAIR, STAIR_FOOT]], low - 1, DECK, (_x, zz) => Math.min(DECK, Math.max(low, DECK - (zz - STAIR_TOP) / (STAIR_FOOT - STAIR_TOP) * (DECK - low))));
  for (const side of [-1, 1]) {
    // Solid cheeks beside the stair, and a handrail down the middle of each half.
    const x = side * (STAIR + 0.35), n = 10;
    for (let k = 0; k < n; k++) {
      const a = STAIR_TOP + (STAIR_FOOT - STAIR_TOP) * k / n, b = STAIR_TOP + (STAIR_FOOT - STAIR_TOP) * (k + 1) / n, h = (t: number): number => DECK + 1 - (t - STAIR_TOP) / (STAIR_FOOT - STAIR_TOP) * (DECK - low);
      const X0 = x - 0.35, X1 = x + 0.35;
      s.paint(STONE).quad([X1, low - 1, b], [X1, low - 1, a], [X1, h(a), a], [X1, h(b), b]).quad([X0, low - 1, a], [X0, low - 1, b], [X0, h(b), b], [X0, h(a), a]).quad([X0, h(b), b], [X1, h(b), b], [X1, h(a), a], [X0, h(a), a]);
      solids.box(X0, a, X1, b, low - 1, h(a));
    }
    s.quad([x - 0.35, low - 1, STAIR_FOOT], [x + 0.35, low - 1, STAIR_FOOT], [x + 0.35, low + 1, STAIR_FOOT], [x - 0.35, low + 1, STAIR_FOOT]);
    for (let k = 0; k < 7; k++) { const t = k / 6, zz = STAIR_TOP + (STAIR_FOOT - STAIR_TOP) * t; s.paint(0x4d4a45).box(side * 4.8, DECK - t * (DECK - low), zz, 0.05, 0.95, 0.05); }
    const y = (t: number): number => DECK + 0.95 - t * (DECK - low), X = side * 4.8;
    s.quad([X - 0.03, y(1), STAIR_FOOT], [X + 0.03, y(1), STAIR_FOOT], [X + 0.03, y(0), STAIR_TOP], [X - 0.03, y(0), STAIR_TOP]);
  }

  // Doors, hanging lamps and the flag.
  s.paint(0x46585a); for (const x of [-4, 0, 4]) s.box(x, DECK, z + 0.12, 2.4, 2.7, 0.12);
  for (const x of [-6.94, 0, 6.94]) s.paint(0x2a2623).box(x, soffit - 3.2, -36.5, 0.06, 3.2, 0.06).box(x, soffit - 6.2, -36.5, 0.55, 3, 0.55);
  s.paint(0xc9ccd0).post(0, top, -46, 0.09, 12, 8, 0.14);
  s.paint(0xb22234); for (let k = 0; k < 7; k++) s.box(1.55, top + 9.4 + k * 0.3, -46, 3, 0.15, 0.03);
  s.paint(0xf2f0ea); for (let k = 0; k < 6; k++) s.box(1.55, top + 9.55 + k * 0.3, -46, 3, 0.15, 0.03);
  s.paint(0x2b3a67).box(0.65, top + 10.4, -46, 1.25, 1.12, 0.05);
  group.add(s.mesh(matte));
  group.add(signBoard('UNIVERSITY LIBRARY', { x: -17.3, y: DECK + 2.1, z: z + 0.06, yaw: 0, height: 0.55, ink: '#2b241d' }));
  return group;
}
