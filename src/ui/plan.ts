/** The campus drawn as a paper map, shared by the small round map and the large one. */
import { campus, type Ring, world } from '../world/campus';

/** Pixels per metre of the drawing. */
export const SCALE = 1.5;
export function drawPlan(): HTMLCanvasElement {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d')!;
  canvas.width = (world.x1 - world.x0) * SCALE; canvas.height = (world.z1 - world.z0) * SCALE;
  c.scale(SCALE, SCALE); c.translate(-world.x0, -world.z0);
  c.fillStyle = '#e6decb'; c.fillRect(world.x0, world.z0, world.x1 - world.x0, world.z1 - world.z0);
  const path = (rings: Ring[]): void => { c.beginPath(); for (const r of rings) { for (let i = 0; i < r.length; i += 2) if (i) c.lineTo(r[i], r[i + 1]); else c.moveTo(r[0], r[1]); c.closePath(); } };
  const thread = (p: number[]): void => { c.beginPath(); for (let i = 0; i < p.length; i += 2) if (i) c.lineTo(p[i], p[i + 1]); else c.moveTo(p[0], p[1]); };
  const fill = (kinds: string[], colour: string): void => { c.fillStyle = colour; for (const a of campus.areas) if (kinds.includes(a.kind)) { path(a.rings); c.fill('evenodd'); } };
  fill(['grass'], '#c3d3a0'); fill(['parking'], '#d2cbbd');
  c.lineCap = c.lineJoin = 'round';
  for (const r of campus.roads) { thread(r.p); c.strokeStyle = r.kind === 'main' || r.kind === 'street' ? '#fffdf8' : '#f2ecdf'; c.lineWidth = r.w * (r.kind === 'main' ? 1 : 0.85); c.stroke(); }
  c.strokeStyle = '#f7f2e6'; for (const w of campus.walks) { thread(w.p); c.lineWidth = w.w * 0.8; c.stroke(); }
  c.fillStyle = 'rgba(96,134,74,.42)';
  for (let i = 0; i < campus.trees.length; i += 5) { c.beginPath(); c.arc(campus.trees[i], campus.trees[i + 1], campus.trees[i + 3], 0, 7); c.fill(); }
  fill(['pitch', 'track'], '#a9c484'); fill(['pool', 'water'], '#7dbccf');
  for (const b of campus.buildings) if (b.kind !== 'canopy') { path(b.tiers[0].rings); c.fillStyle = b.name ? '#a98f78' : '#cbbda9'; c.fill('evenodd'); c.strokeStyle = b.name ? '#7d6552' : '#b5a68f'; c.lineWidth = 0.6; c.stroke(); }
  return canvas;
}
