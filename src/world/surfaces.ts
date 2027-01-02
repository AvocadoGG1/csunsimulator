/** Things that lie on the ground: road paint, courts, running track, parking stalls and water. */
import * as THREE from 'three';
import { loadVehicleTextures } from '../engine/vehicleMaterials';
import { campus, groundAt, inRings, onRoad, ringArea, ringBounds, type Ring } from './campus';
import { decal, matte, Tiled } from './mesh';
import { solids } from './solids';

const LIFT = 0.035, WHITE = 0xd9d7d0, YELLOW = 0xd9a520;

/** Longest side of a ring's tight box: middle, half sizes and turn. */
function frameOf(ring: Ring): { x: number; z: number; long: number; wide: number; yaw: number } {
  let best = 0, yaw = 0;
  for (let i = 0; i < ring.length; i += 2) { const j = (i + 2) % ring.length, dx = ring[j] - ring[i], dz = ring[j + 1] - ring[i + 1], l = Math.hypot(dx, dz); if (l > best) { best = l; yaw = Math.atan2(dz, dx); } }
  const c = Math.cos(yaw), s = Math.sin(yaw), turned: Ring = [];
  for (let i = 0; i < ring.length; i += 2) turned.push(ring[i] * c + ring[i + 1] * s, -ring[i] * s + ring[i + 1] * c);
  const [a, b, d, e] = ringBounds(turned), u = (a + d) / 2, v = (b + e) / 2;
  return { x: u * c - v * s, z: u * s + v * c, long: (d - a) / 2, wide: (e - b) / 2, yaw };
}

