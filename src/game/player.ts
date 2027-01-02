/** The player: a Matador on foot, on a skateboard, on a scooter or under a jetpack. */
import * as THREE from 'three';
import { buildJetpack } from '../people/jetpack';
import { Person } from '../people/person';
import { buildScooter, buildSkateboard } from '../people/props';
import { clamp, damp, wrapAngle } from '../people/quat';
import { Rider } from '../people/riding';
import { BORDER, HEAD, solids } from '../world/solids';
import { world } from '../world/campus';
import type { Input } from './input';

export type Mode = 'foot' | 'skateboard' | 'scooter' | 'jetpack';
export const MODES: Mode[] = ['foot', 'skateboard', 'scooter', 'jetpack'];
const SPEED: Record<Mode, [number, number]> = { foot: [3.4, 7], skateboard: [9, 14], scooter: [12, 18], jetpack: [20, 38] };
const RADIUS = 0.34, GRAVITY = 20;
/** Share of the speed on foot that is left in water. */
const WET = 0.45;

export class Player {
  readonly person = new Person('player', { template: 'hisp_m3', top: 0xc8102e, bag: 0x17181a, cap: null, headphones: null, glasses: false, helmet: null, scale: 1 });
  readonly position = new THREE.Vector3();
  readonly velocity = new THREE.Vector3();
  readonly group = new THREE.Group();
  yaw = Math.PI;
  mode: Mode = 'foot';
  grounded = true;
  /** Afloat, with the head above the water. */
  swimming = false;
  private readonly rider = new Rider(this.person);
  private readonly board = buildSkateboard();
  private readonly scooter = buildScooter();
  private readonly pack = buildJetpack();
  private rolled = 0; private lean = 0; private clock = 0; private coyote = 0;

  constructor() {
    this.group.add(this.person.group, this.board.group, this.scooter.group);
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
    this.ride('foot');
  }
  ride(mode: Mode): void {
    this.mode = mode;
    this.board.group.visible = mode === 'skateboard'; this.scooter.group.visible = mode === 'scooter'; this.pack.group.visible = mode === 'jetpack';
    for (const part of ['pack', 'straps'] as const) this.person.body.show(part, mode !== 'jetpack');
    if (mode === 'foot') { this.rider.dismount(); this.person.pose = 'stand'; }
  }
  teleport(x: number, z: number, y?: number, yaw = this.yaw): void {
    const at = y === undefined ? solids.open(x, z) : { x, z };
    this.position.set(at.x, y ?? solids.stand(at.x, at.z), at.z);
    this.velocity.set(0, 0, 0); this.yaw = yaw; this.grounded = y === undefined;
    this.person.update(0.016, this.position.x, this.position.y, this.position.z, yaw, () => this.position.y);
    this.person.reset();
  }

