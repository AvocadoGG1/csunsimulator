/** Students on the walks round the player. Close ones are full bodies, the rest are cheap instanced figures. */
import * as THREE from 'three';
import { drawn, QUALITY } from '../engine/quality';
import { peopleAssets } from '../people/assets';
import { bakeFigure, FigureBatch, figureMaterial } from '../people/figures';
import { Person } from '../people/person';
import { wrapAngle } from '../people/quat';
import { BAGS, type Look, TOPS } from '../people/wardrobe';
import { campus, indoors } from '../world/campus';
import { solids } from '../world/solids';

interface Edge { a: number; b: number; ax: number; az: number; bx: number; bz: number; l: number; w: number }
interface Walker { n: number; look: Look & { template: string; top: number; bottom: number; bag: number | null }; edge: number; from: number; s: number; pace: number; side: number; x: number; y: number; z: number; yaw: number; step: number; body: Person | null; talking: number; batch: number; still: boolean }

const BOTTOMS = [0x2a2c30, 0x3e4a58, 0x8c8371, 0x1d2436, 0x33405a, 0x55585f, 0xb49a74, 0x17181b];
const LINES = [
  'I parked in B5 and I have a class in Chaparral. I regret everything.',
  'Meet me on the library steps. Everyone meets on the library steps.',
  'I had to choose between lunch and being on time. Lunch won.',
  'The orange grove is so quiet. I go there before every midterm.',
  'It is a hundred degrees and my next class is all the way at Redwood.',
  'Somebody told me the library was in a Star Trek movie. Look at those columns. Of course it was.',
  'Have you been to the Duck Pond? The turtles run that place.',
  'I am graduating this year. Probably. Do not tell my advisor I said probably.',
  'I walked the whole campus end to end once, from Nordhoff to Lassen. Bring water.',
  'Are you going to the game? Go Matadors!',
  'I had a waitlist number of 14. I got in. Miracles happen here.',
  'That tower is Sierra. If you are ever lost, find it and start over.',
  'Best nap on campus? The couches in the student union. You did not hear it from me.',
  'The Soraya had a full house last night. You could hear the applause outside.',
  'My group project has five people and one of them is me. The other four are also me.',
  'Skateboards are faster than the shuttle. I have tested this.',
  'I commute from Santa Clarita. The 405 and I are no longer on speaking terms.',
  'Do you smell that? The orange trees are in bloom.',
  'Finals week means the fourth floor of the library is my home address.',
  'Go up the stairs and turn around. That is the best view of the lawn.',
];

export class Crowd {
  readonly group = new THREE.Group();
  private readonly nodes = new Map<string, number>();
  private readonly links: number[][] = [];
  private readonly edges: Edge[] = [];
  private readonly walkers: Walker[] = [];
  private readonly batches: FigureBatch[] = [];
  private readonly near = new Map<string, number[]>();
  private line = Math.floor(Math.random() * LINES.length);
  private readonly gaze = new THREE.Vector3();
  private readonly templates: string[];

