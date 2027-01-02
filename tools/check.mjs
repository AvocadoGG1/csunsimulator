/** Walks, jumps and flies through the campus without a browser, and checks what earlier went wrong: node tools/check.mjs. */
import { poolChecks, tryPools } from './pools.mjs';
import { buildWorld } from './world.mjs';

const { load, campus: { campus, groundAt, inRings, world }, solids, close } = await buildWorld();
const { Player } = await load('game/player'), { Crowd } = await load('game/crowd'), { PLACES } = await load('world/places'), { Traffic } = await load('world/cars'), { ducks, ROCKS, updateGrounds } = await load('world/grounds'), { setQuality, QUALITY } = await load('engine/quality');
let bad = 0;
const check = (name, ok, detail = '') => { console.log(ok ? 'ok  ' : 'FAIL', name, detail); if (!ok) bad++; };
const player = new Player(), { position: p, velocity: v } = player;
/** Plays some seconds, and tells the longest step to the side, the highest speed and how far the head went into a ceiling. */
function play(seconds, wishes, { mode = player.mode, dt = 1 / 60, yaw = 0 } = {}) {
  if (mode !== player.mode) player.ride(mode);
  const from = p.clone(), most = { step: 0, speed: 0, away: 0, sane: true };
  for (let t = 0; t < seconds; t += dt) {
    const { x, z } = p;
    player.update(dt, { moveX: 0, moveY: 0, fast: false, up: false, sink: false, ...(typeof wishes === 'function' ? wishes(t) : wishes) }, yaw, () => {});
    most.step = Math.max(most.step, Math.hypot(p.x - x, p.z - z)); most.speed = Math.max(most.speed, Math.hypot(v.x, v.z));
    most.sane &&= [...p.toArray(), ...v.toArray()].every(Number.isFinite);
  }
  most.away = Math.hypot(p.x - from.x, p.z - from.z);
  return most;
}
const tell = (m) => `step ${m.step.toFixed(2)} m, ${m.speed.toFixed(1)} m/s, ${m.away.toFixed(1)} m away`;

// Low ceilings stop a head and leave the body where it is.
for (const [name, mode, x, z, y] of [['a jump under the terrace', 'foot', 46, -35], ['a jetpack under the terrace', 'jetpack', -22, -40], ['a jetpack at 102, 264', 'jetpack', 102, 264], ['a jetpack in the portico', 'jetpack', -10, -44, 5.2], ['a jump under a carport', 'foot', -543, -1092]]) {
  player.teleport(x, z, y ?? solids.floor(x, z, groundAt(x, z))); player.ride(mode);
  const m = play(2.5, { up: true }), roof = solids.ceiling(p.x, p.z, p.y);
  check(name, m.sane && m.step < 0.1 && m.speed < 1 && p.y + 1.75 <= roof + 1e-6, `${tell(m)}, head ${(roof - p.y - 1.75).toFixed(2)} m below the ceiling`);
}
let stuck = 0, flung = 0, tried = 0;
for (let x = -58; x < 60; x += 4) for (let z = -48; z < -19; z += 4) {
  const at = { x, z };
  if (solids.push(at, groundAt(x, z), 0.34)) continue;
  for (const [a, b] of [[1, 0], [0, -1]]) {
    tried++; player.teleport(x, z, groundAt(x, z));
    const m = play(1, (t) => ({ moveX: a, moveY: b, fast: true, up: t % 0.5 < 0.1 }), { mode: 'foot' });
    if (m.step > 0.6 || m.speed > 7.1 || !m.sane) flung++;
    player.teleport(p.x, p.z, p.y);
    if (Math.max(...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([c, d]) => { const at = p.clone(), way = play(0.3, { moveX: c, moveY: d }).away; player.teleport(at.x, at.z, at.y); return way; })) < 0.2) stuck++;
  }
}
check('running and jumping all over the walk below the terrace', !flung && !stuck, `${tried} runs, ${flung} flung, ${stuck} stuck`);

