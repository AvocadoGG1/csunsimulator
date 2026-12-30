/** Hand-made parts that give well-known buildings their look, placed on the surveyed walls after photographs. */
import * as THREE from 'three';
import { loadVehicleTextures } from '../engine/vehicleMaterials';
import { campus, groundAt, ringArea, type Building } from './campus';
import { matte, Shape } from './mesh';
import { signBoard } from './signs';
import { solids } from './solids';

const building = (name: RegExp): Building => campus.buildings.find((b) => b.name && name.test(b.name))!;
const satin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35, side: THREE.DoubleSide });

/** The spot on a building's walls nearest to a point, facing out, at a height that wall reaches. */
function wallAt(b: Building, x: number, z: number, y: number): { x: number; z: number; yaw: number } {
  let best = 1e9, out = { x, z, yaw: 0 };
  for (const t of b.tiers) {
    if (t.y < y || (t.from ?? -99) > y) continue;
    const r = t.rings[0], s = Math.sign(ringArea(r));
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], l = Math.hypot(dx, dz);
      if (l < 3) continue;
      const k = Math.max(0, Math.min(1, ((x - r[i]) * dx + (z - r[i + 1]) * dz) / (l * l))), px = r[i] + dx * k, pz = r[i + 1] + dz * k, d = Math.hypot(px - x, pz - z), nx = dz / l * s, nz = -dx / l * s;
      if (d < best && (x - px) * nx + (z - pz) * nz >= -0.01) { best = d; out = { x: px + nx * 0.12, z: pz + nz * 0.12, yaw: Math.atan2(nx, nz) }; }
    }
  }
  return out;
}

