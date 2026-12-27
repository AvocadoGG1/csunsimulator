/** One material for every wall on campus. Windows, decks and frames are worked out per pixel from metres along and up the wall. */
import * as THREE from 'three';
import { loadVehicleTextures } from '../engine/vehicleMaterials';

/** Bay width, storey height, and the share of each that is opening. Then sill height as a share, recess in metres, shop glass below (1), kind (0 glass, 1 open deck, 2 none). Then glass colour, and a trim: 1 arched heads, 2 louvres, 3 a pier between paired windows, 4 coloured panels among the panes, 5 ribbed metal, 6 glass without blinds. */
const STYLES = {
  blank: [[4, 4, 0, 0], [0, 0, 0, 2], 0x000000],
  punched: [[3.4, 4.1, 0.5, 0.5], [0.3, 0.22, 0, 0], 0x2c3a44],
  ribbon: [[6.4, 4.1, 0.95, 0.44], [0.32, 0.25, 0, 0], 0x27353f],
  fins: [[1.9, 4.0, 0.52, 0.8], [0.1, 0.5, 0, 0], 0x2a3640],
  curtain: [[2.2, 4.2, 0.95, 0.92], [0.04, 0.07, 1, 0], 0x3f5f68],
  deck: [[9.2, 3.1, 0.95, 0.5], [0.42, 1.6, 0, 1], 0x101113],
  house: [[4.6, 2.9, 0.34, 0.42], [0.34, 0.1, 0, 0], 0x323b42],
  shop: [[5.2, 4.6, 0.86, 0.5], [0.2, 0.18, 1, 0], 0x2f3d42],
  flats: [[3.9, 3.0, 0.48, 0.52], [0.28, 0.35, 0, 0], 0x2d3840],
  tall: [[4.6, 8, 0.34, 0.78], [0.08, 0.35, 0, 0], 0x33505a],
  arches: [[4.5, 4.1, 0.84, 0.74], [0.1, 0.3, 0, 0], 0x1f2a35, 1],
  louvres: [[1.55, 3.9, 0.97, 0.95], [0.03, 0.05, 0, 0], 0x35638f, 2],
  pairs: [[4.3, 3.7, 0.62, 0.42], [0.32, 0.25, 0, 0], 0x2a343c, 3],
  posts: [[7.4, 3.9, 0.93, 0.86], [0.08, 0.55, 0, 0], 0x262c33, 4],
  ribs: [[0.3, 4, 0, 0], [0, 0, 0, 2], 0x000000, 5],
  ribslots: [[4.4, 8, 0.27, 0.86], [0.08, 0.15, 0, 0], 0x3f8a86, 5],
  slots: [[4.4, 8, 0.27, 0.62], [0.22, 0.3, 0, 0], 0x3f8a86],
  grille: [[1.16, 4.4, 0.93, 0.95], [0.02, 0.06, 0, 0], 0x1c2429, 6],
  band: [[1.75, 2.3, 0.96, 0.95], [0.025, 0.05, 0, 0], 0x2f5964, 6],
  lobby: [[2.4, 3.0, 0.97, 0.97], [0.015, 0.04, 1, 0], 0x4d7480],
  grid: [[6.8, 4.2, 0.85, 0.78], [0.06, 0.72, 0, 0], 0x4b7d94, 6],
  stagger: [[5.4, 3.6, 0.74, 0.36], [0.34, 0.16, 0, 0], 0x3b5862, 7],
} as const;
export type Style = keyof typeof STYLES;
const NAMES = Object.keys(STYLES) as Style[];

export const facadeUniforms = { uGlow: { value: 0 } };

