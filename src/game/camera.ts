import * as THREE from 'three';
import { clamp, damp } from '../people/quat';
import { solids } from '../world/solids';
import type { Input } from './input';
import type { Player } from './player';

/** Follows over the shoulder and keeps out of walls. */
export class FollowCamera {
  yaw = 0; pitch = 0.16;
  private distance = 4.6; private shown = 4.6;
  private readonly focus = new THREE.Vector3(1e9, 0, 0);
  constructor(readonly camera: THREE.PerspectiveCamera) {}
  snap(): void { this.focus.x = 1e9; }
  update(dt: number, input: Input, player: Player): void {
    this.yaw -= input.lookX * 0.0024; this.pitch = clamp(this.pitch + input.lookY * 0.002, -0.9, 1.35);
    if (input.playing) this.distance = clamp(this.distance * 1.14 ** input.zoom, 1.6, 26);
    input.lookX = input.lookY = input.zoom = 0;
    const p = player.position, y = p.y + (player.swimming ? 2 : 1.5), f = this.focus;
    if (f.x > 1e8 || Math.hypot(f.x - p.x, f.z - p.z) > 12) f.set(p.x, y, p.z);
    f.x = damp(f.x, p.x, 24, dt); f.z = damp(f.z, p.z, 24, dt); f.y = damp(f.y, y, player.grounded ? 11 : 24, dt);
    const speed = Math.hypot(player.velocity.x, player.velocity.z), want = this.distance + Math.min(2.6, speed * 0.075);
    const c = Math.cos(this.pitch), d = { x: Math.sin(this.yaw) * c, y: Math.sin(this.pitch), z: Math.cos(this.yaw) * c };
    const free = solids.clear(f.x, f.y, f.z, d.x, d.y, d.z, want);
    // Comes in at once, and goes out again gently.
    this.shown = free < this.shown ? free : damp(this.shown, free, 4, dt);
    this.camera.position.set(f.x + d.x * this.shown, f.y + d.y * this.shown, f.z + d.z * this.shown);
    this.camera.lookAt(f.x, f.y + 0.1, f.z);
    const fov = 58 + Math.min(12, speed * 0.32);
    if (Math.abs(this.camera.fov - fov) > 0.05) { this.camera.fov = damp(this.camera.fov, fov, 4, dt); this.camera.updateProjectionMatrix(); }
    player.group.visible = this.shown > 0.75;
  }
}