// The map puts people down on their feet, in the open.
player.ride('foot'); player.teleport(8, -16);
check('a map click on the library stair', Math.abs(p.y - 4.53) < 0.1, `feet at ${p.y.toFixed(2)}`);
let buried = 0;
for (let x = -14; x <= 14; x += 1.5) for (let z = -17; z <= -6; z += 1) { player.teleport(x, z); if (p.y < solids.stand(p.x, p.z) - 0.01 || play(0.2, {}).away > 0.5 || p.y < solids.stand(p.x, p.z) - 0.2) buried++; }
check('nobody arrives inside the stair', !buried, `${buried} do`);
/** Whether someone at a spot can get 30 m away, jumping over what a jump clears. */
function out(x, z) {
  const seen = new Set(['0,0']), next = [[0, 0]];
  const free = (X, Z) => [0, 0.6, 1].some((up) => !solids.push({ x: X, z: Z }, solids.stand(X, Z) + up, 0.3));
  while (next.length) {
    const [i, j] = next.pop();
    if (Math.hypot(i, j) > 60) return true;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) if (!seen.has(`${a},${b}`)) { seen.add(`${a},${b}`); if (free(x + a / 2, z + b / 2)) next.push([a, b]); }
  }
  return false;
}
let shut = [], slowest = 0, clicks = 0;
for (const [x, z] of [[-296, 190], [-256, 190], [-181, -200], [-130, -206], [-36, 344], [3, 190], [2, 226], [297, 207], [480, -400]]) { const o = solids.open(x, z); if (!out(o.x, o.z)) shut.push([x, z]); }
for (let x = -300; x < 560; x += 24) for (let z = -460; z < 460; z += 24) { const t = performance.now(), o = solids.open(x, z); slowest = Math.max(slowest, performance.now() - t); clicks++; if (!out(o.x, o.z)) shut.push([x, z]); }
check('every map click has a way out', !shut.length, `${clicks} clicks, shut in: ${shut.join(' | ') || 'none'}, slowest ${slowest.toFixed(0)} ms`);
let beyond = 0, back = 0;
for (const [x, z] of [[784, -1880], [-824, -1502], [-824, -809], [-194, -2024], [112, -2024], [770, -748]]) { player.ride('foot'); player.teleport(x, z); const a = p.clone(); play(0.1, {}); back = Math.max(back, p.distanceTo(a)); if (a.x < world.x0 + 12 || a.x > world.x1 - 12 || a.z < world.z0 + 12 || a.z > world.z1 - 12) beyond++; }
check('a map click at the edge of the map lands inside it', !beyond && back < 0.1, `${beyond} beyond the border, moved back ${back.toFixed(1)} m`);
const missed = PLACES.filter((q) => { const [x, z] = q.drop ?? [q.x, q.z + Math.min(8, q.r * 0.6)]; player.teleport(x, z); return Math.hypot(p.x - x, p.z - z) > 0.01 || Math.hypot(p.x - q.x, p.z - q.z) > q.r || !out(p.x, p.z); });
check(`all ${PLACES.length} map stops`, PLACES.length === 20 && !missed.length, missed.map((q) => q.id).join());

// Stairs and walls.
player.teleport(3, 6); play(5, { moveY: 1, fast: true });
check('climbs the library stair', p.y > 5 && p.y < 5.6 && p.z < -17, `y ${p.y.toFixed(2)} z ${p.z.toFixed(1)}`);
play(5, { moveY: 1, fast: true }); check('library glass stops you', p.z > -45.2 && p.z < -44, `z ${p.z.toFixed(1)}`);
play(9, { moveY: -1, fast: true }); check('comes down again', p.z > 5 && p.y < 0.6, `y ${p.y.toFixed(2)} z ${p.z.toFixed(1)}`);
player.teleport(3, 6); play(2.5, { moveY: 1, fast: true }, { mode: 'scooter', dt: 0.05 });
check('a scooter climbs it at 20 frames a second', p.y > 5, `y ${p.y.toFixed(2)} z ${p.z.toFixed(1)}`);
player.ride('foot'); player.teleport(4, -21, groundAt(4, -21)); play(3, { moveY: -1 });
check('the back of the stair is solid', p.z < -17.5 && p.y < 1, `z ${p.z.toFixed(1)}`);
player.teleport(247, -82); play(2.9, { moveY: 1 }); check('climbs to the balcony of Plaza del Sol', p.y - groundAt(247, -88) > 3.4, `${(p.y - groundAt(247, -88)).toFixed(2)} m up`);
player.teleport(98.5, 151); play(1.2, { moveY: 1 }); check('climbs the steps of Live Oak Hall', p.y - groundAt(96, 149) > 0.6, `${(p.y - groundAt(96, 149)).toFixed(2)} m up`);
player.teleport(0, 30);
check('frames of no length', play(0.5, { moveY: 1, fast: true }).sane && (() => { let sane = true, touched = 0; for (let z = -44.6; z > -45.4; z -= 0.1) { player.teleport(3, z, 5.2); if (solids.push({ x: 3, z }, 5.2, 0.34)) touched++; player.update(0, { moveX: 0, moveY: 1, fast: true, up: false, sink: false }, 0, () => {}); sane &&= [...p.toArray(), ...v.toArray()].every(Number.isFinite); } return sane && touched > 2; })());
let seed = 7; const chance = () => (seed = seed * 16807 % 2147483647) / 2147483647, wild = { step: 0, speed: 0, sane: true };
for (let n = 0; n < 60; n++) {
  player.teleport(chance() * 800 - 280, chance() * 800 - 420); let a = 0, up = true, next = 0;
  const m = play(5, (t) => { if (t >= next) { next += 0.6; a = chance() * 6.3; up = chance() < 0.6; } return { moveX: Math.cos(a), moveY: Math.sin(a), up, sink: !up }; }, { mode: 'jetpack', dt: 1 / 30 });
  wild.step = Math.max(wild.step, m.step); wild.speed = Math.max(wild.speed, m.speed); wild.sane &&= m.sane;
}
check('60 wild flights stay below full speed', wild.sane && wild.speed <= 20.01 && wild.step < 1.5, `step ${wild.step.toFixed(2)} m, ${wild.speed.toFixed(1)} m/s`);