export function createFacadeMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide, envMap: loadVehicleTextures().envMap, envMapIntensity: 1 });
  const rows = NAMES.map((n) => STYLES[n]);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, facadeUniforms, {
      uBay: { value: rows.map((r) => new THREE.Vector4(...r[0])) }, uCut: { value: rows.map((r) => new THREE.Vector4(...r[1])) }, uPane: { value: rows.map((r) => { const c = new THREE.Color(r[2]); return new THREE.Vector4(c.r, c.g, c.b, (r as readonly unknown[])[3] as number ?? 0); }) },
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWall;\nattribute vec2 aAlong;\nflat varying vec4 vWall;\nvarying vec2 vAlong;\nvarying vec3 vFace, vPlace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall; vAlong = aAlong; vFace = normal; vPlace = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        #define STYLES ${rows.length}
        flat varying vec4 vWall; // length, height, style, seed
        varying vec2 vAlong;
        varying vec3 vFace, vPlace;
        uniform vec4 uBay[STYLES], uCut[STYLES];
        uniform vec4 uPane[STYLES];
        uniform float uGlow;
        float isGlass = 0.0, lamp = 0.0;
        float fHash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
        float fNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(fHash(vec3(i, 1.0)), fHash(vec3(i + vec2(1.0, 0.0), 1.0)), f.x), mix(fHash(vec3(i + vec2(0.0, 1.0), 1.0)), fHash(vec3(i + 1.0, 1.0)), f.x), f.y); }
        /** How much of a box from a to b the pixel at p covers. */
        float span(float p, float a, float b, float w) { return clamp((min(p + w * 0.5, b) - max(p - w * 0.5, a)) / w, 0.0, 1.0); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        int style = int(vWall.z + 0.5);
        vec4 bay = uBay[style], cut = uCut[style];
        float trim = uPane[style].w;
        vec2 at = vAlong, wide = max(fwidth(vAlong), vec2(0.002));
        // Weather, form lines and the dirt under each ledge.
        float weather = fNoise(at * vec2(0.35, 0.16) + vWall.w * 17.0) * 0.6 + fNoise(at * 2.3 + vWall.w * 5.0) * 0.4;
        diffuseColor.rgb *= 0.90 + 0.17 * weather;
        if (trim > 4.5 && trim < 5.5) { float ribs = 0.5 + 0.5 * sin(at.x * 20.94); diffuseColor.rgb *= mix(0.80, 0.52 + 0.56 * smoothstep(0.2, 0.75, ribs), 1.0 - smoothstep(0.05, 0.16, wide.x)); }
        if (trim > 6.5) {
          float sy = abs(fract(at.y / 1.2) - 0.5) * 1.2, sx = abs(fract(at.x / 2.7) - 0.5) * 2.7;
          float seam = max(1.0 - smoothstep(0.015, 0.03 + wide.y, sy), 1.0 - smoothstep(0.015, 0.03 + wide.x, sx));
          diffuseColor.rgb *= 1.0 - 0.22 * seam * (1.0 - smoothstep(0.04, 0.18, max(wide.x, wide.y)));
        }
        if (cut.w < 1.5 && at.y > 0.0 && vWall.x > bay.x * 0.6 && vWall.y > 2.2) {
          float floors = max(1.0, floor((vWall.y + 0.4) / bay.y)), bays = max(1.0, floor(vWall.x / bay.x + 0.5));
          vec2 size = vec2(vWall.x / bays, min(bay.y * 1.25, vWall.y / floors));
          float topY = size.y * floors;
          vec2 cell = floor(at / size), q = at - cell * size, gap = wide;
          vec2 a = vec2(size.x * (1.0 - bay.z) * 0.5, size.y * cut.x), b = vec2(size.x - a.x, a.y + size.y * bay.w);
          if (cut.z > 0.5 && cell.y < 0.5) { a.y = 0.12; b.y = size.y * 0.8; }
          if (at.y < topY && vWall.y < bay.y * 0.75 + 0.6) b.y = min(b.y, vWall.y - 0.35);
          if (trim > 0.5 && trim < 1.5) b.y -= size.y * 0.13 * pow(abs(q.x / size.x * 2.0 - 1.0) / bay.z, 2.0);
          float near = 1.0 - smoothstep(0.25, 0.7, max(gap.x / size.x, gap.y / size.y));
          float open = span(q.x, a.x, b.x, gap.x) * span(q.y, a.y, b.y, gap.y) * step(at.y, topY);
          if (trim > 2.5 && trim < 3.5) open *= 1.0 - span(q.x, size.x * 0.44, size.x * 0.56, gap.x);
          if (trim > 6.5) open *= step(0.42, fHash(vec3(cell, vWall.w * 29.0 + 3.0)));
          open = mix(bay.z * bay.w * step(at.y, topY) * (trim > 6.5 ? 0.55 : 1.0), open, near);
          if (open > 0.001) {
            // Look through the opening: the pane sits back from the wall by the recess.
            vec3 n = normalize(vFace), t = normalize(cross(vec3(0.0, 1.0, 0.0), n)), look = normalize(vPlace - cameraPosition);
            if (dot(n, look) > 0.0) { n = -n; }
            float into = max(-dot(look, n), 0.12);
            vec2 slide = vec2(dot(look, t), look.y) / into * cut.y, r = q + slide;
            float seen = span(r.x, a.x, b.x, gap.x) * span(r.y, a.y, b.y, gap.y);
            seen = mix(1.0, seen, near);
            vec3 reveal = diffuseColor.rgb * (r.y > b.y ? 0.35 : r.y < a.y ? 0.85 : 0.6);
            vec3 pane = uPane[style].rgb;
            float room = fHash(vec3(cell, vWall.w * 91.0));
            if (cut.w > 0.5) {
              // An open deck: dark, with a ceiling lamp and the row of cars half seen.
              pane = vec3(0.028) + 0.05 * step(fNoise(vec2(at.x * 0.45, cell.y * 7.0)), 0.42) * step(r.y, a.y + size.y * 0.16);
              lamp = open * seen * 0.35 * smoothstep(0.6, 1.0, (r.y - a.y) / (b.y - a.y));
            } else {
              // Mullions, and blinds drawn to a different height in every room.
              float bars = max(1.0, floor((b.x - a.x) / 1.5 + 0.5)), m = (r.x - a.x) / (b.x - a.x) * bars, mw = gap.x / (b.x - a.x) * bars;
              float bar = (1.0 - span(abs(fract(m - 0.5) - 0.5), 0.028, 9.0, mw)) * near;
              float edge = 1.0 - span(r.x, a.x + 0.05, b.x - 0.05, gap.x) * span(r.y, a.y + 0.05, b.y - 0.05, gap.y);
              float blind = step(b.y - (b.y - a.y) * room * room * 0.8, r.y) * step(0.35, room) * (1.0 - cut.z) * step(trim, 5.5);
              pane = mix(pane * (0.55 + 0.6 * fHash(vec3(cell, vWall.w * 13.0))), vec3(0.42, 0.40, 0.36), blind * 0.55);
              float frame = clamp(max(bar, edge * near), 0.0, 1.0);
              if (trim > 3.5 && trim < 4.5) { float solidPane = step(fHash(vec3(floor(m), cell.y, vWall.w * 31.0 + cell.x)), 0.42); pane = mix(pane, vec3(0.20, 0.155, 0.17), solidPane); blind = max(blind, solidPane); }
              if (trim > 1.5 && trim < 2.5) { pane = mix(uPane[style].rgb * (0.7 + 0.4 * room), vec3(0.34, 0.37, 0.40), frame); blind = 0.0; float s = fract(q.y / 0.62), sw = gap.y / 0.62; float slat = span(s, 0.0, 0.17, sw) * step(fract(at.y / 7.8), 0.72); frame = max(frame, slat * 0.8); }
              pane = mix(pane, trim > 1.5 && trim < 2.5 ? vec3(0.34, 0.37, 0.40) : vec3(0.16, 0.165, 0.17), frame);
              isGlass = open * seen * (1.0 - frame) * (1.0 - blind * 0.7);
              lamp = open * seen * (1.0 - frame) * step(0.46, fHash(vec3(cell, vWall.w * 57.0))) * (0.45 + 0.75 * room);
            }
            diffuseColor.rgb = mix(diffuseColor.rgb, mix(reveal, pane, seen), open);
          }
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.07, isGlass);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.35 * isGlass;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.76, 0.46) * lamp * uGlow * 0.95;')
      // Only glass mirrors the sky.
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance *= isGlass * (0.25 + 0.75 * (1.0 - uGlow)); iblIrradiance *= 0.0;');
  };
  return material;
}