  update(dt: number, input: Input, cameraYaw: number, bump: (at: { x: number; z: number }, y: number) => void): void {
    const { position: p, velocity: v } = this;
    this.clock += dt;
    let mx = input.moveX, my = input.moveY;
    const l = Math.hypot(mx, my), push = Math.min(1, l), jet = this.mode === 'jetpack';
    if (l > 0) { mx /= l; my /= l; }
    const s = Math.sin(cameraYaw), c = Math.cos(cameraYaw), wx = -s * my + c * mx, wz = -c * my - s * mx;
    const water = solids.water(p.x, p.z), wet = water !== undefined && p.y < water.sheet - 0.1;
    this.swimming = wet && water.sheet - water.bed > 1;
    const top = (wet ? SPEED.foot[input.fast ? 1 : 0] * WET : SPEED[this.mode][input.fast ? 1 : 0] * (jet && this.grounded ? 0.3 : 1)) * push;
    const grip = wet ? 4 : this.mode === 'foot' ? (this.grounded ? 11 : 2.5) : jet ? 2.6 : push ? 3.2 : 1.6;
    v.x = damp(v.x, wx * top, grip, dt); v.z = damp(v.z, wz * top, grip, dt);
    const speed = Math.hypot(v.x, v.z), before = this.yaw;
    if (push > 0.05 || speed > 1.2) this.yaw += wrapAngle(Math.atan2(push > 0.05 ? wx : v.x, push > 0.05 ? wz : v.z) - this.yaw) * (1 - Math.exp(-dt * (this.mode === 'foot' ? 12 : 7)));

    this.coyote = this.grounded ? 0.12 : this.coyote - dt;
    if (jet) {
      const want = input.up ? (input.fast ? 24 : 14) : input.sink ? (input.fast ? -24 : -13) : this.grounded ? 0 : -0.7;
      v.y = damp(v.y, want, 4, dt);
    } else {
      if (input.up && this.coyote > 0 && !this.swimming) { v.y = 6.4; this.coyote = 0; this.grounded = false; }
      v.y -= GRAVITY * dt;
    }
    // From the water, walls and the ways out are met at the height of its surface.
    const y = wet ? water.sheet : p.y;
    // Small steps, so nobody passes through a wall at speed.
    const n = Math.max(1, Math.ceil(speed * dt / 0.25));
    for (let i = 0; i < n; i++) {
      const ax = p.x, az = p.z, at = { x: ax + v.x * dt / n, z: az + v.z * dt / n };
      bump(at, p.y);
      if (solids.push(at, y, RADIUS) && dt > 0) {
        // A wall takes speed away and never adds any.
        const k = n / dt, most = Math.hypot(v.x, v.z);
        v.x += ((at.x - ax) * k - v.x) * 0.6; v.z += ((at.z - az) * k - v.z) * 0.6;
        const over = Math.hypot(v.x, v.z) / most;
        if (over > 1) { v.x /= over; v.z /= over; }
      }
      // Nobody walks to where the ceiling comes down to the head, but anyone under one may walk out.
      const room = solids.headroom(at.x, at.z, y);
      if (room < 0 && room < solids.headroom(ax, az, y)) { at.x = ax; at.z = az; v.x = v.z = 0; }
      p.x = clamp(at.x, world.x0 + BORDER, world.x1 - BORDER); p.z = clamp(at.z, world.z0 + BORDER, world.z1 - BORDER);
    }
    const floor = solids.floor(p.x, p.z, y);
    const under = Math.max(p.y, solids.ceiling(p.x, p.z, y) - HEAD);
    p.y = Math.min(p.y + v.y * dt, 420);
    if (p.y > under) { p.y = under; v.y = Math.min(0, v.y); }
    if (p.y <= floor || (this.grounded && v.y <= 0 && p.y - floor < 0.42)) {
      // Feet glide over the edge of a step.
      p.y = p.y < floor ? Math.max(p.y, damp(p.y, floor, 22, dt), floor - 0.3) : jet && v.y > 0 ? p.y : damp(p.y, floor, 22, dt);
      v.y = Math.max(0, v.y); this.grounded = true;
    } else this.grounded = false;

    const turn = wrapAngle(this.yaw - before) / Math.max(dt, 1e-3);
    this.rolled += speed * dt;
    this.lean = damp(this.lean, clamp(turn * speed * 0.03, -0.42, 0.42), 7, dt);
    const motion = { speed, rolled: this.rolled, time: this.clock, lean: this.lean, grounded: this.grounded, vertical: v.y };
    // Nobody rides in water. The board is there again on land.
    this.board.group.visible = this.mode === 'skateboard' && !wet; this.scooter.group.visible = this.mode === 'scooter' && !wet;
    if (wet) { this.rider.dismount(); this.person.pose = 'stand'; }
    else if (this.mode === 'skateboard') this.rider.skateboard(dt, motion, push > 0.1);
    else if (this.mode === 'scooter') this.rider.scooter(motion);
    else if (jet && !this.grounded) this.rider.jetpack(motion);
    else if (jet) { this.rider.dismount(); this.person.pose = 'stand'; }
    this.person.update(dt, p.x, p.y, p.z, this.yaw, (x, z) => solids.floor(x, z, p.y), !this.grounded || this.swimming);
    const prop = wet ? null : this.mode === 'skateboard' ? this.board : this.mode === 'scooter' ? this.scooter : null;
    if (prop) {
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), slope = this.grounded ? Math.atan2(solids.floor(p.x + fx * 0.5, p.z + fz * 0.5, p.y) - solids.floor(p.x - fx * 0.5, p.z - fz * 0.5, p.y), 1) : 0;
      prop.group.position.copy(p); prop.group.rotation.set(-slope, this.yaw, -this.lean * 0.5, 'YXZ');
      for (const w of prop.wheels) w.rotation.x += speed * dt / prop.wheelRadius;
    }
    if (jet) {
      this.person.attach(this.pack.group, 'chest', 0, 0.02, 0.03);
      this.pack.setThrust((this.grounded ? 0.18 : 0.72) + Math.min(speed / 24, 1.3) * 0.45 + Math.max(0, v.y) * 0.03, this.grounded, this.clock);
    }
  }
}