  constructor() {
    const node = (x: number, z: number): number => { const k = `${Math.round(x * 2)},${Math.round(z * 2)}`; let n = this.nodes.get(k); if (n === undefined) { n = this.links.length; this.links.push([]); this.nodes.set(k, n); } return n; };
    for (const w of campus.walks) for (let i = 2; i < w.p.length; i += 2) {
      const [ax, az, bx, bz] = [w.p[i - 2], w.p[i - 1], w.p[i], w.p[i + 1]], l = Math.hypot(bx - ax, bz - az);
      if (l < 0.3) continue;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      // Covered passages and mapped ways inside buildings are left to the survey.
      if (indoors(mx, mz)) continue;
      const a = node(ax, az), b = node(bx, bz), e = this.edges.length;
      this.edges.push({ a, b, ax, az, bx, bz, l, w: w.w });
      this.links[a].push(e); this.links[b].push(e);
      const k = `${Math.floor(mx / 40)},${Math.floor(mz / 40)}`, list = this.near.get(k); if (list) list.push(e); else this.near.set(k, [e]);
    }
    const all = peopleAssets().templates.filter((t) => t.id !== 'player'), { material } = figureMaterial(), room = 2 * (Math.ceil(QUALITY.full.crowd / 12) + 6);
    this.templates = all.filter((_, i) => i % Math.max(1, Math.floor(all.length / 14)) === 0).slice(0, 14).map((t) => t.id);
    for (const template of this.templates) { const b = new FigureBatch(bakeFigure({ template, bag: 0x808080, cap: null }), material, room); b.mesh.castShadow = true; b.mesh.userData.moves = true; this.batches.push(b); this.group.add(b.mesh); }
  }
  /** Lets people in or sends them away, until there are as many as the quality level asks for. */
  private gather(count: number): void {
    for (const w of this.walkers.splice(count)) w.body?.dispose();
    const pick = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];
    for (let n = this.walkers.length; n < count; n++) {
      const batch = n % this.templates.length;
      this.walkers.push({ n, batch, look: { template: this.templates[batch], top: Math.random() < 0.16 ? 0xc8102e : pick(TOPS), bottom: pick(BOTTOMS), bag: Math.random() < 0.55 ? pick(BAGS) : null, cap: null }, edge: -1, from: 0, s: 0, pace: 1.1 + Math.random() * 0.5, side: Math.random() - 0.35, x: 1e6, y: 0, z: 1e6, yaw: 0, step: Math.random() * 6, body: null, talking: 0, still: false });
    }
  }

  /** Puts someone on a walk between `least` and `most` metres from a point. */
  private settle(w: Walker, px: number, pz: number, least: number, most: number): void {
    for (let t = 0; t < 14; t++) {
      const a = Math.random() * 6.283, d = least + Math.random() * (most - least), list = this.near.get(`${Math.floor((px + Math.cos(a) * d) / 40)},${Math.floor((pz + Math.sin(a) * d) / 40)}`);
      if (!list) continue;
      const e = list[Math.floor(Math.random() * list.length)], g = this.edges[e];
      if (Math.hypot((g.ax + g.bx) / 2 - px, (g.az + g.bz) / 2 - pz) < least * 0.8) continue;
      w.edge = e; w.from = Math.random() < 0.5 ? g.a : g.b; w.s = Math.random() * g.l; w.still = Math.random() < 0.1; w.talking = 0;
      const k = w.from === g.a ? w.s / g.l : 1 - w.s / g.l;
      w.x = g.ax + (g.bx - g.ax) * k; w.z = g.az + (g.bz - g.az) * k; w.y = solids.stand(w.x, w.z); w.yaw = Math.random() * 6.28;
      return;
    }
    w.edge = -1; w.x = w.z = 1e6;
  }

  update(dt: number, player: THREE.Vector3): void {
    const reach = drawn.quality.peopleMeters, close = Math.min(30, drawn.quality.closeMeters);
    if (this.walkers.length !== drawn.quality.crowd) this.gather(drawn.quality.crowd);
    let made = 0, bodies = 0;
    for (const b of this.batches) b.count = 0;
    for (const w of this.walkers) if (w.body) bodies++;
    for (const w of this.walkers) {
      let d = Math.hypot(w.x - player.x, w.z - player.z);
      if (w.edge < 0 || d > reach + 20) { const first = w.x > 1e5; this.settle(w, player.x, player.z, first ? 8 : 60, reach * 0.9); d = Math.hypot(w.x - player.x, w.z - player.z); }
      if (w.edge < 0) { if (w.body) { w.body.dispose(); w.body = null; } continue; }
      let e = this.edges[w.edge], speed = 0;
      if (w.talking > 0) w.talking -= dt;
      else if (!w.still) {
        speed = w.pace; w.s += speed * dt;
        while (w.s >= e.l) {
          w.s -= e.l;
          const at = w.from === e.a ? e.b : e.a, ways = this.links[at].filter((k) => k !== w.edge), ux = Math.sin(w.yaw), uz = Math.cos(w.yaw);
          if (ways.length) {
            // Mostly straight on, sometimes a turn.
            let best = ways[0], most = -9;
            for (const k of ways) { const g = this.edges[k], f = g.a === at ? 1 : -1, o = ((g.bx - g.ax) * ux + (g.bz - g.az) * uz) / g.l * f + Math.random() * 1.1; if (o > most) { most = o; best = k; } }
            w.edge = best;
          }
          w.from = at; e = this.edges[w.edge];
        }
        const f = w.from === e.a ? 1 : -1, k = f > 0 ? w.s / e.l : 1 - w.s / e.l, ux = (e.bx - e.ax) / e.l * f, uz = (e.bz - e.az) / e.l * f, o = w.side * (e.w / 2 - 0.3);
        let tx = e.ax + (e.bx - e.ax) * k - uz * o, tz = e.az + (e.bz - e.az) * k + ux * o;
        // Steps round the player.
        const gx = tx - player.x, gz = tz - player.z, g = Math.hypot(gx, gz);
        if (g < 0.9 && g > 0.01 && Math.abs(player.y - w.y) < 2) { tx += gx / g * (0.9 - g); tz += gz / g * (0.9 - g); }
        // From below the terrace a walk runs into the back of the library stair. There people turn round.
        if (solids.stand(tx, tz) > w.y + 1.2) { w.from = w.from === e.a ? e.b : e.a; w.s = e.l - w.s + 0.5; tx = w.x; tz = w.z; }
        const q = 1 - Math.exp(-dt * 5);
        w.x += (tx - w.x) * q; w.z += (tz - w.z) * q;
        w.yaw += wrapAngle(Math.atan2(ux, uz) - w.yaw) * q;
      }
      const floor = d < 70 ? solids.floor(w.x, w.z, w.y + 0.2) : solids.stand(w.x, w.z);
      w.y += (floor - w.y) * Math.min(1, dt * 12);
      w.step += speed * dt * 4.1;
      if (d < close && Math.abs(player.y - w.y) < 40) {
        if (!w.body && made < 1 && bodies < 26) { w.body = new Person(`student_${w.n}`, w.look); w.body.body.mesh.castShadow = true; this.group.add(w.body.group); made++; bodies++; }
      } else if (w.body && d > close + 6) { w.body.dispose(); w.body = null; bodies--; }
      if (w.body) {
        const talk = w.talking > 0;
        if (talk) w.yaw += wrapAngle(Math.atan2(player.x - w.x, player.z - w.z) - w.yaw) * Math.min(1, dt * 5);
        w.body.pose = talk ? 'talk' : w.still ? (w.n % 3 ? 'phone' : 'crossed') : w.n % 7 === 0 ? 'phone' : w.look.bag !== null && w.n % 3 === 0 ? 'straps' : 'stand';
        w.body.speaking = talk; w.body.gaze = talk || d < 3 ? this.gaze.set(player.x, player.y + 1.6, player.z) : null;
        // Farther off, two fifths of the triangles look the same. Only a phone in the hand does not.
        w.body.body.setLevel(w.body.pose === 'phone' || d < 14 ? 0 : d > 16 ? 1 : w.body.body.level);
        w.body.update(dt, w.x, w.y, w.z, w.yaw, (x, z) => solids.floor(x, z, w.y + 0.2));
      } else {
        const b = this.batches[w.batch], i = b.count;
        if (i < b.capacity) { b.dress(i, w.look.top, w.look.bottom, w.look.bag, w.n * 0.13); b.place(i, w.x, w.y, w.z, w.yaw, 1, w.step, speed ? 0.42 : 0); b.count++; }
      }
    }
    for (const b of this.batches) b.commit();
  }
  /** The nearest person within reach, if any. */
  nearest(p: THREE.Vector3, within = 2.8): Walker | null {
    let best: Walker | null = null, d = within;
    for (const w of this.walkers) { const l = Math.hypot(w.x - p.x, w.z - p.z); if (l < d && Math.abs(w.y - p.y) < 2) { d = l; best = w; } }
    return best;
  }
  talk(w: Walker): string { w.talking = 6; return LINES[this.line = (this.line + 1) % LINES.length]; }
}