/** Walls with the numbers the material needs. */
export class Walls {
  private readonly position: number[] = [];
  private readonly normal: number[] = [];
  private readonly color: number[] = [];
  private readonly wall: number[] = [];
  private readonly along: number[] = [];
  private readonly index: number[] = [];
  private readonly c = new THREE.Color();
  /** `zero` is the floor that storeys count from. */
  add(ax: number, az: number, bx: number, bz: number, y0: number, y1: number, zero: number, style: Style, colour: number, seed: number, height = y1 - zero): void {
    const l = Math.hypot(bx - ax, bz - az);
    if (l < 0.05 || y1 <= y0) return;
    const nx = -(bz - az) / l, nz = (bx - ax) / l, i = this.position.length / 3, s = NAMES.indexOf(style);
    this.c.setHex(colour);
    for (const [x, z, y, u] of [[ax, az, y0, 0], [bx, bz, y0, l], [bx, bz, y1, l], [ax, az, y1, 0]]) {
      this.position.push(x, y, z); this.normal.push(nx, 0, nz); this.color.push(this.c.r, this.c.g, this.c.b);
      this.wall.push(l, height, s, seed); this.along.push(u, y - zero);
    }
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  mesh(material: THREE.Material): THREE.Mesh | null {
    if (!this.index.length) return null;
    const g = new THREE.BufferGeometry();
    for (const [name, data, size] of [['position', this.position, 3], ['normal', this.normal, 3], ['color', this.color, 3], ['aWall', this.wall, 4], ['aAlong', this.along, 2]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, size));
    g.setIndex(this.index);
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false;
    return m;
  }
}