export function buildSurfaces(): THREE.Group {
  const group = new THREE.Group(), paint = new Tiled(), solid = new Tiled(), water: Ring[][] = [], naturalWater: Ring[][] = [], pools: Ring[][] = [];
  group.name = 'surfaces';

  for (const r of campus.roads) {
    if (r.kind !== 'main' && r.kind !== 'street') continue;
    for (let i = 2; i < r.p.length; i += 2) {
      const [ax, az, bx, bz] = [r.p[i - 2], r.p[i - 1], r.p[i], r.p[i + 1]], l = Math.hypot(bx - ax, bz - az);
      if (l < 1) continue;
      const s = paint.at((ax + bx) / 2, (az + bz) / 2), nx = -(bz - az) / l, nz = (bx - ax) / l, ux = (bx - ax) / l, uz = (bz - az) / l;
      const line = (o: number, hex: number, dash: boolean): void => {
        s.paint(hex);
        if (!dash) s.stripe(ax + nx * o, az + nz * o, bx + nx * o, bz + nz * o, 0.12, LIFT);
        else for (let d = 1; d + 2.6 < l; d += 9) s.stripe(ax + ux * d + nx * o, az + uz * d + nz * o, ax + ux * (d + 2.6) + nx * o, az + uz * (d + 2.6) + nz * o, 0.11, LIFT);
      };
      const lanes = Math.max(1, Math.round(r.lanes)), lane = r.w / (lanes + 0.6);
      if (r.one) for (let k = 1; k < lanes; k++) line((k - lanes / 2) * lane, WHITE, true);
      else if (r.kind === 'main') { line(-0.14, YELLOW, false); line(0.14, YELLOW, false); for (const side of [-1, 1]) for (let k = 1; k < lanes / 2; k++) line(side * k * lane, WHITE, true); }
      else if (r.name && !/Alley/.test(r.name) && r.lanes >= 2 && r.w > 10.5) line(0, YELLOW, true);
    }
  }
  // Zebra bars where a walk crosses a street.
  for (const w of campus.walks) if (w.kind === 'cross') for (let i = 2; i < w.p.length; i += 2) {
    const [ax, az, bx, bz] = [w.p[i - 2], w.p[i - 1], w.p[i], w.p[i + 1]], l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l;
    for (let d = 0.5; d < l - 0.3; d += 1.2) { const x = ax + ux * d, z = az + uz * d; if (onRoad(x, z, -0.2, ['main', 'street', 'service'])) paint.at(x, z).paint(WHITE).stripe(x + uz * 1.5, z - ux * 1.5, x - uz * 1.5, z + ux * 1.5, 0.55, LIFT); }
  }
  // Stall lines beside every parked place.
  for (const [x, z, yaw] of campus.cars) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    paint.at(x, z).paint(WHITE).stripe(x + fz * 1.32 - fx * 2.5, z - fx * 1.32 - fz * 2.5, x + fz * 1.32 + fx * 2.5, z - fx * 1.32 + fz * 2.5, 0.1, LIFT);
  }

  for (const a of campus.areas) {
    const ring = a.rings[0], f = frameOf(ring), s = paint.at(f.x, f.z), c = Math.cos(f.yaw), q = Math.sin(f.yaw);
    const at = (u: number, v: number): [number, number] => [f.x + u * c - v * q, f.z + u * q + v * c];
    const seg = (u: number, v: number, U: number, V: number, w = 0.1): void => { s.stripe(...at(u, v), ...at(U, V), w, LIFT + 0.02); };
    const rect = (u: number, v: number, w = 0.1): void => { seg(-u, -v, u, -v, w); seg(-u, v, u, v, w); seg(-u, -v, -u, v, w); seg(u, -v, u, v, w); };
    const arc = (u: number, v: number, r: number, from = 0, to = Math.PI * 2, w = 0.1): void => { const n = Math.ceil(r * (to - from) / 1.2); for (let k = 0; k < n; k++) { const p = from + (to - from) * k / n, P = from + (to - from) * (k + 1) / n; seg(u + Math.cos(p) * r, v + Math.sin(p) * r, u + Math.cos(P) * r, v + Math.sin(P) * r, w); } };
    if (a.kind === 'pool') { pools.push(a.rings); continue; }
    if (a.kind === 'water') { (a.name === 'Duck Pond' ? naturalWater : water).push(a.rings); continue; }
    if (a.kind === 'track' || a.sport === 'athletics' && f.long > 60) {
      s.paint(0x9c4433).drape(a.rings, LIFT);
      continue;
    }
    if (a.kind !== 'pitch') continue;
    const sport = a.sport ?? '';
    if (/tennis/.test(sport)) {
      s.paint(0x2f6b55).drape(a.rings, LIFT);
      // One outline may hold a row of courts.
      const across = f.long > 26 ? Math.max(1, Math.round(f.long * 2 / 17)) : 1, one = Math.abs(f.long - f.wide) < 1 || f.long < 26;
      for (let k = 0; k < (one ? 1 : across); k++) {
        const u0 = one ? 0 : -f.long + f.long * 2 * (k + 0.5) / across, turn = !one, X = 11.88, Y = 5.48;
        const p = (u: number, v: number): [number, number] => turn ? at(u0 + v, u) : at(u, v);
        const go = (u: number, v: number, U: number, V: number): void => { s.stripe(...p(u, v), ...p(U, V), 0.07, LIFT + 0.03); };
        s.paint(0x2c5384); s.stripe(...p(-X, 0), ...p(X, 0), Y * 2, LIFT + 0.015);
        s.paint(WHITE); go(-X, -Y, X, -Y); go(-X, Y, X, Y); go(-X, -Y, -X, Y); go(X, -Y, X, Y); go(-X, -4.11, X, -4.11); go(-X, 4.11, X, 4.11); go(-6.4, -4.11, -6.4, 4.11); go(6.4, -4.11, 6.4, 4.11); go(-6.4, 0, 6.4, 0);
        const [nx, nz] = p(0, 0), net = solid.at(nx, nz), y = groundAt(nx, nz), yaw = -Math.atan2(p(0, 1)[1] - nz, p(0, 1)[0] - nx);
        net.paint(0x1e2422).box(nx, y + 0.08, nz, 12.6, 0.82, 0.03, yaw).paint(0xe8e6e0).box(nx, y + 0.88, nz, 12.6, 0.07, 0.05, yaw);
        solids.turned(nx, nz, yaw, 6.3, 0.05, y, y + 0.95);
      }
    } else if (/basketball/.test(sport)) {
      s.paint(0x7d5a48).drape(a.rings, LIFT); s.paint(WHITE);
      const u = Math.min(14, f.long - 0.6), v = Math.min(7.5, f.wide - 0.4);
      rect(u, v); seg(0, -v, 0, v); arc(0, 0, 1.8);
      for (const e of [-1, 1]) {
        seg(e * u, -2.4, e * (u - 5.8), -2.4); seg(e * u, 2.4, e * (u - 5.8), 2.4); seg(e * (u - 5.8), -2.4, e * (u - 5.8), 2.4); arc(e * (u - 1.6), 0, 6.4, e > 0 ? Math.PI / 2 : -Math.PI / 2, e > 0 ? Math.PI * 1.5 : Math.PI / 2);
        const [x, z] = at(e * (u + 0.6), 0), [bx, bz] = at(e * (u - 1.1), 0), y = groundAt(x, z), h = solid.at(x, z);
        h.paint(0x53565a).post(x, y, z, 0.09, 3.1).box((x + bx) / 2, y + 3.05, (z + bz) / 2, 1.8, 0.1, 0.1, -f.yaw).paint(0xe9e9e6).box(bx, y + 2.9, bz, 0.05, 1.07, 1.8, -f.yaw);
        const [rx, rz] = at(e * (u - 1.45), 0); h.paint(0xd1521e); for (let k = 0; k < 12; k++) { const p = k / 12 * Math.PI * 2; h.box(rx + Math.cos(p) * 0.23, y + 3.05, rz + Math.sin(p) * 0.23, 0.125, 0.03, 0.03, -p + Math.PI / 2); }
        solids.post(x, z, 0.12, y + 3);
      }
    } else if (/soccer|multi/.test(sport)) {
      s.paint(0xe4e4dc);
      const u = f.long - 2.5, v = f.wide - 2.5;
      if (u < 20) continue;
      rect(u, v, 0.13); seg(0, -v, 0, v, 0.13); arc(0, 0, Math.min(9.15, v * 0.3), 0, Math.PI * 2, 0.13);
      for (const e of [-1, 1]) {
        const b = Math.min(20.2, v * 0.6); seg(e * u, -b, e * (u - 16.5), -b, 0.13); seg(e * u, b, e * (u - 16.5), b, 0.13); seg(e * (u - 16.5), -b, e * (u - 16.5), b, 0.13);
        const g = solid.at(...at(e * u, 0)).paint(0xf0f0ee), y = groundAt(...at(e * u, 0));
        for (const k of [-3.66, 3.66]) { g.post(at(e * u, k)[0], y, at(e * u, k)[1], 0.06, 2.44); solids.post(...at(e * u, k), 0.08, y + 2.4); }
        g.box(at(e * u, 0)[0], y + 2.4, at(e * u, 0)[1], 0.1, 0.1, 7.4, -f.yaw);
      }
    } else if (/volleyball/.test(sport)) s.paint(0xd9c39a).drape(a.rings, LIFT);
    else if (/baseball|softball/.test(sport) && ringArea(ring) !== 0) {
      // Home plate sits at the sharpest far corner; the skin of the infield fans out from it.
      const [x0, z0, x1, z1] = ringBounds(ring), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
      let hx = x0, hz = z1, most = -1;
      for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) { let near = 1e9; for (let i = 0; i < ring.length; i += 2) near = Math.min(near, Math.hypot(ring[i] - x, ring[i + 1] - z)); if (-near > most || most === -1) { most = -near; hx = x; hz = z; } }
      const l = Math.hypot(mx - hx, mz - hz), ux = (mx - hx) / l, uz = (mz - hz) / l, k = Math.min(1, l / 70), px = hx + ux * 14 * k, pz = hz + uz * 14 * k, base = 27.4 * k, out: Ring = [px - ux * 5, pz - uz * 5];
      for (let j = 0; j <= 14; j++) { const t = -0.85 + 1.7 * j / 14, r = 41 * k; out.push(px + (ux * Math.cos(t) - uz * Math.sin(t)) * r, pz + (uz * Math.cos(t) + ux * Math.sin(t)) * r); }
      s.paint(0x9b6f4e).drape([out], LIFT);
      const b = (t: number, r: number): [number, number] => [px + (ux * Math.cos(t) - uz * Math.sin(t)) * r, pz + (uz * Math.cos(t) + ux * Math.sin(t)) * r], d = base * 0.86;
      s.paint(0x55692f).drape([[...b(0, base * 0.2), ...b(-Math.PI / 4, d), ...b(0, d * 1.36), ...b(Math.PI / 4, d)]], LIFT + 0.02);
      s.paint(0xf2f0ea); for (const [x, z] of [b(-Math.PI / 4, base), b(0, base * 1.414), b(Math.PI / 4, base), [px, pz] as [number, number]]) s.box(x, groundAt(x, z), z, 0.4, 0.09, 0.4, Math.atan2(ux, uz));
      s.stripe(px, pz, ...b(-Math.PI / 4, l), 0.1, LIFT + 0.03); s.stripe(px, pz, ...b(Math.PI / 4, l), 0.1, LIFT + 0.03);
    }
  }
  group.add(paint.build(decal, false), solid.build(matte), waterMesh(water, 0x2f4238, 0.12, 0xcfc6b4), waterMesh(naturalWater, 0x354d38, 0.08, 0xbfa57e, 0.65), waterMesh(pools, 0x2fa8bd, 0.06, 0xcfc6b4));
  for (const rings of [...water, ...naturalWater, ...pools]) {
    const y = level(rings[0]), sheet = sheetAt(rings);
    // Fountains and hot tubs reach to the shins. In the rest a swimmer floats with the head out.
    solids.pool(rings, y - 1, Math.max(y + 0.62, sheet), sheet, water.includes(rings) || Math.abs(ringArea(rings[0])) < 10 ? 0.35 : SWIM);
  }
  return group;
}
/** Depth of a swimmer's feet. */
const SWIM = 1.35;
const level = (r: Ring): number => { let y = 1e9; for (let i = 0; i < r.length; i += 2) y = Math.min(y, groundAt(r[i], r[i + 1])); return y; };

