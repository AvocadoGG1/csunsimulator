/** The University Library after photographs: grooved columns under a wide roof, patterned stone, a recessed glass front, and the grand stair down to the lawn. */
import * as THREE from 'three';
import { campus, groundAt, type Ring } from './campus';
import { createFacadeMaterial, facadeUniforms, Walls } from './facade';
import { Shape } from './mesh';
import { signBoard } from './signs';
import { solids } from './solids';

const STONE = 0xe2c598, LIGHT = 0xe8cea4, PANEL = 0xe4c799, SHADE = 0xc7a878, PLANK = 0xb98975, IRON = 0x1d1c1b, BRICK = 0xa8654c;
/** Height of the terrace over the lawn. */
const DECK = 5.2, STAIR_TOP = -17.5, STAIR_FOOT = -5.6, BAY = 6.94;
/** The stair widens on its way down. */
const half = (z: number): number => 13 + (z - STAIR_TOP) / (STAIR_FOOT - STAIR_TOP) * 3.2;

/** Warm stone. Sunlight thrown up by the pale terrace keeps its shaded sides and the underside of the roof golden. `relief` presses the pattern of the wall panels into it. */
function stone(relief: boolean): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
  material.customProgramCacheKey = () => `library-${relief}`;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, facadeUniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vOut = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSpot, vOut; uniform float uGlow;
        float grain(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        /** Height of the panel pattern: joints between slabs, and three rows of raised frames in each. */
        float press(vec2 p) {
          vec2 slab = vec2(${(BAY / 3).toFixed(4)}, 2.25), q = mod(p, slab), e = min(q, slab - q);
          float joint = smoothstep(0.012, 0.035, min(e.x, e.y));
          vec2 cell = (slab - 0.16) / vec2(5.0, 3.0), r = q - 0.08, c = abs(mod(r, cell) - cell * 0.5) - cell * 0.5 + vec2(0.055, 0.05);
          float d = max(c.x, c.y), plate = (1.0 - smoothstep(-0.012, 0.012, d)) - 0.75 * (1.0 - smoothstep(-0.062, -0.040, d));
          return joint * (0.6 + 0.4 * plate * step(0.0, r.x) * step(0.0, r.y) * step(r.x, slab.x - 0.16) * step(r.y, slab.y - 0.16));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fine = length(fwidth(vSpot));
        diffuseColor.rgb *= mix(1.0, 0.93 + 0.14 * grain(floor(vSpot * 55.0)), 1.0 - smoothstep(0.004, 0.02, fine));
        ${relief ? `vec2 face = vec2(abs(vOut.z) > 0.5 ? vSpot.x + ${(BAY * 4.5).toFixed(3)} : vSpot.z + 40.9, vSpot.y - ${DECK.toFixed(2)});
        float sharp = 1.0 - smoothstep(0.045, 0.16, fine), here = press(face);
        diffuseColor.rgb *= mix(0.88, 0.52 + 0.48 * smoothstep(0.0, 1.0, here), sharp);` : ''}`)
      .replace('#include <normal_fragment_maps>', relief ? `
        { float du = press(face + vec2(0.012, 0.0)) - press(face - vec2(0.012, 0.0)), dv = press(face + vec2(0.0, 0.012)) - press(face - vec2(0.0, 0.012));
          vec3 along = abs(vOut.z) > 0.5 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 0.0, 1.0);
          normal = normalize(normal - (viewMatrix * vec4(along * du + vec3(0.0, dv, 0.0), 0.0)).xyz * 1.1 * sharp); }` : '')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.80, 0.56) * (1.0 - uGlow) * (vOut.y < -0.5 ? 0.17 : vOut.y > 0.5 ? 0.05 : ${relief ? '0.23' : '0.14'});
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.70, 0.40) * uGlow * (vOut.y < -0.5 ? 0.20 : 0.05) * smoothstep(${DECK.toFixed(1)} - 0.5, ${DECK.toFixed(1)} + 2.0, vSpot.y);`);
  };
  return material;
}
/** The white glass of the lanterns, lit after dark. */
function lampGlass(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, facadeUniforms);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(2.4, 1.75, 1.0) * uGlow + vec3(0.20, 0.18, 0.14) * (1.0 - uGlow);');
  };
  return material;
}

