/** The Autodesk Technology Engagement Center after photographs of its opening: a grey upper floor on round columns over a shaded plaza, trimmed in red. */
import * as THREE from 'three';
import { ATEC, groundAt, hash } from './campus';
import { createFacadeMaterial, facadeUniforms, Walls } from './facade';
import { matte, Shape } from './mesh';
import { signBoard } from './signs';
import { solids } from './solids';

const PANELS = [0xc6cacf, 0xc1c5cb, 0xc9cdd1, 0xc4c8ce], RED = 0xa81f2b, FIN = 0xa9a79f;

/** Pale paving throws light up under the overhang, which keeps the soffit and the walls in its shade white. */
function shade(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, facadeUniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOut = normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOut; uniform float uGlow;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.93, 0.82) * mix(vOut.y < -0.5 ? 0.24 : vOut.y > 0.5 ? 0.0 : 0.13, vOut.y > 0.5 ? 0.0 : 0.16, uGlow);`);
  };
  return material;
}

export function buildAtec(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), metal = new Shape(), walls = new Walls(), G: number = ATEC.ground, SOFFIT = G + 4.4, TOP = G + 10.4;
  group.name = 'atec';
  const ring = [...ATEC.ring], [WX, NZ, , SW, EX, SE] = ring;

  /** One wall of the upper floor from a to b, seen from outside with a on the left. */
  const face = (ax: number, az: number, bx: number, bz: number, seed: number, glazed: number): void => {
    const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, nx = -uz, nz = ux, yaw = -Math.atan2(uz, ux), at = (u: number, o: number): [number, number] => [ax + ux * u + nx * o, az + uz * u + nz * o];
    const Y = [SOFFIT + 0.42, SOFFIT + 1.95, SOFFIT + 4.25, TOP];
    // Metal panels of uneven widths, one row below the windows and two above.
    for (const [y0, y1] of [[Y[0], Y[1]], [Y[2], Y[2] + 0.85], [Y[2] + 0.85, Y[3]]]) for (let u = 0, k = 0; u < l - 0.01; k++) {
      const w = Math.min(l - u, l - u < 2.6 ? 9 : 1.15 + hash(k, y0, seed) * 1.35), [x, z] = at(u + w / 2, -0.1);
      metal.paint(PANELS[Math.floor(hash(k, seed, y0) * 4)]).box(x, y0 + 0.012, z, w - 0.025, y1 - y0 - 0.024, 0.2, yaw); u += w;
    }
    const p = at(0, -0.17), q = at(l, -0.17); s.paint(0x5c6066).quad([p[0], Y[0], p[1]], [q[0], Y[0], q[1]], [q[0], Y[1], q[1]], [p[0], Y[1], p[1]]).quad([p[0], Y[2], p[1]], [q[0], Y[2], q[1]], [q[0], Y[3], q[1]], [p[0], Y[3], p[1]]);
    walls.add(p[0], p[1], q[0], q[1], Y[1], Y[2], Y[1], 'band', 0x8f9498, seed, Y[2] - Y[1]);
    // Fins of full and half height, set to no beat. Where the wall is less glazed, grey plates fill some panes.
    for (let u = 0.35, k = 0; u < l - 0.2; u += 0.62 + hash(k, seed, 9) * 0.5, k++) {
      const [x, z] = at(u, 0.12), kind = hash(k, seed, 4), h = Y[2] - Y[1], y = kind < 0.35 ? [0, h] : kind < 0.7 ? [h * 0.45, h * 0.55] : [0, h * 0.55];
      metal.paint(FIN).box(x, Y[1] + y[0], z, 0.09, y[1], 0.42, yaw);
      if (hash(k, seed, 6) > glazed) { const [X, Z] = at(u + 0.4, -0.12); metal.paint(PANELS[k % 4]).box(X, Y[1] + (k % 3 ? 0 : h * 0.4), Z, 0.72, h * (k % 3 ? 1 : 0.6), 0.08, yaw); }
    }
    // The red hem, sharper at its lower edge.
    const m = at(l / 2, 0.12); s.paint(RED).box(m[0], SOFFIT, m[1], l + 0.9, 0.42, 0.95, yaw);
  };
  face(WX, SW, EX, SE, 1, 1);
  const f0 = SE - 23, f1 = f0 - 7.2, last = NZ + 6;
  face(EX, SE, EX, f0, 2, 1); face(EX, f1, EX, last, 3, 0.45);
  face(EX, NZ, WX, NZ, 4, 0.5); face(WX, NZ, WX, SW, 5, 0.4);
  s.paint(0xe9e7e1).slab([ring], SOFFIT + 0.02, false).paint(0xcfd0ce).slab([ring], TOP - 0.25);
  solids.add([ring], SOFFIT, TOP);

  // Red frames round tall glass on the street side.
  for (const [a, b] of [[f0, f1], [last, NZ]]) {
    const m = (a + b) / 2, w = a - b, out = 0.95, y0 = SOFFIT, y1 = TOP + 0.35;
    walls.add(EX + 0.35, a, EX + 0.35, b, y0, y1, y0, 'grille', 0x3a3d40, 7 + a, y1 - y0);
    for (const z of [a, b]) s.paint(RED).box(EX + out / 2 - 0.2, y0, z, out + 0.4, y1 - y0, 0.55);
    s.box(EX + out / 2 - 0.2, y1 - 0.5, m, out + 0.4, 0.55, w + 0.55).box(EX + out / 2 - 0.2, y0 - 0.1, m, out + 0.4, 0.5, w + 0.55);
    solids.box(EX - 0.2, b - 0.3, EX + 0.9, a + 0.3, y0, y1);
  }

  // The ground floor stands back under the overhang.
  const x0 = WX + 1.4, x1 = EX - 1.3, zS = SW - 11, zN = NZ + 1, inner = [x0, zN, x0, zS, x1, zS, x1, zN];
  s.paint(0xf0eee8).quad([x0, G - 0.6, zS], [x1, G - 0.6, zS], [x1, SOFFIT, zS], [x0, SOFFIT, zS]); s.paint(0xb9b7b1); for (let x = x0 + 2.4; x < x1; x += 2.4) s.box(x, G, zS, 0.03, SOFFIT - G, 0.03);
  walls.add(x1, zS, x1, zS - 34, G - 0.6, SOFFIT, G, 'lobby', 0x9ea2a5, 2, 4.4); walls.add(x1, zS - 34, x1, zN, G - 0.6, SOFFIT, G, 'punched', 0xc9ccd0, 3, 4.4);
  walls.add(x1, zN, x0, zN, G - 0.6, SOFFIT, G, 'blank', 0xc9ccd0, 4); walls.add(x0, zN, x0, zS, G - 0.6, SOFFIT, G, 'punched', 0xc9ccd0, 5, 4.4);
  solids.add([inner], G - 2, SOFFIT);
  // A roll-up glass door in a yellow frame, and a plain door.
  s.paint(0xf2b01e).box(151.6, G, zS + 0.3, 5.4, 4.3, 0.6).paint(0x343a3d).box(151.6, G, zS + 0.5, 3.9, 3.9, 0.3);
  s.paint(0x9fb6b8); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) s.box(150.13 + i * 0.98, G + 0.08 + j * 0.64, zS + 0.66, 0.88, 0.55, 0.04);
  s.paint(0xf6f5f1).box(158, G, zS + 0.05, 1.15, 2.3, 0.1).paint(0x34383a).box(158.15, G + 1.05, zS + 0.12, 0.22, 0.85, 0.03).paint(0x8d9296); for (const x of [161.3, 162.3]) s.post(x, G + 0.9, zS + 0.35, 0.22, 1.4, 10);
  for (const [x, z] of [[150, SW - 1.7], [158.2, SW - 0.2], [165.4, SE - 2.2], [165.4, SE - 10]]) { s.paint(0xc2c3c1).post(x, G - 0.4, z, 0.55, SOFFIT - G + 0.4, 28); solids.post(x, z, 0.56, SOFFIT); }

  // White louvres screen the machines on the roof.
  { const a = WX + 3.5, b = EX - 3.5, c = NZ + 8, d = SE - 21; for (let k = 0; k < 9; k++) metal.paint(0xe6e8ea).box((a + b) / 2, TOP + 0.1 + k * 0.27, (c + d) / 2, b - a - k * 0.12, 0.17, d - c - k * 0.12); s.paint(0x9b9fa3).box((a + b) / 2, TOP - 0.2, (c + d) / 2, b - a - 1.4, 2.6, d - c - 1.4); solids.box(a, c, b, d, TOP - 0.3, TOP + 2.5); }

  // The plot: paving, beds of gravel, seat walls, tables under white parasols.
  const paving = new Shape(), [px0, pz0, px1, pz1] = ATEC.plot, rect = (a: number, b: number, c: number, d: number): number[] => [a, b, c, b, c, d, a, d];
  paving.paint(0xada9a1).drape([rect(px0, pz0, px1, pz1)], 0.05, 2);
  paving.paint(0xa3917b); const beds = [rect(168.4, -282, 172.4, -186), rect(156.5, -173.5, 172.2, -167), rect(140, -174, 150, -167), rect(140, -186, 144.6, -177)];
  for (const b of beds) paving.drape([b], 0.16, 2);
  paving.paint(0x85817a); for (let x = 145; x < 168; x += 3) paving.stripe(x, -199, x, -175, 0.04, 0.075); for (let z = -197; z < -175; z += 3) paving.stripe(144.8, z, 168.2, z, 0.04, 0.075);
  s.paint(0x6f7f55); for (const [k, b] of beds.entries()) for (let i = 0; i < (k ? 16 : 60); i++) { const x = b[0] + 0.4 + hash(i, k, 1) * (b[2] - b[0] - 0.8), z = b[1] + 0.4 + hash(i, k, 2) * (b[5] - b[1] - 0.8), y = groundAt(x, z); for (let j = 0; j < 7; j++) { const a = j * 0.9 + i, r = 0.28 + hash(i, j) * 0.14, c = Math.cos(a), q = Math.sin(a); s.quad([x - q * 0.03, y, z + c * 0.03], [x + q * 0.03, y, z - c * 0.03], [x + c * r, y + 0.42, z + q * r], [x + c * r, y + 0.42, z + q * r]); s.quad([x + q * 0.03, y, z - c * 0.03], [x - q * 0.03, y, z + c * 0.03], [x + c * r, y + 0.42, z + q * r], [x + c * r, y + 0.42, z + q * r]); } }
  const seat = (a: number, b: number, c: number, d: number): void => { const x = (a + c) / 2, z = (b + d) / 2, y = groundAt(x, z); s.paint(0xbdbab3).box(x, y - 0.5, z, Math.max(0.45, c - a), 1.05, Math.max(0.45, d - b)); solids.box(Math.min(a, x - 0.23), Math.min(b, z - 0.23), Math.max(c, x + 0.23), Math.max(d, z + 0.23), y - 1, y + 0.55); };
  seat(156.3, -181, 156.3, -174); seat(156.3, -174, 167.5, -174); seat(167.5, -182, 167.5, -174); seat(140, -176.7, 146.5, -176.7); seat(150.2, -174, 150.2, -167.4);
  const white = new Shape();
  for (const [x, z] of [[159.4, -177.4], [164, -178.6], [143, -181.4], [147.4, -180.4], [150.6, -183.6], [161.5, -183]] as const) {
    const y = groundAt(x, z) + 0.05;
    white.paint(0xf4f4f1).post(x, y, z, 0.045, 2.75, 8);
    // Six broad petals arch out from the pole and droop at the rim.
    for (let k = 0; k < 6; k++) {
      const m = k * Math.PI / 3, on = (r: number, a: number, h: number): THREE.Vector3Tuple => [x + Math.cos(m + a) * r, y + h, z + Math.sin(m + a) * r], rows = [[0.05, 0.5, 2.6], [0.7, 0.5, 2.88], [1.35, 0.49, 2.96], [1.85, 0.36, 2.84], [2.02, 0.18, 2.74]];
      for (let q = 0; q < 4; q++) { const [r, a, h] = rows[q], [R, A, H] = rows[q + 1]; white.quad(on(r, a, h), on(r, -a, h), on(R, -A, H), on(R, A, H)); }
    }
    s.paint(0x23262a).box(x + 0.75, y + 0.72, z, 0.75, 0.04, 0.75, 0.3).box(x + 0.75, y, z, 0.07, 0.72, 0.07); solids.post(x + 0.75, z, 0.4, y + 0.75);
    for (const [u, v] of [[1.5, 0.3], [0.1, -0.75]]) white.paint(0xf0f0ed).box(x + u, y + 0.42, z + v, 0.46, 0.05, 0.46, u).box(x + u, y + 0.45, z + v + (v > 0 ? 0.22 : -0.22), 0.46, 0.42, 0.05).box(x + u, y, z + v, 0.3, 0.42, 0.3, u);
  }

  group.add(walls.mesh(createFacadeMaterial())!, s.mesh(shade()), metal.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 })), paving.mesh(matte, false), white.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: THREE.DoubleSide })));
  const yaw = -Math.atan2(SE - SW, EX - WX), t = 0.6; group.add(signBoard('AUTODESK TECHNOLOGY ENGAGEMENT CENTER', { x: WX + (EX - WX) * t + Math.sin(yaw) * 0.08, y: SOFFIT + 0.98, z: SW + (SE - SW) * t + Math.cos(yaw) * 0.08, yaw, height: 0.46, ink: '#ffffff' }));
  return group;
}