/** Height of the water: over the highest ground of its bed and rim. */
function sheetAt(rings: Ring[]): number {
  const r = rings[0], [x0, z0, x1, z1] = ringBounds(r);
  let top = -1e9;
  for (let i = 0; i < r.length; i += 2) top = Math.max(top, groundAt(r[i], r[i + 1]));
  for (let u = x0; u <= x1; u += 4) for (let v = z0; v <= z1; v += 4) if (inRings(u, v, rings)) top = Math.max(top, groundAt(u, v));
  return top + 0.05;
}

export const waterTime = { value: 0 };
function waterMesh(bodies: Ring[][], colour: number, curb: number, rimColour = 0xcfc6b4, rimWide = 0.4): THREE.Group {
  const group = new THREE.Group(), rim = new Tiled(), sheet = new Tiled();
  for (const rings of bodies) {
    const r = rings[0], [x0, z0, x1, z1] = ringBounds(r), x = (x0 + x1) / 2, z = (z0 + z1) / 2, surface = sheetAt(rings), top = surface - 0.05;
    sheet.at(x, z).paint(colour).slab(rings, surface);
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length, l = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]);
      if (l > 0.05) rim.at(x, z).paint(rimColour).box((r[i] + r[j]) / 2, top - 0.6, (r[i + 1] + r[j + 1]) / 2, l + 0.2, 0.62 + curb, rimWide, -Math.atan2(r[j + 1] - r[i + 1], r[j] - r[i]));
    }
  }
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.04, metalness: 0.15, envMap: loadVehicleTextures().envMap, envMapIntensity: 0.75, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterTime;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPool; uniform float uTime;')
      .replace('#include <normal_fragment_maps>', `
        vec2 w = vec2(0.0);
        for (int i = 0; i < 5; i++) { float a = float(i) * 2.4, f = 1.3 + float(i) * 1.1; vec2 d = vec2(cos(a), sin(a)); w += d * cos(dot(vPool, d) * f + uTime * (0.8 + float(i) * 0.35)) / f; }
        normal = normalize(normal + (viewMatrix * vec4(w.x, 0.0, w.y, 0.0)).xyz * 0.06);`);
  };
  group.add(rim.build(matte), sheet.build(material, false));
  return group;
}