// Cars push whoever stands in their way, and nobody who flies above them.
{
  const traffic = new Traffic(); p.set(0, 500, 0); for (let i = 0; i < 120; i++) traffic.update(1 / 60, p);
  const car = traffic.cars.find((c) => c.v > 5), moved = (mode, up) => {
    player.ride(mode); player.teleport(car.x + 0.3, car.z + 0.3, groundAt(car.x, car.z) + up); const { x, z } = p;
    player.update(1 / 60, { moveX: 0, moveY: 0, fast: false, up: false, sink: false }, 0, (at, y) => traffic.bump(at, y)); return Math.hypot(p.x - x, p.z - z);
  };
  const high = moved('jetpack', 60), low = moved('foot', 0);
  check('a car pushes people on the street, not a jetpack 60 m up', high < 0.01 && low > 0.3, `${high.toFixed(2)} m up there, ${low.toFixed(2)} m on the street`);
}

// Pools.
for (const line of poolChecks(tryPools({ player, campus, groundAt, inRings, world, solids }))) check(...line);
player.ride('foot'); player.teleport(-201.5, -45.3, groundAt(-201.5, -45.3) + 4); play(2, {}); const stone = p.y - groundAt(-201.5, -45.3); play(3, { moveY: -1 });
check('the fountain is waded on its stone, and left again', Math.abs(stone - 1.02) < 0.03 && p.y - groundAt(p.x, p.z) < 0.1, `${stone.toFixed(2)} m up, then ${(p.y - groundAt(p.x, p.z)).toFixed(2)} m`);

// Ducks.
const pond = campus.areas.find((a) => a.name === 'Duck Pond').rings;
let ashore = 0, bumped = 0;
for (let t = 0; t < 40; t += 0.1) { updateGrounds(t); for (const { group: { position: d } } of ducks) { for (let k = 0; k < 8; k++) if (!inRings(d.x + Math.cos(k * 0.785) * 0.3, d.z + Math.sin(k * 0.785) * 0.3, pond)) { ashore++; break; } if (ROCKS.some(([x, z, r]) => Math.hypot(d.x - x, d.z - z) < r + 0.25)) bumped++; } }
check(`${ducks.length} ducks keep to the water`, ducks.length === 6 && !ashore && !bumped, `ashore ${ashore}, in a boulder ${bumped}`);

// The crowd.
const crowd = new Crowd(), sizes = [];
p.set(0, 0, 0);
for (const level of ['balanced', 'light', 'full', 'light']) { setQuality(level); for (let i = 0; i < 20; i++) crowd.update(1 / 60, p); sizes.push(crowd.walkers.length === QUALITY[level].crowd && crowd.group.children.length - crowd.batches.length === crowd.walkers.filter((w) => w.body).length); }
check('the crowd follows the Graphics setting', sizes.every(Boolean), sizes.join());
setQuality('full'); let under = 0, climbed = 0;
for (let i = 0; i < 900; i++) { crowd.update(1 / 30, p); for (const w of crowd.walkers) if (w.edge >= 0) { if (w.y < solids.stand(w.x, w.z) - 0.8) under++; if (w.y > 4 && Math.abs(w.x) < 15 && w.z < -6 && w.z > -40) climbed++; } }
check('students climb the stair and none is inside it', !under && climbed, `${under} inside, ${climbed} on it`);

await close();
console.log(bad ? `${bad} checks failed` : 'all checks passed'); process.exit(bad ? 1 : 0);
