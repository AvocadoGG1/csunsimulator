/** The surveyed campus as the game reads it: files made by tools/build.mjs. Metres, +x east, +z south, y = 0 at the library lawn. */
import { fetchCampus, fetchCampusJson, fetchImage } from '../engine/download';

export type Ring = number[];
export interface Tier { y: number; from?: number; rings: Ring[] }
export interface Building { name?: string; kind: 'block' | 'house' | 'garage' | 'canopy'; use?: string; foot: number; floor: number; ridge?: number; tiers: Tier[] }
export interface Road { w: number; kind: string; one?: boolean; lanes: number; name?: string; p: number[] }
export interface Walk { w: number; kind?: 'cross' | 'steps' | 'dirt'; p: number[] }
export interface Area { kind: 'pitch' | 'track' | 'pool' | 'water' | 'parking' | 'grass' | 'plaza'; sport?: string; name?: string; rings: Ring[] }
interface World { x0: number; x1: number; z0: number; z1: number; step: number; nx: number; nz: number; asl: number }
interface File {
  world: World; buildings: Building[]; roads: Road[]; walks: Walk[]; areas: Area[]; treeKinds: string[]; trees: number[];
  cars: number[][]; props: [string, number, number][]; barriers: { kind: string; p: number[] }[];
}

export const ORIGIN = { lat: 34.2395, lon: -118.52933 };
export const M_LAT = 110926.7, M_LON = 92124;

export let campus: File;
export let world: World;
let heights: Float32Array;
let cover: Uint8ClampedArray, coverW = 0, coverH = 0;
export let coverImage: HTMLImageElement;

export async function loadCampus(): Promise<void> {
  const [file, ground, image] = await Promise.all([fetchCampusJson<File>('/data/campus.json'), fetchCampus('/data/ground.bin'), fetchImage('/textures/cover.webp')]);
  campus = file; world = file.world; coverImage = image;
  heights = Float32Array.from(new Uint16Array(ground), (v) => v / 100 - 100);
  coverW = world.x1 - world.x0; coverH = world.z1 - world.z0;
  const canvas = document.createElement('canvas');
  canvas.width = coverW; canvas.height = coverH;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(image, 0, 0, coverW, coverH);
  cover = c.getImageData(0, 0, coverW, coverH).data;
}

export const gridHeight = (i: number, j: number): number => heights[Math.max(0, Math.min(world.nz - 1, j)) * world.nx + Math.max(0, Math.min(world.nx - 1, i))];

/** Ground height, on exactly the triangles that are drawn. */
export function groundAt(x: number, z: number): number {
  const u = Math.max(0, Math.min(world.nx - 1.001, (x - world.x0) / world.step)), v = Math.max(0, Math.min(world.nz - 1.001, (z - world.z0) / world.step));
  const i = Math.floor(u), j = Math.floor(v), s = u - i, t = v - j, k = j * world.nx + i;
  const a = heights[k], b = heights[k + 1], c = heights[k + world.nx], d = heights[k + world.nx + 1];
  return s + t < 1 ? a + (b - a) * s + (c - a) * t : d + (c - d) * (1 - s) + (b - d) * (1 - t);
}

/** Share of lawn at a point, from 0 to 1. */
export function lawnAt(x: number, z: number): number {
  const i = Math.floor(x - world.x0), j = Math.floor(z - world.z0);
  return i < 0 || j < 0 || i >= coverW || j >= coverH ? 0 : cover[(j * coverW + i) * 4] / 255;
}

export function inRing(x: number, z: number, r: Ring): boolean {
  let c = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    if ((r[i + 1] > z) !== (r[j + 1] > z) && x < (r[j] - r[i]) * (z - r[i + 1]) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  }
  return c;
}
export const inRings = (x: number, z: number, rings: Ring[]): boolean => inRing(x, z, rings[0]) && !rings.slice(1).some((h) => inRing(x, z, h));
export function ringBounds(r: Ring): [number, number, number, number] {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9;
  for (let i = 0; i < r.length; i += 2) { a = Math.min(a, r[i]); c = Math.max(c, r[i]); b = Math.min(b, r[i + 1]); d = Math.max(d, r[i + 1]); }
  return [a, b, c, d];
}
export function ringArea(r: Ring): number {
  let s = 0;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) s += r[j] * r[i + 1] - r[i] * r[j + 1];
  return s / 2;
}
/** A steady random number for a place. */
export const hash = (x: number, z: number, n = 0): number => { const s = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453; return s - Math.floor(s); };
