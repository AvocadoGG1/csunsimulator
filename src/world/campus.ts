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

/** Round spots under works of art where no grass or tree grows: x, z, radius. */
export const CLEARINGS: [number, number, number][] = [[522, 405, 5], [518.5, 401.5, 3], [525.5, 408.5, 3], [127.7, 292.4, 2.9], [139.8, -41.2, 6.2], [-201.5, -45.3, 7], [-63, -210, 3], [59, 396, 3], [118.9, 288, 1.6], [121.6, 290.4, 2]];

export let campus: File;
export let world: World;
let heights: Float32Array;
let cover: Uint8ClampedArray, coverW = 0, coverH = 0;
export let coverImage: HTMLImageElement;

/** The Autodesk Technology Engagement Center opened in 2025, after the survey was flown, on what was a parking lot. Its plot: x0, z0, x1, z1. */
export const ATEC = { name: 'Autodesk Technology Engagement Center', plot: [139, -284, 172.6, -166], ring: [146, -276, 146, -189, 167.5, -185, 167.5, -276], ground: 4.1 } as const;
function addAtec(file: File): void {
  const [x0, z0, x1, z1] = ATEC.plot, trees: number[] = [], broad = Math.max(0, file.treeKinds.indexOf('broad'));
  for (let i = 0; i < file.trees.length; i += 5) if (!(file.trees[i] > x0 && file.trees[i] < x1 && file.trees[i + 1] > z0 && file.trees[i + 1] < z1)) trees.push(...file.trees.slice(i, i + 5));
  for (const [x, z, h] of [[142.5, -171, 3.6], [144, -178, 4], [170.6, -183, 5], [170.8, -196, 5.2], [170.6, -209, 4.8], [170.8, -222, 5.1], [170.7, -236, 5], [170.8, -250, 4.7], [170.6, -264, 5]]) trees.push(x, z, h, h * 0.36, broad);
  file.trees = trees;
  file.buildings.push({ name: ATEC.name, kind: 'block', use: 'university', foot: ATEC.ground, floor: ATEC.ground, tiers: [{ y: ATEC.ground + 10.4, rings: [[...ATEC.ring]] }] });
}

export async function loadCampus(): Promise<void> {
  const [file, ground, image] = await Promise.all([fetchCampusJson<File>('/data/campus.json'), fetchCampus('/data/ground.bin'), fetchImage('/textures/cover.webp')]);
  addAtec(file);
  campus = file; world = file.world; coverImage = image;
  heights = Float32Array.from(new Uint16Array(ground), (v) => v / 100 - 100);
  coverW = world.x1 - world.x0; coverH = world.z1 - world.z0;
  const canvas = document.createElement('canvas');
  canvas.width = coverW; canvas.height = coverH;
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(image, 0, 0, coverW, coverH);
  cover = c.getImageData(0, 0, coverW, coverH).data;
  for (let z = ATEC.plot[1]; z < ATEC.plot[3]; z++) for (let x = ATEC.plot[0]; x < ATEC.plot[2]; x++) cover[(Math.floor(z - world.z0) * coverW + Math.floor(x - world.x0)) * 4] = 0;
  for (const [x, z, r] of CLEARINGS) for (let j = Math.floor(z - r - world.z0); j <= z + r - world.z0; j++) for (let i = Math.floor(x - r - world.x0); i <= x + r - world.x0; i++) if (Math.hypot(i + 0.5 + world.x0 - x, j + 0.5 + world.z0 - z) < r) cover[(j * coverW + i) * 4] = 0;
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
/** Lists what stands near a spot, so that a question about it need not go through the whole campus. */
class Squares<T> {
  private readonly lists = new Map<number, T[]>();
  constructor(private readonly size: number) {}
  add(item: T, x0: number, z0: number, x1: number, z1: number): void {
    const { size } = this;
    for (let i = Math.floor(x0 / size); i <= Math.floor(x1 / size); i++) for (let j = Math.floor(z0 / size); j <= Math.floor(z1 / size); j++) {
      const k = i * 65536 + j, list = this.lists.get(k);
      if (list) list.push(item); else this.lists.set(k, [item]);
    }
  }
  at(x: number, z: number): readonly T[] { return this.lists.get(Math.floor(x / this.size) * 65536 + Math.floor(z / this.size)) ?? []; }
}

let footprints: Squares<Ring> | undefined;
/** Whether a point is inside a building. Canopies do not count. */
export function indoors(x: number, z: number): boolean {
  if (!footprints) {
    footprints = new Squares(48);
    for (const b of campus.buildings) if (b.kind !== 'canopy') footprints.add(b.tiers[0].rings[0], ...ringBounds(b.tiers[0].rings[0]));
  }
  return footprints.at(x, z).some((r) => inRing(x, z, r));
}

type RoadPart = { ax: number; az: number; ex: number; ez: number; w: number; kind: string };
/** Room for the widest `spare` below. */
const VERGE = 1;
let carriageways: Squares<RoadPart> | undefined;
/** Whether a point is on a road, or no more than `spare` metres beside it. */
export function onRoad(x: number, z: number, spare: number, kinds?: readonly string[]): boolean {
  if (!carriageways) {
    carriageways = new Squares(24);
    for (const { p, w, kind } of campus.roads) for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], az = p[i - 1], ex = p[i] - ax, ez = p[i + 1] - az, out = w / 2 + VERGE;
      carriageways.add({ ax, az, ex, ez, w, kind }, Math.min(ax, p[i]) - out, Math.min(az, p[i + 1]) - out, Math.max(ax, p[i]) + out, Math.max(az, p[i + 1]) + out);
    }
  }
  return carriageways.at(x, z).some(({ ax, az, ex, ez, w, kind }) => {
    if (kinds && !kinds.includes(kind)) return false;
    const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
    return Math.hypot(x - ax - ex * t, z - az - ez * t) < w / 2 + spare;
  });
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