export function buildLibrary(): THREE.Group {
  const group = new THREE.Group(), s = new Shape(), panels = new Shape(), lamp = new Shape(), walls = new Walls();
  group.name = 'library';
  const body = campus.buildings.find((b) => b.name === 'University Library')!, roof = campus.buildings.find((b) => b.kind === 'canopy' && b.tiers[0].rings[0].includes(-98.8))!;
  const edge = roof.tiers[0].rings[0], top = roof.tiers[0].y, soffit = top - 1.25, front = -40.9, deep = -45.2, open = BAY * 1.5;
  // The surveyed walls, with the glass front set back between the panels.
  const outline = body.tiers[0].rings[0], ring: Ring = [];
  for (let i = 0; i < outline.length; i += 2) {
    const x = outline[i], z = outline[i + 1];
    if (Math.abs(z - front) < 0.6 && Math.abs(x) < 5) {
      const from = Math.sign(outline[i - 2] - x) || 1;
      ring.push(from * open, front, from * open, deep, -from * open, deep, -from * open, front);
    } else ring.push(x, z);
  }

  const slab = (ax: number, az: number, bx: number, bz: number, y0: number, y1: number): void => { panels.paint(PANEL).quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]); };
  for (let i = 0; i < ring.length; i += 2) {
    const j = (i + 2) % ring.length, [ax, az, bx, bz] = [ring[j], ring[j + 1], ring[i], ring[i + 1]], l = Math.hypot(bx - ax, bz - az), south = bx - ax > l * 0.9;
    const glass = south && Math.abs(az - deep) < 0.1, wing = south && Math.abs(az) > 48;
    if (az > -60 && bz > -60) walls.add(ax, az, bx, bz, body.foot - 1.2, DECK, body.foot, 'blank', BRICK, 0.3); else walls.add(ax, az, bx, bz, body.foot - 1.2, DECK, body.foot, 'ribbon', 0xcfb48a, 0.3);
    if (glass) walls.add(ax, az, bx, bz, DECK, soffit, DECK, 'grille', 0x2b2722, 0.2);
    else if (wing) {
      // A slot of glass parts each wing from the older block.
      const west = ax < 0, cut = 3.4, m = west ? bx - cut : ax + cut;
      if (west) { slab(ax, az, m, az, DECK, soffit); walls.add(m, az, bx, bz, DECK, soffit, DECK, 'grille', 0x2b2722, 0.5); } else { walls.add(ax, az, m, az, DECK, soffit, DECK, 'grille', 0x2b2722, 0.5); slab(m, az, bx, bz, DECK, soffit); }
    } else slab(ax, az, bx, bz, DECK, soffit);
  }
  group.add(walls.mesh(createFacadeMaterial())!);
  solids.add([ring], body.foot - 2, top);
  // Two free piers stand in the recess, with short beams that carry the floors behind the glass.
  for (const x of [-BAY / 2, BAY / 2]) {
    s.paint(STONE).box(x, DECK, front - 1.1, 0.85, soffit - DECK, 0.95); solids.box(x - 0.45, front - 1.6, x + 0.45, front - 0.6, DECK, soffit);
    for (const y of [DECK + 4, DECK + 8]) s.paint(LIGHT).box(x, y, front - 1.1, 3.1, 0.75, 0.8).paint(SHADE).box(x, y, front - 2.6, 0.7, 0.75, 2.6);
  }
  for (const x of [-open, open]) for (const y of [DECK + 4, DECK + 8]) s.paint(LIGHT).box(x - Math.sign(x) * 0.8, y, front - 1.1, 1.6, 0.75, 0.8);
  // Doors.
  for (const x of [-7.2, 0, 7.2]) { s.paint(IRON).box(x, DECK, deep + 0.12, 3.2, 2.9, 0.12).paint(0x5d7378); for (const e of [-0.75, 0.75]) s.box(x + e, DECK + 0.12, deep + 0.17, 1.35, 2.6, 0.08); }

  // The roof: a deep fascia in long slabs, and a soffit with a beam over the columns, joints and sunken lamps.
  s.paint(LIGHT).walls(edge, soffit, top).paint(0xc9b592).slab([edge], top).paint(0xd9b884).slab([edge], soffit, false);
  for (let i = 0; i < edge.length; i += 2) {
    const j = (i + 2) % edge.length, dx = edge[j] - edge[i], dz = edge[j + 1] - edge[i + 1], l = Math.hypot(dx, dz), n = Math.max(1, Math.round(l / BAY)), yaw = -Math.atan2(dz, dx);
    s.paint(0xa98d63); for (let k = 1; k < n; k++) s.box(edge[i] + dx * k / n, soffit - 0.01, edge[i + 1] + dz * k / n, 0.05, 1.27, 0.03, yaw);
    s.paint(0xd6bc8f).box((edge[i] + edge[j]) / 2, top - 0.02, (edge[i + 1] + edge[j + 1]) / 2, l + 0.1, 0.12, 0.5, yaw);
  }
  solids.add([edge], soffit, top);

  /** A column seen from outside: two ribs with a groove between them, a foot that swells inwards, and one arm that rises to carry the eaves. */
  const column = (x: number, z: number, ox: number, oz: number, foot: number, reach: number): void => {
    const side: [number, number] = [oz, -ox], at = (o: number, u: number, y: number): THREE.Vector3Tuple => [x + ox * o + side[0] * u, y, z + oz * o + side[1] * u];
    const bar = (i0: number, o0: number, i1: number, o1: number, u0: number, u1: number, y0: number, y1: number): void => {
      s.quad(at(o0, u0, y0), at(o0, u1, y0), at(o1, u1, y1), at(o1, u0, y1)).quad(at(i0, u1, y0), at(i0, u0, y0), at(i1, u0, y1), at(i1, u1, y1));
      s.quad(at(o0, u1, y0), at(i0, u1, y0), at(i1, u1, y1), at(o1, u1, y1)).quad(at(i0, u0, y0), at(o0, u0, y0), at(o1, u0, y1), at(i1, u0, y1));
    };
    s.paint(STONE); bar(-1.15, 0.42, -0.62, 0.42, -0.52, 0.52, foot, soffit);
    s.paint(LIGHT); bar(0.4, 0.62, 0.4, 0.62, -0.52, -0.13, foot, soffit - 1.2); bar(0.4, 0.62, 0.4, 0.62, 0.13, 0.52, foot, soffit - 1.2);
    s.paint(0x9a7c52); bar(0.41, 0.43, 0.41, 0.43, -0.13, 0.13, foot, soffit - 1.3);
    // The arm in profile, with a notch near its tip.
    const arm = new THREE.Shape([[0.3, 0], [reach, 0], [reach, -0.42], [reach - 0.22, -0.42], [reach - 0.22, -0.56], [reach - 0.5, -0.6], [0.62, -1.75], [0.3, -1.75]].map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(arm, { depth: 0.76, bevelEnabled: false }).translate(0, 0, -0.38);
    // The profile runs outwards, so its x becomes the way out.
    s.paint(LIGHT).put(g, new THREE.Matrix4().makeBasis(new THREE.Vector3(ox, 0, oz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-oz, 0, ox)).setPosition(x, soffit + 0.01, z));
    solids.box(x - 0.62, z - 0.62, x + 0.62, z + 0.62, foot, soffit);
  };
  const beam = (ax: number, az: number, bx: number, bz: number): void => { s.paint(0xcdac79).box((ax + bx) / 2, soffit - 0.32, (az + bz) / 2, Math.hypot(bx - ax, bz - az), 0.32, 0.42, -Math.atan2(bz - az, bx - ax)); };
  for (let k = 0; k < 11; k++) column(-34.7 + k * BAY, -32.6, 0, 1, DECK, 2.35);
  beam(-37.5, -32.6, 38.4, -32.6);
  for (const x of [-60.4, 61.4]) { for (let k = 0; k < 7; k++) column(x, -49 - k * 7.4, Math.sign(x), 0, k ? body.foot - 0.5 : DECK, 2.5); beam(x, -45.6, x, -98); }
  for (const x of [-56, -49, -42, 43, 50, 57]) column(x, -47.4, 0, 1, DECK, 1.9);
  beam(-62.8, -47.4, -38.5, -47.4); beam(39.5, -47.4, 63.8, -47.4);
  for (let k = 0; k < 17; k++) column(-56 + k * 7.05, -96.4, 0, -1, body.foot - 0.5, 2);
  beam(-62.8, -96.4, 64, -96.4);
  for (let k = 0; k < 10; k++) for (const z of [-31, -36.6]) { const x = -34.7 + (k + 0.5) * BAY; s.paint(0x8b6d45).box(x, soffit - 0.03, z, 0.75, 0.03, 0.75).paint(0x5a4730).box(x, soffit - 0.045, z, 0.55, 0.03, 0.55); lamp.paint(0xf4ead2).post(x, soffit - 0.06, z, 0.17, 0.03, 12); s.paint(0xb0905f).box(x + BAY / 2, soffit - 0.012, -36.6, 0.04, 0.012, 7.4); }

  // Barrel lanterns: white glass in a cage of iron.
  const lantern = (x: number, y: number, z: number, r: number, h: number): void => {
    const wide = r * 1.32; lamp.paint(0xf2efe6).post(x, y + h / 2, z, r * 0.86, h / 2, 8, wide * 0.88).post(x, y, z, wide * 0.88, h / 2, 8, r * 0.86);
    s.paint(IRON).post(x, y - 0.06, z, r, 0.07, 8).post(x, y + h - 0.01, z, r, 0.07, 8);
    for (let k = 0; k < 8; k++) {
      const a = k / 8 * Math.PI * 2, c = Math.cos(a), q = Math.sin(a), b = (k + 1) / 8 * Math.PI * 2, C = Math.cos(b), Q = Math.sin(b), t = 0.032;
      const rib = (r0: number, y0: number, r1: number, y1: number): void => { s.quad([x + c * r0 + q * t, y0, z + q * r0 - c * t], [x + c * r0 - q * t, y0, z + q * r0 + c * t], [x + c * r1 - q * t, y1, z + q * r1 + c * t], [x + c * r1 + q * t, y1, z + q * r1 - c * t]); s.quad([x + c * r0 - q * t, y0, z + q * r0 + c * t], [x + c * r0 + q * t, y0, z + q * r0 - c * t], [x + c * r1 + q * t, y1, z + q * r1 - c * t], [x + c * r1 - q * t, y1, z + q * r1 + c * t]); };
      rib(r, y, wide, y + h / 2); rib(wide, y + h / 2, r, y + h); rib(r * 0.95, y + h, r * 0.95, y + h + 0.16);
      s.quad([x + C * wide, y + h / 2 - t, z + Q * wide], [x + c * wide, y + h / 2 - t, z + q * wide], [x + c * wide, y + h / 2 + t, z + q * wide], [x + C * wide, y + h / 2 + t, z + Q * wide]);
    }
  };
  // Long lanterns hang before the glass.
  for (const x of [-BAY, 0, BAY]) { s.paint(IRON).box(x, soffit - 3.4, -36.6, 0.07, 3.4, 0.07); lantern(x, soffit - 6.6, -36.6, 0.26, 3.1); s.paint(IRON).box(x, soffit - 5.12, -36.6, 0.74, 0.06, 0.74); }

  // The terrace on posts. Two wells light the walk below.
  const wells: Ring[] = [[-31, -27.4, -10.5, -27.4, -10.5, -24.6, -31, -24.6], [12.5, -27.4, 33, -27.4, 33, -24.6, 12.5, -24.6]];
  const deck: Ring = [-61, -51, -61, STAIR_TOP, 62, STAIR_TOP, 62, -51], floor = [deck, ...wells];
  s.paint(0xd6c3a0).slab(floor, DECK).paint(SHADE).slab(floor, DECK - 0.6, false).walls(deck, DECK - 0.6, DECK);
  for (const w of wells) for (let i = 0; i < 8; i += 2) { const j = (i + 2) % 8; s.quad([w[i], DECK - 0.6, w[i + 1]], [w[j], DECK - 0.6, w[j + 1]], [w[j], DECK, w[j + 1]], [w[i], DECK, w[i + 1]]).quad([w[j], DECK - 0.6, w[j + 1]], [w[i], DECK - 0.6, w[i + 1]], [w[i], DECK, w[i + 1]], [w[j], DECK, w[j + 1]]); }
  solids.add(floor, DECK - 0.85, DECK);
  s.paint(0xcdc9c1).slab([[-36.5, -40.8, 37.2, -40.8, 37.2, STAIR_TOP, -36.5, STAIR_TOP], ...wells], DECK + 0.012);
  s.paint(0xa9a08f); for (let x = -57; x < 62; x += BAY / 2) for (const [z0, z1] of [[-40.5, -27.6], [-24.4, STAIR_TOP - 0.6]]) if (Math.abs(x) < 60) s.box(x, DECK + 0.004, (z0 + z1) / 2, 0.035, 0.016, z1 - z0);
  for (const z of [-22, -30]) s.box(0.5, DECK + 0.004, z, 121, 0.016, 0.035);

  /** Long planks between piers, each pier with a sunken panel and a lantern. `beamed` adds the sloping face below. */
  const rail = (x0: number, z0: number, x1: number, z1: number, ox: number, oz: number, beamed = true): void => {
    const l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, yaw = -Math.atan2(z1 - z0, x1 - x0), n = Math.max(1, Math.round(l / BAY)), at = (d: number, o: number): [number, number] => [x0 + ux * d + ox * o, z0 + uz * d + oz * o];
    for (let k = 0; k < n; k++) {
      const a = l * k / n + 0.42, b = l * (k + 1) / n - 0.42, [x, z] = at((a + b) / 2, 0);
      // Sawn boards pressed into the concrete, over a gap with thin bars.
      for (let q = 0; q < 6; q++) s.paint([PLANK, 0xbe8f7b, 0xb48470, 0xbb8b76, 0xb68672, 0xc09280][(q + k) % 6]).box(x, DECK + 0.3 + q * 0.125, z, b - a, 0.121, 0.16 + (q % 2) * 0.012, yaw);
      s.paint(IRON); for (let d = a + 0.3; d < b; d += 0.55) { const [X, Z] = at(d, 0); s.box(X, DECK, Z, 0.03, 0.31, 0.03, yaw); }
    }
    for (let k = 0; k <= n; k++) {
      const [x, z] = at(l * k / n, 0), front = (o: number, u: number): [number, number] => [x + ox * o + ux * u, z + oz * o + uz * u], h = 1.42;
      s.paint(STONE).box(x, DECK - 0.1, z, 0.84, h + 0.1, 0.62, yaw);
      for (const e of [-1, 1]) for (const w of [-1, 1]) { const [X, Z] = front(e * 0.36, w * 0.335); s.paint(LIGHT).box(X, DECK, Z, 0.17, h, 0.13, yaw); }
      for (const e of [-1, 1]) { const [X, Z] = front(e * 0.36, 0); s.paint(LIGHT).box(X, DECK + h - 0.24, Z, 0.84, 0.24, 0.13, yaw).paint(SHADE).box(...([front(e * 0.315, 0)[0], DECK + 0.05, front(e * 0.315, 0)[1]] as THREE.Vector3Tuple), 0.5, h - 0.3, 0.02, yaw); }
      s.paint(LIGHT).box(x, DECK + h, z, 0.88, 0.07, 0.88, yaw).paint(IRON).post(x, DECK + h + 0.07, z, 0.05, 0.16, 8);
      lantern(x, DECK + h + 0.26, z, 0.31, 0.74);
    }
    solids.turned((x0 + x1) / 2, (z0 + z1) / 2, yaw, l / 2, 0.25, DECK - 0.5, DECK + 1.1);
    if (!beamed) return;
    // The edge beam leans in towards its foot.
    const p = (d: number, o: number, y: number): THREE.Vector3Tuple => { const [x, z] = at(d, o); return [x, DECK + y, z]; }, flip = ux * oz - uz * ox < 0;
    const quad = (a: THREE.Vector3Tuple, b: THREE.Vector3Tuple, c: THREE.Vector3Tuple, d: THREE.Vector3Tuple): void => { if (flip) s.quad(b, a, d, c); else s.quad(a, b, c, d); };
    s.paint(LIGHT); quad(p(0, 0.62, -0.22), p(l, 0.62, -0.22), p(l, 0.5, 0.02), p(0, 0.5, 0.02)); s.paint(STONE); quad(p(0, 0.12, -1.35), p(l, 0.12, -1.35), p(l, 0.62, -0.22), p(0, 0.62, -0.22));
    s.paint(SHADE); quad(p(0, -0.7, -1.35), p(l, -0.7, -1.35), p(l, 0.12, -1.35), p(0, 0.12, -1.35)); s.paint(LIGHT); quad(p(0, 0.5, 0.02), p(l, 0.5, 0.02), p(l, -0.35, 0.02), p(0, -0.35, 0.02));
    s.paint(STONE); quad(p(l, -0.7, -1.35), p(0, -0.7, -1.35), p(0, -0.7, -0.6), p(l, -0.7, -0.6));
    s.paint(0x8f7550); for (let k = 0; k <= n; k++) { const d = l * k / n; quad(p(d - 0.02, 0.135, -1.35), p(d + 0.02, 0.135, -1.35), p(d + 0.02, 0.635, -0.22), p(d - 0.02, 0.635, -0.22)); }
  };
  rail(-61, STAIR_TOP - 0.45, -half(STAIR_TOP) - 1.1, STAIR_TOP - 0.45, 0, 1); rail(half(STAIR_TOP) + 1.1, STAIR_TOP - 0.45, 62, STAIR_TOP - 0.45, 0, 1);
  rail(-60.6, -44.6, -60.6, STAIR_TOP - 0.45, -1, 0); rail(61.6, -44.6, 61.6, STAIR_TOP - 0.45, 1, 0);
  for (const [a, , b] of wells) for (const z of [-27.7, -24.3]) { s.paint(LIGHT).box((a + b) / 2, DECK, z, b - a + 1, 0.95, 0.35); solids.box(a - 0.5, z - 0.18, b + 0.5, z + 0.18, DECK - 0.6, DECK + 0.95); }
  for (const [a, , b] of wells) for (const x of [a - 0.3, b + 0.3]) { s.paint(LIGHT).box(x, DECK, -26, 0.35, 0.95, 3.1); solids.box(x - 0.18, -27.5, x + 0.18, -24.5, DECK - 0.6, DECK + 0.95); }
  for (let k = 0; k <= 17; k++) for (const z of [STAIR_TOP - 0.9, -29.4]) {
    const x = -58 + k * BAY; if (Math.abs(x) < half(STAIR_TOP) + 1 && z > -20 || x > 61) continue;
    const y = groundAt(x, z) - 0.5;
    s.paint(STONE).box(x, y, z, 1, DECK - 0.6 - y, 1); solids.box(x - 0.5, z - 0.5, x + 0.5, z + 0.5, y, DECK - 0.7);
  }

  // The stair: a slope to walk on, drawn as steps.
  const low = Math.min(groundAt(-14, STAIR_FOOT), groundAt(14, STAIR_FOOT)), steps = Math.round((DECK - low) / 0.155), run = (STAIR_FOOT - STAIR_TOP) / steps;
  for (let k = 0; k < steps; k++) {
    const y = DECK - (k + 1) * (DECK - low) / steps, zz = STAIR_TOP + (k + 1) * run, w = half(zz) + 0.3;
    s.paint(k % 2 ? 0xe9d3ab : 0xe4cda3).quad([-w, y, zz], [w, y, zz], [w, y, zz - run], [-w, y, zz - run]);
    s.paint(0xc4a87a).quad([-w, y - 0.155, zz], [w, y - 0.155, zz], [w, y, zz], [-w, y, zz]);
  }
  const wide = half(STAIR_FOOT), narrow = half(STAIR_TOP);
  solids.add([[-narrow, STAIR_TOP - 0.05, narrow, STAIR_TOP - 0.05, wide, STAIR_FOOT, -wide, STAIR_FOOT]], low - 1, DECK, (_x, zz) => Math.min(DECK, Math.max(low, DECK - (zz - STAIR_TOP) / (STAIR_FOOT - STAIR_TOP) * (DECK - low))));
  const slope = (zz: number): number => DECK - (zz - STAIR_TOP) / (STAIR_FOOT - STAIR_TOP) * (DECK - low);
  for (const side of [-1, 1]) {
    // Solid cheeks that splay with the stair, scored into slabs.
    const n = 12, inner = (zz: number): number => side * (half(zz) + 0.05), outer = (zz: number): number => side * (half(zz) + 0.75), hgt = (zz: number): number => Math.min(DECK + 1.15, slope(zz) + 1.35);
    for (let k = 0; k < n; k++) {
      const a = STAIR_TOP - 0.8 + (STAIR_FOOT + 1.4 - STAIR_TOP) * k / n, b = STAIR_TOP - 0.8 + (STAIR_FOOT + 1.4 - STAIR_TOP) * (k + 1) / n, A = hgt(a), B = hgt(b);
      const faces = (x: (z: number) => number, out: boolean): void => { const q: THREE.Vector3Tuple[] = [[x(a), low - 1, a], [x(b), low - 1, b], [x(b), B, b], [x(a), A, a]]; if (out === side > 0) s.quad(q[1], q[0], q[3], q[2]); else s.quad(q[0], q[1], q[2], q[3]); };
      s.paint(STONE); faces(outer, true); faces(inner, false);
      s.paint(LIGHT); const q: THREE.Vector3Tuple[] = [[inner(a), A, a], [inner(b), B, b], [outer(b), B, b], [outer(a), A, a]]; if (side > 0) s.quad(q[0], q[1], q[2], q[3]); else s.quad(q[3], q[2], q[1], q[0]);
      if (k % 3 === 0 && k) s.paint(0xa98d63).box(outer(a) + side * 0.004, low - 1, a, 0.02, A - low + 1, 0.04);
      const mid = (a + b) / 2; solids.box(Math.min(inner(mid), outer(mid)), a, Math.max(inner(mid), outer(mid)), b, low - 1, (A + B) / 2);
    }
    const e = STAIR_FOOT + 0.6; s.paint(LIGHT).quad(...([[inner(e), low - 1, e], [outer(e), low - 1, e], [outer(e), hgt(e), e], [inner(e), hgt(e), e]].sort((p, q) => p[1] - q[1] || p[0] - q[0]).map((p, i, all) => i === 2 ? all[3] : i === 3 ? all[2] : p) as [THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector3Tuple, THREE.Vector3Tuple]));
    // Handrails with a loop at each end.
    const X = side * 5, up = (zz: number): number => slope(zz) + 0.92, pipe = new THREE.CatmullRomCurve3([[STAIR_TOP - 0.5, DECK + 0.45], [STAIR_TOP - 0.55, DECK + 0.9], [STAIR_TOP + 0.3, up(STAIR_TOP + 0.3)], [-11.5, up(-11.5)], [STAIR_FOOT, up(STAIR_FOOT)], [STAIR_FOOT + 0.35, low + 0.75], [STAIR_FOOT + 0.1, low + 0.45]].map(([z, y]) => new THREE.Vector3(X, y, z)), false, 'catmullrom', 0.15);
    s.paint(0x3a332c).put(new THREE.TubeGeometry(pipe, 60, 0.032, 7)); for (let k = 0; k <= 6; k++) { const z = STAIR_TOP + (STAIR_FOOT - STAIR_TOP) * k / 6; s.box(X, slope(z) - 0.1, z, 0.045, 1.02, 0.045); }
    // A low wall with lamps runs out along the lawn.
    const x0 = side * (wide + 1), x1 = side * 30.5, m = (x0 + x1) / 2, y = groundAt(m, -5.2);
    s.paint(LIGHT).box(m, y - 0.6, -5.2, Math.abs(x1 - x0), 1.25, 0.5); solids.box(Math.min(x0, x1), -5.45, Math.max(x0, x1), -4.95, y - 1, y + 0.65);
    s.paint(0xa98d63); for (let k = 1; k < 6; k++) s.box(x0 + (x1 - x0) * k / 6, y - 0.5, -4.945, 0.035, 1.14, 0.02);
    for (const k of [0.06, 0.2]) { lamp.paint(0xf2efe6).box(x0 + (x1 - x0) * k, y + 0.2, -4.94, 0.26, 0.2, 0.02); }
  }

  // Curved steps fan out from the foot of the stair.
  {
    const arc = (r: number): Ring => { const p: Ring = [], w = 21 + r * 1.5; for (let k = 0; k <= 26; k++) { const t = k / 26 * 2 - 1; p.push(1 + t * w, STAIR_FOOT + 1.2 + r * Math.sqrt(1 - t * t * 0.985)); } p.push(1 + w, STAIR_FOOT - 0.4, 1 - w, STAIR_FOOT - 0.4); return p; };
    const foot = groundAt(0, 4.5), rise = 0.14, y0 = groundAt(0, STAIR_FOOT + 2) + 0.03;
    for (let k = 0; k < 5; k++) {
      const step = arc(8.4 - k * 0.62), y = y0 - (4 - k) * rise;
      s.paint(k % 2 ? 0xe9d3ab : 0xe4cda3).slab([step], y).paint(0xc4a87a).walls(step, Math.min(foot, y) - 0.5, y);
      solids.add([step], foot - 1, y);
    }
  }
  // Seats of stone step up the lawns on both sides, below the date palms.
  for (const side of [-1, 1]) for (const [x0, z1, x1] of side < 0 ? [[-37, 31, -50], [-41.2, 27, -51], [-45, 23.3, -52]] : [[40.7, 31, 53], [45, 27, 54], [49.6, 23.3, 55]]) {
    const wall = (ax: number, az: number, bx: number, bz: number): void => {
      const l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 4.5), yaw = -Math.atan2(bz - az, bx - ax);
      for (let k = 0; k < n; k++) {
        const x = ax + (bx - ax) * (k + 0.5) / n, zz = az + (bz - az) * (k + 0.5) / n, y = groundAt(x, zz), ox = ax === bx ? side : 0, up = Math.max(y, groundAt(x + ox * 0.6, zz)) + 0.16;
        s.paint(0xb9b09c).box(x, y - 0.6, zz, l / n - 0.02, up - y + 0.52, 0.5, yaw).paint(k % 2 ? 0xe2c99d : 0xdac093).box(x, up - 0.08, zz, l / n - 0.03, 0.08, 0.6, yaw);
        solids.turned(x, zz, yaw, l / n / 2, 0.3, y - 0.6, up);
      }
    };
    wall(x0, -12.5, x0, z1); wall(x0, z1, x1, z1);
  }

  // The flag.
  s.paint(0xc9ccd0).post(0, top, -46, 0.09, 12, 8, 0.14);
  s.paint(0xb22234); for (let k = 0; k < 7; k++) s.box(1.55, top + 9.4 + k * 0.3, -46, 3, 0.15, 0.03);
  s.paint(0xf2f0ea); for (let k = 0; k < 6; k++) s.box(1.55, top + 9.55 + k * 0.3, -46, 3, 0.15, 0.03);
  s.paint(0x2b3a67).box(0.65, top + 10.4, -46, 1.25, 1.12, 0.05);
  group.add(s.mesh(stone(false)), panels.mesh(stone(true)), lamp.mesh(lampGlass()));
  group.add(signBoard('UNIVERSITY LIBRARY', { x: -14.9, y: DECK + 2.1, z: front + 0.06, yaw: 0, height: 0.42, ink: '#3a2f22' }));
  return group;
}