export function buildArchitecture(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), metal = new Shape();
  const envMap = loadVehicleTextures().envMap;
  const archGlass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.09, metalness: 0.4, envMap, envMapIntensity: 0.95, side: THREE.DoubleSide });
  group.name = 'architecture';
  const letters = (text: string, b: Building, x: number, z: number, y: number, height: number, ink: string, glow = false): void => { group.add(signBoard(text, { ...wallAt(b, x, z, y), y, height, ink, glow })); };

  // The Soraya: a louvred canopy on tall white fins, open to the pool, with the glass lobby behind.
  {
    const y0 = groundAt(56, 380), top = 12.3, X0 = 53.6, X1 = 86, Z0 = 352.6, Z1 = 412.6;
    metal.paint(0xe4e6e5);
    const blade = (x: number, z: number, yaw: number): void => { const y = groundAt(x, z) - 0.2; metal.box(x, y, z, 0.16, top - y, 0.75, yaw); solids.turned(x, z, yaw, 0.12, 0.4, y, top); };
    for (let z = Z0 + 1; z < Z1; z += 2.3) blade(X0 + 0.5, z, Math.PI / 2 + 0.35);
    for (let x = X0 + 2.6; x < X1; x += 2.3) blade(x, Z1 - 0.5, 0.35);
    const slats = (x0: number, z0: number, x1: number, z1: number): void => {
      for (const y of [top, top + 0.62]) { metal.box((x0 + x1) / 2, y, z0, x1 - x0, 0.14, 0.22).box((x0 + x1) / 2, y, z1, x1 - x0, 0.14, 0.22).box(x0, y, (z0 + z1) / 2, 0.22, 0.14, z1 - z0).box(x1, y, (z0 + z1) / 2, 0.22, 0.14, z1 - z0); }
      for (let z = z0 + 0.6; z < z1; z += 0.6) metal.box((x0 + x1) / 2, top + 0.1, z, x1 - x0, 0.3, 0.05);
      for (let x = x0 + 3; x < x1; x += 3) metal.box(x, top + 0.02, (z0 + z1) / 2, 0.1, 0.5, z1 - z0);
      solids.box(x0, z0, x1, z1, top, top + 0.7);
    };
    slats(X0 - 2.6, Z0 - 1, 69, Z1 + 2.2); slats(69, 405, X1, Z1 + 2.2);
    // Soaring bright white cylindrical columns at the Soraya's inner glass lobby corner (soraya.png).
    for (const [cx, cz] of [[68.8, 405.8], [68.8, 411.2]] as const) {
      const cy = groundAt(cx, cz) - 0.2;
      metal.paint(0xf2f3f0).post(cx, cy, cz, 0.34, top - cy, 18);
      solids.post(cx, cz, 0.36, top);
    }
    const soraya = building(/Soraya/);
    group.add(signBoard('THE SORAYA', { x: 62, y: top + 0.42, z: Z1 + 2.36, yaw: 0, height: 0.75, ink: '#3b4148' }));
    letters('VALLEY PERFORMING ARTS CENTER', soraya, 168, 372, y0 + 6.4, 0.5, '#5b5e60');
  }

  // Manzanita Hall: a white roof that sweeps up over the glass front, on slanting pairs of columns.
  {
    const x0 = -110, x1 = -15, line = (t: number): [number, number] => [198 - t * 19.5, 11.2 + 0.4 * t + 4.6 * t ** 2.6], n = 16;
    for (let k = 0; k < n; k++) {
      const [za, ya] = line(k / n), [zb, yb] = line((k + 1) / n);
      metal.paint(0xeeeeea).quad([x0, ya + 0.3, za], [x1, ya + 0.3, za], [x1, yb + 0.3, zb], [x0, yb + 0.3, zb]).paint(0xe6ddcf).quad([x0, yb - 0.12, zb], [x1, yb - 0.12, zb], [x1, ya - 0.12, za], [x0, ya - 0.12, za]);
      metal.paint(0xdedfdc).quad([x1, ya - 0.12, za], [x1, yb - 0.12, zb], [x1, yb + 0.3, zb], [x1, ya + 0.3, za]).quad([x0, yb - 0.12, zb], [x0, ya - 0.12, za], [x0, ya + 0.3, za], [x0, yb + 0.3, zb]);
    }
    const [ze, ye] = line(1); metal.quad([x0, ye - 0.12, ze], [x0, ye + 0.3, ze], [x1, ye + 0.3, ze], [x1, ye - 0.12, ze]);
    solids.box(x0, ze, x1, 192, 11.9, 12.4);
    for (let x = -104; x <= -18; x += 5.7) {
      const z = 181.6, y = groundAt(x, z), open = x > -30, foot = open ? 3.6 : 1.1, [, roof] = line((198 - z) / 19.5);
      s.paint(0xc9b48f).box(x, y - 0.4, z, 1.0, foot + 0.4, 1.0); solids.box(x - 0.5, z - 0.5, x + 0.5, z + 0.5, y - 1, y + foot);
      metal.paint(0xdfe1e0);
      for (const e of [-1, 1]) {
        const a = new THREE.Vector3(x + e * 0.2, y + foot, z), b = new THREE.Vector3(x + e * 1.35, roof, z - 0.5), way = b.clone().sub(a), l = way.length();
        metal.put(new THREE.CylinderGeometry(0.13, 0.16, l, 10), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()), new THREE.Vector3(1, 1, 1)));
      }
    }
    letters('MANZANITA HALL', building(/Manzanita/), -100, 180, 5, 0.6, '#4a4036');
  }

  // Student Recreation Center: the slanted glass box on the roof, the leaning grey prow, the lettering.
  {
    const src = building(/Student Recreation/), y = 16.4;
    const box = (x0: number, z0: number, x1: number, z1: number, a: number, b: number, lean: [number, number], hex: number): void => {
      const p = (x: number, z: number, up: number): THREE.Vector3Tuple => [x + (up ? lean[0] : 0), up ? b : a, z + (up ? lean[1] : 0)];
      metal.paint(hex).quad(p(x0, z1, 0), p(x1, z1, 0), p(x1, z1, 1), p(x0, z1, 1)).quad(p(x1, z0, 0), p(x0, z0, 0), p(x0, z0, 1), p(x1, z0, 1)).quad(p(x1, z1, 0), p(x1, z0, 0), p(x1, z0, 1), p(x1, z1, 1)).quad(p(x0, z0, 0), p(x0, z1, 0), p(x0, z1, 1), p(x0, z0, 1)).quad(p(x0, z1, 1), p(x1, z1, 1), p(x1, z0, 1), p(x0, z0, 1)).quad(p(x0, z0, 0), p(x1, z0, 0), p(x1, z1, 0), p(x0, z1, 0));
    };
    const glass = new Shape(), pane = (points: THREE.Vector3Tuple[]): void => { glass.paint(0x31505c).quad(points[0], points[1], points[2], points[3]); };
    // The glass box at the north end.
    box(406, -122, 425, -108, y, y + 5, [0, -1.4], 0xb9bfc4);
    pane([[424.4, y + 0.7, -122.25], [413, y + 0.7, -122.25], [413, y + 4.5, -123.32], [424.4, y + 4.5, -123.32]]); pane([[425.05, y + 0.7, -110], [425.05, y + 0.7, -121.6], [425.05, y + 4.5, -122.6], [425.05, y + 4.5, -111]]);
    metal.paint(0x8d959b); for (let k = 1; k < 8; k++) metal.box(413 + k * 1.43, y + 0.6, -122.85, 0.07, 4.1, 0.95); for (const h of [1.9, 3.2]) metal.box(418.7, y + h, -122.35 - h * 0.28, 11.4, 0.07, 0.1);
    // The prow at the south-west corner leans out over the walk.
    box(381.6, -2, 392, 19.6, 4.6, 17.6, [-2.6, 2.2], 0xaeb5ba);
    pane([[383, 7, 20.35], [390, 7, 20.35], [388.1, 15.8, 21.75], [381.1, 15.8, 21.75]]);
    pane([[380.6, 7.2, 3], [380.6, 7.2, 15], [379.2, 15.2, 16.4], [379.2, 15.2, 4.4]]);
    s.paint(0x9c1f2a).box(386.5, groundAt(386, 12), 9, 5.4, 4.6 - groundAt(386, 12), 18);
    solids.box(381.6, -2, 392, 19.6, 4.6, 17.6); solids.box(383.8, 0, 389.2, 18, groundAt(386, 12) - 1, 4.6);
    group.add(glass.mesh(archGlass));
    letters('STUDENT RECREATION CENTER', src, 412, -128, 14.6, 0.95, '#e9ebec');
    // The banner on the east side.
    const on = wallAt(src, 432, -90, 9), nx = Math.sin(on.yaw), nz = Math.cos(on.yaw), at = (u: number): [number, number] => [on.x + u * nz + nx * 0.05, on.z - u * nx + nz * 0.05];
    { const [X, Z] = at(0); s.paint(0xcfe5e6).box(X, 5.2, Z, 21, 9.4, 0.12, on.yaw).paint(0xb3202c).box(X + nx * 0.03, 12.9, Z + nz * 0.03, 21, 1.7, 0.12, on.yaw).paint(0x22262a).box(X + nx * 0.03, 5.2, Z + nz * 0.03, 21, 1.1, 0.12, on.yaw); }
    const put = (text: string, h: number, size: number, ink: string): void => { const [X, Z] = at(-3); group.add(signBoard(text, { x: X + nx * 0.12, y: h, z: Z + nz * 0.12, yaw: on.yaw, height: size, ink })); };
    put('WELCOME TO YOUR', 11.7, 0.55, '#4d5a60'); put('UNIVERSITY', 10.4, 1.15, '#b3202c'); put('STUDENT UNION', 8.8, 1.15, '#b3202c'); put('WHERE MATADORS BELONG', 7.2, 0.5, '#4d5a60');
  }

  // Sierra Tower: clocks on north & east faces, vertical concrete pilaster fins, stairwell slots, south shaft & mast.
  {
    const x = -79.6, y = 27.2, tower = building(/^Sierra Tower/), at = wallAt(tower, x, 40, 20), Z = at.z - 0.02;
    s.paint(0x3a3a38);
    // North face clock.
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, l = k % 3 ? 0.32 : 0.55; s.put(new THREE.BoxGeometry(0.1, l, 0.08), new THREE.Matrix4().makeRotationZ(a).premultiply(new THREE.Matrix4().makeTranslation(x + -Math.sin(a) * 1.35, y + Math.cos(a) * 1.35, Z))); }
    for (const [a, l, w] of [[1.95, 0.8, 0.13], [-0.9, 1.15, 0.09]]) s.put(new THREE.BoxGeometry(w, l, 0.08), new THREE.Matrix4().makeRotationZ(a).premultiply(new THREE.Matrix4().makeTranslation(x - Math.sin(a) * l / 2, y + Math.cos(a) * l / 2, Z - 0.04)));
    // Blank white stair-tower cladding on the east corner behind the east clock (so no window shows through, matching sierra_tower.png).
    s.paint(0xedece6).box(-75.96, 0.2, 56.3, 0.16, 30.1, 7.0);
    // East face clock (matching sierra_tower.png; clockwise facing +X turns towards -Z).
    const ex = -75.84, ez = 56.2;
    s.paint(0x3a3a38);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, l = k % 3 ? 0.28 : 0.48; s.put(new THREE.BoxGeometry(0.08, l, 0.1), new THREE.Matrix4().makeRotationX(-a).premultiply(new THREE.Matrix4().makeTranslation(ex, y + Math.cos(a) * 1.25, ez - Math.sin(a) * 1.25))); }
    for (const [a, l, w] of [[1.95, 0.72, 0.12], [-0.9, 1.05, 0.08]]) s.put(new THREE.BoxGeometry(0.08, l, w), new THREE.Matrix4().makeRotationX(-a).premultiply(new THREE.Matrix4().makeTranslation(ex + 0.03, y + Math.cos(a) * l / 2, ez - Math.sin(a) * l / 2)));
    for (let k = 0; k < 8; k++) s.paint(0x2c3338).box(-85, 1.6 + k * 3.55, Z + 0.02, 1.5, 1.9, 0.08);
    // Projecting white concrete pilaster ribs running full height along east & west walls (sierra_tower.png).
    s.paint(0xf0eee8);
    for (let z = 62; z <= 112; z += 4.35) {
      s.box(-75.75, 0.2, z, 0.36, 30.2, 0.34);
      if (z < 64 || z > 93) s.box(-86.55, 0.2, z, 0.36, 30.2, 0.34);
    }
    // Reddish-brown vertical seismic/exhaust shaft on the south end of Sierra Tower (sierra_hall_ext.png).
    s.paint(0x7c3430).box(-81.2, 16.5, 127.05, 1.55, 13.6, 0.85).paint(0x9a443e).box(-81.2, 16.5, 127.4, 2.2, 3.8, 0.6);
    // Rooftop antenna masts.
    metal.paint(0xb8bec2).post(-84.5, 34.4, 73.5, 0.06, 4.2, 8).post(-83.0, 34.4, 76.2, 0.05, 3.4, 8);
  }

  // Sierra Hall: horizontal white sun-canopy shelves along north & south walls, brick entry portico, Sierra Quad planters.
  {
    const sh = building(/^Sierra Hall/), y0 = groundAt(-129, 107);
    s.paint(0xf0eee8);
    for (const h of [3.2, 6.8, 10.3]) {
      s.box(-132, y0 + h, 106.75, 92, 0.22, 1.35).box(-132, y0 + h, 154.45, 92, 0.22, 1.35);
    }
    letters('SIERRA HALL', sh, -96, 155, y0 + 2.7, 0.45, '#594a3d');
    // Sierra Center: bold crimson angled canvas awnings over ground-floor Marketplace & skybridges to Jerome Richfield (sierra_center.png).
    const sc = building(/^Sierra Center/), sy = groundAt(-155, 70);
    for (const z of [60.5, 68.5, 76.5]) {
      s.paint(0x9a1d28).quad([-156.4, sy + 2.8, z - 2.6], [-156.4, sy + 2.8, z + 2.6], [-154.8, sy + 2.1, z + 2.6], [-154.8, sy + 2.1, z - 2.6])
        .quad([-156.4, sy + 2.8, z - 2.6], [-154.8, sy + 2.1, z - 2.6], [-156.4, sy + 2.1, z - 2.6], [-156.4, sy + 2.1, z - 2.6])
        .quad([-156.4, sy + 2.8, z + 2.6], [-156.4, sy + 2.1, z + 2.6], [-154.8, sy + 2.1, z + 2.6], [-154.8, sy + 2.1, z + 2.6]);
    }
    // Two-level open pedestrian skybridges between Sierra Center (-156.5) and Jerome Richfield (-149.8).
    for (const h of [3.9, 7.8, 11.4]) {
      s.paint(0xe6e3dc).box(-153.2, sy + h, 56.5, 7.2, 0.42, 4.2);
      solids.box(-156.8, 54.4, -149.6, 58.6, sy + h, sy + h + 0.42);
      if (h < 10) {
        metal.paint(0xdcdfe0);
        for (const dz of [-1.95, 1.95]) for (const rh of [0.55, 0.9, 1.15]) metal.box(-153.2, sy + h + rh, 56.5 + dz, 6.8, 0.05, 0.05);
      }
    }
    letters('SIERRA CENTER', sc, -156, 72, sy + 4.4, 0.55, '#463f38');
    letters('JEROME RICHFIELD HALL', building(/Jerome Richfield/), -125, 88, sy + 3.4, 0.46, '#463f38');
    // Sierra Quad rectangular red-brick tree planters (sierra_quad.png).
    for (const [px, pz, w, d] of [[-126, 97, 6.5, 3.2], [-110, 97, 6.5, 3.2], [-138, 97, 5.2, 3.2]] as const) {
      const py = groundAt(px, pz);
      s.paint(0xaa6b51).box(px, py - 0.1, pz - d / 2, w, 0.72, 0.32).box(px, py - 0.1, pz + d / 2, w, 0.72, 0.32)
        .box(px - w / 2, py - 0.1, pz, 0.32, 0.72, d).box(px + w / 2, py - 0.1, pz, 0.32, 0.72, d)
        .paint(0x705842).slab([[px - w / 2 + 0.2, pz - d / 2 + 0.2, px + w / 2 - 0.2, pz - d / 2 + 0.2, px + w / 2 - 0.2, pz + d / 2 - 0.2, px - w / 2 + 0.2, pz + d / 2 - 0.2]], py + 0.45);
      solids.box(px - w / 2, pz - d / 2, px + w / 2, pz + d / 2, py - 0.5, py + 0.7);
    }
  }

  // Bayramian Hall: iconic projecting scalloped arched white concrete sun-hoods & vertical fins on all upper floors, terracotta brick screen walls at base (bayramian.png).
  {
    const bay = building(/Bayramian/), yBase = 6.9, x0 = -180.5, x1 = -111.0;
    const bays = 15, bw = (x1 - x0) / bays;
    // Projecting arched concrete eyebrows on south (z = -78.4) and north (z = -104.8) faces.
    for (const [zWall, dir] of [[-78.45, 1], [-104.75, -1]] as const) {
      for (let fl = 0; fl < 4; fl++) {
        const y = yBase + 3.45 + fl * 4.15;
        for (let k = 0; k < bays; k++) {
          const cx = x0 + (k + 0.5) * bw;
          // Curved barrel-vault eyebrow hood made of 5 angled segments.
          for (let seg = 0; seg < 5; seg++) {
            const t0 = seg / 5 - 0.5, t1 = (seg + 1) / 5 - 0.5;
            const ax = cx + t0 * (bw - 0.38), bx = cx + t1 * (bw - 0.38);
            const ya = y + Math.cos(t0 * Math.PI) * 0.62, yb = y + Math.cos(t1 * Math.PI) * 0.62;
            const zOut = zWall + dir * 1.15;
            if (dir > 0) {
              s.paint(0xf2efe8).quad([ax, ya, zOut], [bx, yb, zOut], [bx, yb, zWall], [ax, ya, zWall])
                .paint(0xd8d2c6).quad([ax, ya - 0.14, zWall], [bx, yb - 0.14, zWall], [bx, yb - 0.14, zOut], [ax, ya - 0.14, zOut])
                .paint(0xebe7de).quad([ax, ya - 0.14, zOut], [bx, yb - 0.14, zOut], [bx, yb, zOut], [ax, ya, zOut]);
            } else {
              s.paint(0xf2efe8).quad([ax, ya, zWall], [bx, yb, zWall], [bx, yb, zOut], [ax, ya, zOut])
                .paint(0xd8d2c6).quad([bx, yb - 0.14, zWall], [ax, ya - 0.14, zWall], [ax, ya - 0.14, zOut], [bx, yb - 0.14, zOut])
                .paint(0xebe7de).quad([bx, yb - 0.14, zOut], [ax, ya - 0.14, zOut], [ax, ya, zOut], [bx, yb, zOut]);
            }
          }
        }
      }
      // Crisp full-height vertical concrete pilasters between bays.
      s.paint(0xede9e0);
      for (let k = 0; k <= bays; k++) {
        const px = x0 + k * bw;
        s.box(px, yBase, zWall + dir * 0.25, 0.34, 17.2, 0.55);
      }
    }
    // Terracotta pierced-brick ground-floor screen walls & white fascia flush on Bayramian's actual south wing (bayramian.png).
    const gy = groundAt(-148, -56);
    s.paint(0x9a5c44).box(-153.5, gy - 0.3, -56.4, 7.5, 4.1, 0.45).box(-142.0, gy - 0.3, -56.4, 7.5, 4.1, 0.45);
    s.paint(0xeeeae0).box(-147.6, gy + 3.9, -56.2, 20.5, 0.55, 1.4);
    letters('BAYRAMIAN HALL', bay, -147.6, -55.4, gy + 4.2, 0.56, '#3d3730');
  }

  // Bookstein Hall: warm brick entrance surround & Nazarian College signage aligned to its real 45° south-west facade (bookstein.png).
  {
    const bk = building(/Bookstein/), gy = groundAt(-112, -237);
    letters('BOOKSTEIN HALL', bk, -112, -237, gy + 6.4, 0.62, '#3c342e');
    letters('DAVID NAZARIAN COLLEGE OF BUSINESS AND ECONOMICS', bk, -112, -237, gy + 5.2, 0.36, '#3c342e');
  }

  // Chaparral Hall: Yazdani Studio sculptural 4-story zigzag exterior staircase on the angled west portal, cantilevered 2nd-floor white glass box, louvered ground-floor screen (chaparral_arch.jpg).
  {
    const ch = building(/Chaparral/), gy = groundAt(196, 152);
    const glass = new Shape();
    // 1. Cantilevered 2nd-floor white-framed glass box jutting south-east/south-west over the entry (chaparral_arch.jpg).
    const bx = 221, bz = 172.2, bw = 13.5, bd = 4.6, by0 = gy + 4.4, by1 = gy + 9.4;
    s.paint(0xebe9e1).box(bx, by0, bz, bw, 0.55, bd).box(bx, by1 - 0.55, bz, bw, 0.55, bd)
      .box(bx - bw / 2 + 0.35, by0, bz, 0.7, by1 - by0, bd).box(bx + bw / 2 - 0.35, by0, bz, 0.7, by1 - by0, bd);
    glass.paint(0x3a626e).quad([bx - bw / 2 + 0.7, by0 + 0.55, bz + bd / 2 - 0.18], [bx + bw / 2 - 0.7, by0 + 0.55, bz + bd / 2 - 0.18], [bx + bw / 2 - 0.7, by1 - 0.55, bz + bd / 2 - 0.18], [bx - bw / 2 + 0.7, by1 - 0.55, bz + bd / 2 - 0.18]);
    metal.paint(0x3a4046);
    for (let k = 1; k < 7; k++) metal.box(bx - bw / 2 + 0.7 + k * (bw - 1.4) / 7, by0 + 0.55, bz + bd / 2 - 0.14, 0.08, by1 - by0 - 1.1, 0.12);
    // Horizontal aluminum louvered screen along the ground-floor south-east corner (chaparral_arch.jpg).
    metal.paint(0xc4c8cc);
    for (let k = 0; k < 7; k++) metal.box(231.5, gy + 0.45 + k * 0.48, 170.85, 11.5 - k * 1.1, 0.09, 0.32);
    // 2. Sculptural 4-story zigzag exterior staircase ascending the angled west glass lobby facade (193.7, 138.9 -> 207.7, 170.4).
    const ax = 193.7, az = 138.9, ex = 207.7, ez = 170.4, L = Math.hypot(ex - ax, ez - az);
    const ux = (ex - ax) / L, uz = (ez - az) / L, nx = -uz, nz = ux, yaw = -Math.atan2(uz, ux);
    const pt = (u: number, off: number, y: number): THREE.Vector3Tuple => [ax + ux * u + nx * off, y, az + uz * u + nz * off];
    for (let fl = 0; fl < 3; fl++) {
      const yA = gy + 0.2 + fl * 4.3, yB = yA + 4.3, u0 = 6 + (fl % 2 ? 15 : 0), u1 = 6 + (fl % 2 ? 0 : 15), off = 1.6 + (fl % 2) * 1.4;
      // Landing deck at top of flight.
      const [lx, , lz] = pt(u1, off, yB);
      s.paint(0xe6e4dc).box(lx, yB - 0.3, lz, 4.4, 0.34, 2.2, yaw);
      metal.paint(0xd2d6da).box(lx, yB + 0.95, lz, 4.4, 0.06, 2.2, yaw);
      // Diagonal stair stringer & underside soffit (keep outward winding when u1 < u0 on odd flights).
      const p0 = pt(u0, off - 0.85, yA), p1 = pt(u0, off + 0.85, yA), p2 = pt(u1, off + 0.85, yB), p3 = pt(u1, off - 0.85, yB);
      const q0 = pt(u0, off - 0.85, yA - 0.36), q1 = pt(u0, off + 0.85, yA - 0.36), q2 = pt(u1, off + 0.85, yB - 0.36), q3 = pt(u1, off - 0.85, yB - 0.36);
      if (u1 > u0) {
        s.paint(0xdcd9d0).quad(p0, p1, p2, p3).paint(0xc4c1b8).quad(q1, q0, q3, q2).paint(0xe9e7df).quad(q1, p1, p2, q2).quad(p0, q0, q3, p3);
      } else {
        s.paint(0xdcd9d0).quad(p3, p2, p1, p0).paint(0xc4c1b8).quad(q2, q3, q0, q1).paint(0xe9e7df).quad(q2, p2, p1, q1).quad(p3, q3, q0, p0);
      }
      // Brushed metal side guardrails along the stair flight.
      metal.paint(0x464c52);
      for (const sOff of [-0.82, 0.82]) {
        const aV = new THREE.Vector3(...pt(u0, off + sOff, yA + 1.05)), bV = new THREE.Vector3(...pt(u1, off + sOff, yB + 1.05)), dv = bV.clone().sub(aV);
        metal.put(new THREE.CylinderGeometry(0.035, 0.035, dv.length(), 6), new THREE.Matrix4().compose(aV.clone().add(bV).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()), new THREE.Vector3(1, 1, 1)));
      }
      // Slender white structural steel columns supporting the exterior stair landings.
      const [cx, , cz] = pt(u1, off + 0.8, gy);
      metal.paint(0xe4e6e5).post(cx, gy - 0.3, cz, 0.16, yB - gy, 10);
      solids.post(cx, cz, 0.2, yB);
    }
    // Vertical sun-shading steel louvers along the upper west glass portal.
    metal.paint(0xdadcd8);
    for (let u = 4; u <= L - 4; u += 2.6) {
      const [fx, , fz] = pt(u, 0.42, gy + 4.3);
      metal.box(fx, gy + 4.3, fz, 0.12, 13.5, 0.65, yaw);
    }
    group.add(glass.mesh(archGlass));
    letters('CHAPARRAL HALL', ch, 198, 156, gy + 4.0, 0.56, '#363b40');
    group.add(signBoard('CHAPARRAL HALL', { x: bx, y: by0 + 0.28, z: bz + bd / 2 + 0.08, yaw: 0, height: 0.38, ink: '#363b40' }));
  }

  // Science Complex skybridges (Magnolia <-> Citrus <-> Eucalyptus <-> Live Oak), Live Oak entry stair, & Donald E. Bianchi Planetarium canopy (citrus.png, magnolia.png, live_oak.png).
  {
    const sy = groundAt(95, 40);
    const bridge = (x: number, z0: number, z1: number, levels: number[]): void => {
      const mz = (z0 + z1) / 2, len = z1 - z0;
      for (const h of levels) {
        s.paint(0xedeae2).box(x, sy + h, mz, 3.8, 0.45, len);
        solids.box(x - 1.9, z0, x + 1.9, z1, sy + h, sy + h + 0.45);
        metal.paint(0xe4e6e5);
        for (const dx of [-1.75, 1.75]) {
          for (const rh of [0.5, 0.85, 1.15]) metal.box(x + dx, sy + h + rh, mz, 0.05, 0.05, len);
          for (let k = 0; k <= 4; k++) metal.box(x + dx, sy + h, z0 + len * k / 4, 0.08, 1.2, 0.08);
        }
      }
      // Roof overhang & end steel posts (as seen in magnolia.png).
      s.paint(0xedeae2).box(x, sy + levels.at(-1)! + 3.4, mz, 4.1, 0.32, len);
      solids.box(x - 2.05, z0, x + 2.05, z1, sy + levels.at(-1)! + 3.4, sy + levels.at(-1)! + 3.72);
      for (const dx of [-1.85, 1.85]) for (const pz of [z0 + 1.2, z1 - 1.2]) {
        metal.paint(0xdcdfe0).box(x + dx, sy - 0.3, pz, 0.28, levels.at(-1)! + 3.9, 0.28);
        solids.box(x + dx - 0.18, pz - 0.18, x + dx + 0.18, pz + 0.18, sy - 0.5, sy + 4);
      }
    };
    bridge(95.5, 29.5, 43.0, [4.2, 8.4]);       // Magnolia <-> Citrus
    bridge(95.5, 53.5, 82.4, [4.2, 8.4]);       // Citrus <-> Eucalyptus
    bridge(95.5, 104.7, 124.0, [4.2, 8.4]);     // Eucalyptus <-> Live Oak
    // Live Oak Hall wide terracotta-brick entry steps & brick wing wall (live_oak.png).
    const ly = groundAt(96, 149);
    s.paint(0xb3745b).box(92.5, ly - 0.2, 146.4, 0.55, 3.1, 3.2);
    for (let k = 0; k < 6; k++) s.paint(k % 2 ? 0xc28a6e : 0xb87e62).box(98.5, ly - 0.15 + k * 0.16, 149.2 - k * 0.42, 11.5, 0.18, 0.45);
    solids.add([[92.75, 146.875, 104.25, 146.875, 104.25, 149.425, 92.75, 149.425]], ly - 1, ly + 0.83, (_x, z) => ly + 0.03 + (149.425 - z) / 2.55 * 0.8);
    metal.paint(0x2d3034);
    for (const rx of [93.2, 96.5, 100.5, 104.0]) {
      const a = new THREE.Vector3(rx, ly + 0.9, 149.4), b = new THREE.Vector3(rx, ly + 1.85, 146.9), d = b.clone().sub(a);
      metal.put(new THREE.CylinderGeometry(0.03, 0.03, d.length(), 6), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1)));
    }
    letters('MAGNOLIA HALL', building(/Magnolia/), 82, 24, sy + 3.6, 0.42, '#5a534a');
    letters('CITRUS HALL', building(/Citrus/), 120, 64, sy + 3.8, 0.46, '#5a534a');
    letters('EUCALYPTUS HALL', building(/Eucalyptus/), 100, 106, sy + 3.8, 0.46, '#5a534a');
    letters('LIVE OAK HALL', building(/Live Oak/), 98, 146, sy + 3.8, 0.46, '#5a534a');
    // Donald E. Bianchi Planetarium: cantilevered crimson/charcoal entry canopy, glass lobby doors & crisp signage.
    const py = groundAt(71, 49);
    s.paint(0x2a2f35).box(69.6, py + 3.3, 49.0, 3.2, 0.42, 8.2).paint(0x9e1b26).box(68.1, py + 3.3, 49.0, 0.18, 0.46, 8.3);
    s.paint(0x3a525e).box(71.02, py + 0.05, 49.0, 0.14, 3.2, 5.2);
    metal.paint(0xc4c8cc).post(68.4, py - 0.2, 45.4, 0.12, 3.5, 10).post(68.4, py - 0.2, 52.6, 0.12, 3.5, 10);
    solids.post(68.4, 45.4, 0.15, py + 3.5); solids.post(68.4, 52.6, 0.15, py + 3.5);
    group.add(signBoard('DONALD E. BIANCHI PLANETARIUM', { x: 67.95, y: py + 3.52, z: 49.0, yaw: -Math.PI / 2, height: 0.25, ink: '#ffffff' }));
    // Subtle dark-slate fascia band around Planetarium roof below the white star dome.
    s.paint(0x3d434a).box(79.5, 10.6, 48.8, 17.2, 0.65, 15.6);
  }

  // USU Plaza del Sol: giant 3D red "USU" sculptural letters, crimson event canopies, grand Plaza del Sol stairs, Oasis Wellness Center red elevator tower & glowing labyrinth, and SRC/Matador Pools (plaza_del_sol.jpg, plaza_stairs.png, oasis.png, plaza_pool.png).
  {
    const uy = groundAt(262, -30);
    // Giant 3D crimson "U S U" letters on a low white raised planter ledge in Plaza del Sol (plaza_del_sol.jpg).
    const lx = 269, lz = -27.5, ly = groundAt(lx, lz);
    s.paint(0xe6e2d9).box(lx, ly - 0.2, lz, 7.2, 0.72, 1.35, -0.35);
    solids.turned(lx, lz, -0.35, 3.6, 0.7, ly - 0.5, ly + 2.6);
    const c = Math.cos(-0.35), q = Math.sin(-0.35), pt = (u: number, h: number, v = 0): [number, number, number] => [lx + u * c + v * q, ly + 0.72 + h, lz - u * q + v * c];
    const bar = (u: number, h: number, w: number, H: number, d = 0.42): void => { const [X, Y, Z] = pt(u, h); s.paint(0xc41624).box(X, Y, Z, w, H, d, -0.35); };
    // Letter U (left)
    bar(-2.55, 0.35, 0.36, 1.65); bar(-1.55, 0.35, 0.36, 1.65); bar(-2.05, 0, 1.36, 0.38);
    // Letter S (middle)
    bar(0, 1.64, 1.28, 0.36); bar(-0.46, 0.85, 0.36, 0.85); bar(0, 0.82, 1.28, 0.36); bar(0.46, 0.05, 0.36, 0.85); bar(0, 0, 1.28, 0.36);
    // Letter U (right)
    bar(1.55, 0.35, 0.36, 1.65); bar(2.55, 0.35, 0.36, 1.65); bar(2.05, 0, 1.36, 0.38);

    // Crimson & charcoal pop-up event canopies in Plaza del Sol courtyard (plaza_del_sol.jpg).
    for (const [cx, cz, hex] of [[255, -36, 0xb81a28], [262, -39, 0x24282c], [276, -34, 0xb81a28]] as const) {
      const y = groundAt(cx, cz);
      for (const dx of [-1.45, 1.45]) for (const dz of [-1.45, 1.45]) metal.paint(0xd0d4d8).post(cx + dx, y, cz + dz, 0.035, 2.35, 6);
      s.paint(hex).quad([cx - 1.55, y + 2.25, cz + 1.55], [cx + 1.55, y + 2.25, cz + 1.55], [cx, y + 3.1, cz], [cx, y + 3.1, cz])
        .quad([cx + 1.55, y + 2.25, cz + 1.55], [cx + 1.55, y + 2.25, cz - 1.55], [cx, y + 3.1, cz], [cx, y + 3.1, cz])
        .quad([cx + 1.55, y + 2.25, cz - 1.55], [cx - 1.55, y + 2.25, cz - 1.55], [cx, y + 3.1, cz], [cx, y + 3.1, cz])
        .quad([cx - 1.55, y + 2.25, cz - 1.55], [cx - 1.55, y + 2.25, cz + 1.55], [cx, y + 3.1, cz], [cx, y + 3.1, cz]);
      // Valance skirt.
      s.box(cx, y + 2.05, cz + 1.54, 3.1, 0.24, 0.04).box(cx, y + 2.05, cz - 1.54, 3.1, 0.24, 0.04).box(cx - 1.54, y + 2.05, cz, 0.04, 0.24, 3.1).box(cx + 1.54, y + 2.05, cz, 0.04, 0.24, 3.1);
    }

    // Plaza del Sol Performance Hall grand concrete stairs & frosted-glass upper balcony (plaza_stairs.png).
    {
      const sx = 247, sz = -88, y = groundAt(sx, sz);
      for (let k = 0; k < 16; k++) s.paint(k % 2 ? 0xdad7cf : 0xcfcac0).box(sx, y + k * 0.21, sz + 3.2 - k * 0.34, 4.4, 0.22, 0.36);
      solids.add([[sx - 2.2, sz - 2.08, sx + 2.2, sz - 2.08, sx + 2.2, sz + 3.38, sx - 2.2, sz + 3.38]], y - 1, y + 3.37, (_x, z) => y + 0.22 + (sz + 3.38 - z) / 5.46 * 3.15);
      solids.box(sx - 6.25, sz - 4.4, sx + 6.25, sz - 2.08, y + 3.3, y + 3.68);
      s.paint(0xe4e1d8).box(sx, y + 3.3, sz - 3.0, 12.5, 0.38, 2.8);
      metal.paint(0xd2d7db);
      for (const dx of [-2.15, 0, 2.15]) {
        const a = new THREE.Vector3(sx + dx, y + 0.95, sz + 3.3), b = new THREE.Vector3(sx + dx, y + 4.35, sz - 2.0), dv = b.clone().sub(a);
        metal.put(new THREE.CylinderGeometry(0.032, 0.032, dv.length(), 6), new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.normalize()), new THREE.Vector3(1, 1, 1)));
      }
      // Frosted glass upper balcony panels.
      s.paint(0xb7cdd1).box(sx - 4.1, y + 3.7, sz - 1.7, 3.9, 1.05, 0.06).box(sx + 4.1, y + 3.7, sz - 1.7, 3.9, 1.05, 0.06);
      // Crimson banner above Plaza del Sol entrance.
      s.paint(0xb81d2c).box(266, y + 11.5, -91.45, 16, 4.4, 0.14);
      group.add(signBoard('PLAZA DEL SOL PERFORMANCE HALL', { x: 266, y: y + 13.7, z: -91.32, yaw: 0, height: 0.56, ink: '#ffffff' }));
    }

    // Iconic bright red 3-story Oasis Wellness Center elevator tower & white exterior steel stairs (flush to Oasis north face, clear of the z=-109.6 driveway).
    {
      const tx = 354, tz = -103.5, y = groundAt(tx, tz);
      s.paint(0xd41c2c).box(tx, y - 0.3, tz, 4.4, 12.8, 4.4).paint(0xb81422).box(tx + 2.3, y + 8.4, tz, 1.1, 0.5, 3.2);
      solids.box(tx - 2.2, tz - 2.2, tx + 2.2, tz + 2.2, y - 0.5, y + 12.5);
      // White steel exterior stairways descending west along the Oasis plaza edge (plaza_pool.png).
      metal.paint(0xedeff0);
      for (let k = 0; k < 14; k++) metal.box(tx - 3.6 - k * 0.34, y + 4.2 - k * 0.28, tz - 1.6, 0.36, 0.14, 1.8);
      metal.box(tx - 1.5, y + 4.15, tz - 1.9, 4.6, 0.18, 2.2);
      for (const rh of [0.45, 0.75, 1.05]) metal.box(tx - 1.5, y + 4.25 + rh, tz - 2.95, 4.6, 0.04, 0.04);
      // Oasis Wellness Center dark bronze-wood pergola & glowing circular walking labyrinth (oasis.png).
      const ox = 367.5, oz = -100, oy = groundAt(ox, oz);
      s.paint(0x3a2c24).box(ox, oy + 3.0, oz - 5.2, 9.6, 0.22, 0.22).box(ox, oy + 3.0, oz - 2.2, 9.6, 0.22, 0.22);
      for (let k = -4; k <= 4; k++) s.box(ox + k * 1.1, oy + 3.2, oz - 3.7, 0.14, 0.22, 3.8);
      for (const dx of [-4.4, 0, 4.4]) { s.box(ox + dx, oy - 0.1, oz - 2.2, 0.22, 3.1, 0.22); solids.post(ox + dx, oz - 2.2, 0.14, oy + 3.1); }
      group.add(signBoard('OASIS WELLNESS CENTER', { x: ox, y: oy + 3.12, z: oz - 2.05, yaw: 0, height: 0.22, ink: '#f2efe8' }));
      // Swirling white concrete walking labyrinth with glowing center orb in the east Oasis courtyard (clear of the driveway).
      const lx0 = 369.5, lz0 = -94.0, ly0 = groundAt(lx0, lz0);
      s.paint(0x7c6e5c).post(lx0, ly0, lz0, 4.5, 0.04, 32);
      for (const [r0, r1] of [[0, 1.2], [1.65, 2.35], [2.8, 3.5], [3.95, 4.4]] as const) {
        const n = 28;
        for (let k = 0; k < n; k++) {
          const a = k / n * Math.PI * 2, b = (k + 1) / n * Math.PI * 2;
          s.paint(0xeae6dd).quad([lx0 + Math.cos(b) * r0, ly0 + 0.055, lz0 + Math.sin(b) * r0], [lx0 + Math.cos(b) * r1, ly0 + 0.055, lz0 + Math.sin(b) * r1], [lx0 + Math.cos(a) * r1, ly0 + 0.055, lz0 + Math.sin(a) * r1], [lx0 + Math.cos(a) * r0, ly0 + 0.055, lz0 + Math.sin(a) * r0]);
        }
      }
      // Glowing warm frosted orb in the center of the labyrinth (oasis.png).
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12), new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffd280, emissiveIntensity: 0.75, roughness: 0.25 }));
      orb.position.set(lx0, ly0 + 0.45, lz0);
      group.add(orb);
      solids.post(lx0, lz0, 0.45, ly0 + 0.9);
    }

    // SRC Plaza Pool & Matador Pool: floating red-and-black lane lines, wooden Adirondack chairs, red loungers & striped umbrellas (plaza_pool.png).
    for (const [x0, z0, x1, z1, alongX] of [[334.6, -141.6, 359.5, -118.4, true], [302.6, -207.6, 326.0, -189.2, false]] as const) {
      const py = groundAt((x0 + x1) / 2, (z0 + z1) / 2) + 0.07;
      // Floating red/black/white lane ropes across the pool.
      const lanes = 5;
      for (let k = 1; k < lanes; k++) {
        const t = k / lanes;
        const n = 24;
        for (let j = 0; j < n; j++) {
          const u0 = j / n, u1 = (j + 1) / n, hex = j % 3 === 0 ? 0xc81828 : j % 3 === 1 ? 0x1e2226 : 0xf0f0ec;
          s.paint(hex);
          if (alongX) { const z = z0 + (z1 - z0) * t, ax = x0 + 0.6 + (x1 - x0 - 1.2) * (u0 + u1) / 2; s.box(ax, py, z, (x1 - x0 - 1.2) / n * 0.92, 0.08, 0.1); }
          else { const x = x0 + (x1 - x0) * t, az = z0 + 0.6 + (z1 - z0 - 1.2) * (u0 + u1) / 2; s.box(x, py, az, 0.1, 0.08, (z1 - z0 - 1.2) / n * 0.92); }
        }
      }
      // Deck lounge chairs, Adirondack chairs & red-and-white umbrellas along the pool edge (plaza_pool.png).
      if (alongX) {
        for (let k = 0; k < 6; k++) {
          const cx = x0 + 3.5 + k * 4.8, cz = z0 - 2.3, y = groundAt(cx, cz);
          s.paint(k % 2 ? 0x8b6242 : 0xb81d2c).box(cx, y + 0.34, cz, 0.72, 0.08, 1.45).box(cx, y + 0.56, cz - 0.58, 0.72, 0.52, 0.08, 0);
          if (k % 2 === 0) {
            metal.paint(0xb8bec2).post(cx + 1.8, y, cz - 0.3, 0.03, 2.35, 8);
            s.paint(0xc41a2a).post(cx + 1.8, y + 2.05, cz - 0.3, 0.06, 0.48, 8, 1.35);
          }
        }
      }
    }
    void uy;
  }

  // Redwood Hall / Premier America Credit Union Arena: projecting white vertical concrete pilasters, dark upper louver vents, sage-green cantilevered entry canopy, 5 double glass gym doors & terracotta benches (redwood.png).
  {
    const rw = building(/Redwood/), gy = groundAt(262, -234);
    // Projecting white concrete pilasters & dark louvered vents along the south & west tall arena walls.
    s.paint(0xf2f1eb);
    for (let x = 242; x <= 282; x += 6.6) s.box(x, 10.2, -235.15, 0.75, 11.2, 0.58);
    for (let z = -302; z <= -238; z += 7.2) s.box(239.85, 10.2, z, 0.58, 11.2, 0.75);
    metal.paint(0x646b72);
    for (const x of [252, 272]) metal.box(x, 18.8, -235.1, 5.4, 1.75, 0.25);
    // Sage-green cantilevered entrance canopy spanning over 5 double glass gym doors on the outer south front (redwood.png).
    const ex = 262, ez = -197.4, ey = groundAt(ex, ez);
    s.paint(0x6a7d71).box(ex, ey + 3.25, ez, 28, 0.92, 3.2).paint(0x28363e).box(ex, ey + 0.05, ez - 1.48, 25, 3.2, 0.16);
    metal.paint(0xdcdfe0);
    for (let k = -4; k <= 4; k++) metal.box(ex + k * 2.75, ey + 0.05, ez - 1.4, 0.1, 3.2, 0.16);
    group.add(signBoard('REDWOOD HALL', { x: ex, y: ey + 3.72, z: ez + 1.66, yaw: 0, height: 0.42, ink: '#f2f0ea' }));
    // Terracotta concrete plaza benches out front (redwood.png).
    for (const bx of [255, 261, 267]) {
      const by = groundAt(bx, -191.5);
      s.paint(0xc47860).box(bx, by + 0.44, -191.5, 3.2, 0.14, 0.62).box(bx - 1.42, by, -191.5, 0.22, 0.44, 0.62).box(bx + 1.42, by, -191.5, 0.22, 0.44, 0.62);
      solids.box(bx - 1.6, -191.85, bx + 1.6, -191.15, by - 0.5, by + 0.6);
    }
    letters('PREMIER AMERICA CREDIT UNION ARENA', rw, 232, -262, gy + 11.6, 0.58, '#b81d2c');
  }

  // University Park Student Housing: crisp white modern wooden shade pergola over the central courtyard walk, seating & signage (housing1.jpg, housing2.jpg).
  {
    const px = 369, pz = -941, py = groundAt(px, pz);
    s.paint(0xf0efe9);
    for (const dx of [-4.2, 0, 4.2]) for (const dz of [-5.5, 0, 5.5]) {
      s.box(px + dx, py - 0.2, pz + dz, 0.26, 3.5, 0.26);
      solids.post(px + dx, pz + dz, 0.16, py + 3.4);
    }
    for (const dx of [-4.2, 0, 4.2]) s.box(px + dx, py + 3.25, pz, 0.26, 0.26, 12.6);
    for (let k = -9; k <= 9; k++) s.box(px, py + 3.48, pz + k * 0.62, 9.8, 0.18, 0.1);
    // Colorful outdoor courtyard tables & chairs under the pergola (housing2.jpg; kept south of the z=-939 walkway).
    for (const [tx, tz, col] of [[px - 2, pz - 2, 0xd4583c], [px + 2, pz - 2.0, 0x3f88a0], [px - 1.5, pz + 3.5, 0xe0a82e]] as const) {
      s.paint(0xd8d5ce).post(tx, py, tz, 0.05, 0.74, 8).post(tx, py + 0.72, tz, 0.55, 0.05, 14);
      s.paint(col).box(tx - 0.78, py + 0.42, tz, 0.42, 0.05, 0.42).box(tx + 0.78, py + 0.42, tz, 0.42, 0.05, 0.42);
      solids.post(tx, tz, 0.55, py + 0.8);
    }
    // Modern courtyard entrance monument sign.
    s.paint(0x464a4e).box(px + 5.8, py - 0.1, pz + 5.2, 0.35, 1.9, 2.6).paint(0xc7543a).box(px + 5.8, py + 1.5, pz + 5.2, 0.38, 0.42, 2.64);
    group.add(signBoard('UNIVERSITY PARK', { x: px + 6.02, y: py + 1.71, z: pz + 5.2, yaw: Math.PI / 2, height: 0.18, ink: '#ffffff' }));
  }

  // Mike Curb College Skybridge (Nordhoff Hall <-> Cypress Hall) & Cypress Hall verdigris copper-green bridge (bridge_cypress_nordhoff.png, cypress.png).
  {
    const by = groundAt(-82, 316), glass = new Shape();
    // Open-underneath pedestrian skybridge spanning x = -91..-69, z = 311.5..321.5.
    const x0 = -91, x1 = -69, z0 = 311.5, z1 = 321.5, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
    s.paint(0xedeae2).box(mx, by + 3.6, mz, x1 - x0 + 1, 0.72, z1 - z0).box(mx, by + 8.0, mz, x1 - x0 + 1, 0.35, z1 - z0);
    solids.box(x0, z0, x1, z1, by + 3.6, by + 8.35);
    // Slender white concrete columns carrying the bridge cleanly over the walkway.
    for (const px of [-86, -74]) for (const pz of [z0 + 1.1, z1 - 1.1]) {
      s.paint(0xf0eee8).box(px, by - 0.3, pz, 0.45, 4.0, 0.45);
      solids.box(px - 0.25, pz - 0.25, px + 0.25, pz + 0.25, by - 0.5, by + 3.7);
    }
    // Two-tone glass curtain wall (light silver-blue lower panes, dark spandrel upper band) on north & south sides.
    for (const zf of [z0, z1]) {
      glass.paint(0x7ca2b0).quad([x0, by + 4.3, zf], [x1, by + 4.3, zf], [x1, by + 6.5, zf], [x0, by + 6.5, zf])
        .paint(0x23303a).quad([x0, by + 6.5, zf], [x1, by + 6.5, zf], [x1, by + 8.0, zf], [x0, by + 8.0, zf]);
      metal.paint(0xdce0e2);
      for (let x = x0; x <= x1; x += 1.6) metal.box(x, by + 4.3, zf, 0.07, 3.7, 0.12);
    }
    group.add(signBoard('MIKE CURB COLLEGE OF ARTS, MEDIA, AND COMMUNICATION', { x: mx, y: by + 3.96, z: z1 + 0.08, yaw: 0, height: 0.28, ink: '#554f48' }));
    group.add(signBoard('MIKE CURB COLLEGE OF ARTS, MEDIA, AND COMMUNICATION', { x: mx, y: by + 3.96, z: z0 - 0.08, yaw: Math.PI, height: 0.28, ink: '#554f48' }));
    // Cypress Hall verdigris patina copper-green slatted bridge screen spanning between the two Cypress wings (cypress.png).
    const cy = groundAt(-32, 347);
    s.paint(0x4b786c).box(-31.5, cy + 4.2, 347.5, 34, 2.8, 4.2);
    s.paint(0x3a6156);
    for (let x = -47.5; x <= -15.5; x += 1.55) s.box(x, cy + 4.1, 349.65, 0.12, 2.95, 0.14).box(x, cy + 4.1, 345.35, 0.12, 2.95, 0.14);
    letters('CYPRESS HALL', building(/Cypress/), -40, 310, cy + 3.2, 0.42, '#4a3d32');
    letters('NORDHOFF HALL', building(/Nordhoff/), -111.3, 387, cy + 4.2, 0.52, '#3d342c');
    group.add(glass.mesh(archGlass));
  }

  // Sequoia Hall: terracotta-brick recessed entry + 4 soaring 2-story white piers & cantilevered silver aluminum louver portico (sequoia.png).
  {
    const sq = building(/Sequoia/), sy = groundAt(99, -66);
    const ex = 98.8, ez = -65.2;
    s.paint(0xc47b62).box(ex, sy - 0.2, -66.5, 11.2, 11.4, 0.45);
    s.paint(0xeae9e6);
    for (const dx of [-4.6, -1.6, 1.6, 4.6]) {
      s.box(ex + dx, sy - 0.2, ez + 1.8, 0.85, 5.2, 0.85);
      metal.paint(0xd4d8dc).box(ex + dx, sy + 5.0, ez + 1.8, 0.42, 5.6, 0.42);
      solids.box(ex + dx - 0.45, ez + 1.35, ex + dx + 0.45, ez + 2.25, sy - 0.5, sy + 10.6);
    }
    // Cantilevered aluminum louver roof canopy.
    metal.paint(0xcfd4d8).box(ex, sy + 10.5, ez + 1.8, 11.4, 0.28, 4.4);
    for (let k = -4; k <= 4; k++) metal.box(ex, sy + 10.75, ez + 1.8 + k * 0.46, 11.6, 0.14, 0.08);
    // Flanking lower entry canopies (sequoia.png).
    for (const sx of [89.5, 110.5]) {
      metal.paint(0xcfd4d8).box(sx, sy + 3.8, -69.2, 8.6, 0.22, 3.2);
      for (const dx of [-3.2, 0, 3.2]) { s.paint(0xeae9e6).box(sx + dx, sy - 0.2, -68.0, 0.65, 3.9, 0.65); solids.post(sx + dx, -68.0, 0.35, sy + 4); }
    }
    group.add(signBoard('SEQUOIA HALL', { x: ex, y: sy + 4.9, z: ez + 2.26, yaw: 0, height: 0.42, ink: '#464a4e' }));
    void sq;
  }

  // Santa Susana Hall: dark-glass center curtain atrium & signage (santa_susana.png).
  {
    const ss = building(/Santa Susana/), sy = groundAt(3, 209), topY = 13.7;
    const glass = new Shape();
    for (const x of [-7.72, 13.32]) {
      glass.paint(0x283945).quad([x, sy + 0.1, 198], [x, sy + 0.1, 220], [x, topY, 220], [x, topY, 198]);
      metal.paint(0x4b535a);
      for (let z = 198; z <= 220; z += 2.2) metal.box(x, sy + 0.1, z, 0.14, topY - sy - 0.1, 0.09);
      for (let h = sy + 3.8; h < topY; h += 3.8) metal.box(x, h, 209, 0.14, 0.09, 22);
    }
    group.add(glass.mesh(archGlass));
    letters('SANTA SUSANA HALL', ss, -8, 226, sy + 3.6, 0.42, '#f0ece4');
  }

  // Valera Hall: soaring 3-story terracotta-brick-framed blue-glass center portal tower (valera.png).
  {
    const vh = building(/Valera Hall/), vy = groundAt(-242, -28);
    const x = -241.6, z = -27.5, glass = new Shape();
    s.paint(0x9a4f40).box(x + 0.5, vy - 0.3, z - 4.4, 1.8, 16.5, 1.35).box(x + 0.5, vy - 0.3, z + 4.4, 1.8, 16.5, 1.35)
      .box(x + 0.5, vy + 15.1, z, 1.8, 1.35, 10.15).paint(0xe6e2da).box(x + 0.5, vy + 4.2, z, 1.5, 0.85, 8.2);
    glass.paint(0x3a82a6).quad([x + 0.9, vy + 5.0, z - 3.7], [x + 0.9, vy + 5.0, z + 3.7], [x + 0.9, vy + 15.1, z + 3.7], [x + 0.9, vy + 15.1, z - 3.7]);
    metal.paint(0xdce2e6);
    for (const h of [8.4, 11.8]) metal.box(x + 0.95, vy + h, z, 0.12, 0.1, 7.4);
    for (const dz of [-1.85, 0, 1.85]) metal.box(x + 0.95, vy + 5.0, z + dz, 0.12, 10.1, 0.09);
    group.add(glass.mesh(archGlass));
    group.add(signBoard('VALERA HALL', { x: x + 1.32, y: vy + 4.62, z, yaw: Math.PI / 2, height: 0.38, ink: '#4d463e' }));
    void vh;
  }

  // Campus Store Complex (Matador Bookstore): pinkish-tan brick south-west wing, blue-and-white angled truss entry canopy & shaded patio trellis (campus_store.png, campus_store_patio.png).
  {
    const cs = building(/Campus Store/), cy = groundAt(98, 255);
    s.paint(0xc89b8b).box(70.4, cy - 0.3, 271.85, 16.8, 8.2, 0.22);
    group.add(signBoard('MATADOR BOOKSTORE COMPLEX', { x: 70.4, y: cy + 4.4, z: 272.02, yaw: 0, height: 0.36, ink: '#ffffff' }));
    // Dramatic angled blue-and-white cantilevered steel truss canopy over the recessed center bookstore entry (x = 98, z = 250.8).
    const cx = 98, cz = 253.4;
    metal.paint(0xf0f1f0).box(cx, cy + 5.6, cz, 14.5, 0.26, 5.0).paint(0x1f558c).box(cx, cy + 5.82, cz + 2.5, 14.8, 0.42, 0.24);
    for (const dx of [-6.0, 6.0]) { metal.paint(0xedeff0).post(cx + dx, cy - 0.2, cz + 2.1, 0.2, 5.8, 10); solids.post(cx + dx, cz + 2.1, 0.24, cy + 5.8); }
    // Shaded steel patio trellis canopy over picnic tables in the open south patio courtyard (campus_store_patio.png).
    const px = 98, pz = 265, py = groundAt(px, pz);
    metal.paint(0xe2dfd7);
    for (const dx of [-8, 0, 8]) for (const dz of [-4.5, 0, 4.5]) { metal.box(px + dx, py - 0.2, pz + dz, 0.2, 3.6, 0.2); solids.post(px + dx, pz + dz, 0.14, py + 3.5); }
    metal.box(px, py + 3.45, pz, 17, 0.18, 10);
    for (let k = -7; k <= 7; k++) metal.paint(0xcac7be).box(px + k * 1.15, py + 3.62, pz, 0.08, 0.16, 9.6);
    void cs;
  }

  // Art & Design Center burgundy canopies, Arbor Grill golden-yellow patio umbrellas, Klotz Health signage, Monterey crimson roof fascia & Parking G3 stair tower (art_design.png, arbor_grill.png, klotz.png, monterey.png, parking_g3.png).
  {
    const ay = groundAt(-60, -384);
    s.paint(0x5c242b).box(-61, ay + 3.6, -383.2, 16, 0.42, 3.4);
    for (const dx of [-6.5, -2.2, 2.2, 6.5]) { s.paint(0x542228).post(-61 + dx, ay - 0.2, -381.8, 0.18, 3.8, 10); solids.post(-61 + dx, -381.8, 0.2, ay + 3.8); }
    group.add(signBoard('ART & DESIGN CENTER', { x: -61, y: ay + 3.82, z: -381.4, yaw: 0, height: 0.28, ink: '#e8d8c0' }));
    // Arbor Grill bright golden-yellow patio umbrellas (arbor_grill.png).
    for (const [ux, uz] of [[-17, -184], [-17, -190], [-13, -187], [-25, -168], [-31, -168]] as const) {
      const y = groundAt(ux, uz);
      s.paint(0xd2cdc2).box(ux, y, uz, 1.4, 0.72, 1.4).paint(0xa67c52).post(ux, y + 0.7, uz, 0.03, 1.8, 8);
      s.paint(0xf2b528).post(ux, y + 2.15, uz, 0.06, 0.46, 8, 1.42);
      solids.post(ux, uz, 0.72, y + 0.75);
    }
    // Addie Klotz Student Health Center signage centered on the 18.4 m south wall (klotz.png).
    letters('ADDIE L. KLOTZ STUDENT HEALTH CENTER', building(/Klotz/), 293.2, 157.5, groundAt(293.2, 157.5) + 4.4, 0.44, '#4d463e');
    // Monterey Hall crimson ribbed metal roof fascia hugging its actual stepped upper roofline (monterey.png).
    const mont = building(/Monterey Hall/), upper = mont.tiers[1];
    if (upper) {
      const r = upper.rings[0];
      s.paint(0xa63c3a);
      for (let i = 0; i < r.length; i += 2) {
        const j = (i + 2) % r.length, dx = r[j] - r[i], dz = r[j + 1] - r[i + 1], l = Math.hypot(dx, dz);
        if (l > 0.6) s.box((r[i] + r[j]) / 2, upper.y - 0.15, (r[i + 1] + r[j + 1]) / 2, l + 0.5, 1.05, 0.48, -Math.atan2(dz, dx));
      }
    }
    // Parking Structure G3 sandstone-brick stair tower & cantilevered silver roof canopy (recessed east of the x=338.1 sidewalk).
    const gy = groundAt(342.4, 158);
    s.paint(0xdfb895).box(342.4, gy - 0.3, 158, 5.0, 19.6, 6.8);
    metal.paint(0xd6dbdf).box(341.2, gy + 19.2, 158, 9.2, 0.45, 9.6);
    solids.box(339.9, 154.6, 344.9, 161.4, gy - 0.5, gy + 19.5);
  }

  // Extended University Commons.
  letters('EXTENDED UNIVERSITY COMMONS', building(/Extended University/), -300, -80, 5.9, 0.75, '#f0f0ec');
  letters('Students Today-Matadors Forever.', building(/^University Student Union/), 256, -36, 5.1, 0.42, '#33373a');
  // The tall banner on the glass corner of the Sol Center.
  {
    const sol = building(/^Sol Center/);
    for (const [x, z, w] of [[203, -34, 14]] as const) {
      const a = wallAt(sol, x, z, 11), nx = Math.sin(a.yaw), nz = Math.cos(a.yaw);
      s.paint(0x8fd0d2).box(a.x, 5.6, a.z, w, 8.2, 0.1, a.yaw).paint(0xb3202c).box(a.x + nx * 0.02, 12.2, a.z + nz * 0.02, w, 2, 0.1, a.yaw).paint(0x202326).box(a.x + nx * 0.02, 4.9, a.z + nz * 0.02, w, 1.3, 0.1, a.yaw);
      const put = (text: string, y: number, h: number, ink: string): void => { group.add(signBoard(text, { x: a.x + nx * 0.12, y, z: a.z + nz * 0.12, yaw: a.yaw, height: h, ink })); };
      put('WELCOME TO YOUR', 11.3, 0.4, '#3f4a50'); put('UNIVERSITY', 10.2, 0.85, '#b3202c'); put('STUDENT UNION', 9, 0.75, '#b3202c'); put('WHERE MATADORS BELONG', 7.9, 0.35, '#3f4a50'); put('CSUN', 5.5, 0.7, '#ffffff');
    }
  }

  // The round stair of the B3 parking structure: white hoops on eight columns that flare to a flat cap.
  {
    const x = -235.4, z = 79.6, y = groundAt(-229, 79) - 0.3, top = 18.6, R = 5.7;
    metal.paint(0xdcdfe0);
    const hoop = (h: number, r: number, tube: number): void => { metal.put(new THREE.TorusGeometry(r, tube, 6, 48), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, h, z)); };
    for (let h = y + 3.2; h < top - 2.6; h += 0.62) if (Math.floor((h - y) / 0.62) % 5 !== 4) hoop(h, R, 0.06);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * 6.283 + 0.3, on = (r: number, h: number): THREE.Vector3 => new THREE.Vector3(x + Math.cos(a) * r, h, z + Math.sin(a) * r);
      metal.put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([on(R + 0.1, y), on(R + 0.1, top - 6), on(R + 0.2, top - 2.6), on(R + 1.3, top)]), 20, 0.2, 8));
      solids.post(x + Math.cos(a) * R, z + Math.sin(a) * R, 0.25, top);
    }
    metal.post(x, top, z, R + 1.6, 0.45, 40, R + 1.35).post(x, top - 0.02, z, R + 1.35, 0.03, 40);
    metal.put(new THREE.CircleGeometry(R + 1.35, 40), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, top - 0.03, z));
    // The stair winding up inside.
    s.paint(0xb9b5ac).post(x, y, z, 0.35, top - y, 10); for (let k = 0; k < 88; k++) { const a = k * 0.26; s.box(x + Math.cos(a) * 2.4, y + k * 0.2, z + Math.sin(a) * 2.4, 4, 0.12, 0.95, -a); }
  }
  group.add(s.mesh(matte), metal.mesh(satin));
  return group;
}
