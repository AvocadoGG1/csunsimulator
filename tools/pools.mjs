/** Drops someone into every body of water and has them climb out over each of its sides. Runs in Node (tools/check.mjs) and in the page (tools/play.mjs). */
export function tryPools({ player, campus, groundAt, inRings, world, solids }) {
  const { position: p } = player, still = { moveX: 0, moveY: 0, fast: false, up: false, sink: false }, none = () => {}, found = { bodies: 0, tried: 0, sides: 0, walled: 0, on: [], under: [], shut: [], over: [] };
  const go = (seconds, wishes, yaw = 0) => { for (let t = 0; t < seconds; t += 1 / 60) player.update(1 / 60, { ...still, ...wishes }, yaw, none); };
  for (const a of campus.areas) if (a.kind === 'pool' || a.kind === 'water') {
    const r = a.rings[0], name = `${a.name ?? a.kind} ${Math.round(r[0])},${Math.round(r[1])}`, xs = r.filter((_, i) => i % 2 === 0), zs = r.filter((_, i) => i % 2), box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], inside = [];
    found.bodies++;
    let sheet = -1e9; for (let i = 0; i < r.length; i += 2) sheet = Math.max(sheet, groundAt(r[i], r[i + 1]));
    for (let x = box[0]; x <= box[2]; x += 4) for (let z = box[1]; z <= box[3]; z += 4) if (inRings(x, z, a.rings)) sheet = Math.max(sheet, groundAt(x, z));
    sheet += 0.05;
    const reach = (x, z) => x > world.x0 + 13 && x < world.x1 - 13 && z > world.z0 + 13 && z < world.z1 - 13, wet = () => inRings(p.x, p.z, a.rings);
    // Water under a roof belongs to a building that nobody can enter.
    const clear = (x, z) => reach(x, z) && inRings(x, z, a.rings) && solids.ceiling(x, z, sheet) === Infinity && solids.floor(x, z, sheet + 90) < sheet + 0.6;
    for (let x = box[0] + 0.4; x < box[2]; x += 0.8) for (let z = box[1] + 0.4; z < box[3]; z += 0.8) if (clear(x, z)) inside.push([x, z]);
    if (!inside.length) { found.walled++; continue; }
    found.tried++;
    const [x, z] = inside[inside.length >> 1];
    for (const [mode, up] of [['foot', 3], ['jetpack', 40], ['skateboard', 1.5], ['scooter', 1.5]]) {
      player.ride(mode); player.teleport(x, z, sheet + up); go(up / 8 + 2, { sink: true });
      for (let i = 0; i < 60; i++) { go(1 / 60, {}); if (!wet()) { found.under.push(`${name} ${mode} thrown out`); break; } if (p.y > sheet - 0.2) { found.on.push(`${name} ${mode} ${(p.y - sheet).toFixed(2)}`); break; } if (p.y + 1.75 < sheet + 0.25) { found.under.push(`${name} ${mode} ${(p.y - sheet).toFixed(2)}`); break; } }
    }
    // Flying over is as free as over land.
    player.ride('jetpack'); if (![0, 1.57, 3.14, 4.71].some((yaw) => { player.teleport(x, z, sheet + 4); go(1, { moveY: 1 }, yaw); return Math.hypot(p.x - x, p.z - z) > 8; })) found.over.push(name);
    player.ride('foot');
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length, l = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); if (l < 1) continue;
      const mx = (r[i] + r[j]) / 2, mz = (r[i + 1] + r[j + 1]) / 2; let nx = (r[j + 1] - r[i + 1]) / l, nz = (r[i] - r[j]) / l; if (inRings(mx + nx * 0.2, mz + nz * 0.2, a.rings)) { nx = -nx; nz = -nz; }
      const from = [1, 0.6, 0.3].map((d) => [mx - nx * d, mz - nz * d]).find(([u, v]) => clear(u, v)); if (!from || !reach(mx + nx, mz + nz)) { found.walled++; continue; }
      // A wall, a fence or another pool behind the side is no way out. Someone half a metre up, as at the top of a jump, tells them from the water's own edge.
      if (campus.areas.some((b) => b !== a && /pool|water/.test(b.kind) && inRings(mx + nx * 0.6, mz + nz * 0.6, b.rings)) || [0, 0.25, 0.5].some((d) => solids.push({ x: mx + nx * d, z: mz + nz * d }, Math.max(sheet, groundAt(mx + nx * d, mz + nz * d)) + 0.2, 0.34))) { found.walled++; continue; }
      found.sides++;
      player.teleport(...from, sheet); go(0.4, {}); const was = wet(); go(3, { moveY: 1 }, Math.atan2(-nx, -nz));
      if (!was || wet() || p.y < groundAt(p.x, p.z) - 0.1) found.shut.push(`${name} side ${i / 2}`);
    }
  }
  return found;
}
/** One line for each thing that should hold. */
export const poolChecks = (f) => [
  ['whoever lands on water drops in, whatever they ride', !f.on.length, `${f.tried} of ${f.bodies} bodies of water, standing on: ${f.on.slice(0, 5).join(' | ') || 'none'}`],
  ['and keeps the head above it', !f.under.length, f.under.slice(0, 5).join(' | ')],
  ['a jetpack flies over water', !f.over.length, f.over.slice(0, 5).join(' | ')],
  ['every open side of every pool is a way out', f.sides > 100 && !f.shut.length, `${f.sides} sides, ${f.walled} behind walls, no way out: ${f.shut.length} ${f.shut.slice(0, 5).join(' | ')}`],
];
