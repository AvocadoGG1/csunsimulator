import * as THREE from 'three';
import { onDownload } from './engine/download';
import { HazeCulling } from './engine/hazeCulling';
import { computeTimeOfDayLighting, LightingRig } from './engine/lighting';
import { drawn, loadQuality, setQuality } from './engine/quality';
import { CampusRenderer } from './engine/renderer';
import { createSkyDome } from './engine/skyShader';
import { preloadVehicleTextures } from './engine/vehicleMaterials';
import { FollowCamera } from './game/camera';
import { Crowd } from './game/crowd';
import { Input } from './game/input';
import { MODES, Player } from './game/player';
import { preloadPeople } from './people/assets';
import { Ui } from './ui/ui';
import { buildBuildings } from './world/buildings';
import { groundAt, loadCampus } from './world/campus';
import { buildParkedCars, Traffic } from './world/cars';
import { facadeUniforms } from './world/facade';
import { createGround, createMountains } from './world/ground';
import { updateGrounds } from './world/grounds';
import { buildLandmarks, lampUniform } from './world/landmarks';
import { buildLibrary } from './world/library';
import { updateSculptures } from './world/sculptures';
import { buildSurfaces, waterTime } from './world/surfaces';
import { buildTrees, Grass, loadTrees } from './world/trees';

const RIDE = { foot: 'On foot', skateboard: 'Skateboard', scooter: 'Scooter', jetpack: 'Jetpack' };
const query = new URLSearchParams(location.search);
setQuality(loadQuality());

const app = document.getElementById('app')!, scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.12, 6000);
let hour = Number(query.get('hour') ?? 14.5), player: Player, follow: FollowCamera, playing = false;
const renderer = new CampusRenderer(app, scene, camera), input = new Input(renderer.domElement);
const ui = new Ui({
  play: () => { playing = input.playing = true; follow.yaw = 0; follow.pitch = 0.1; follow.snap(); },
  travel: (x, z, face) => {
    player.teleport(x, z);
    const p = player.position;
    if (face && Math.hypot(face.x - p.x, face.z - p.z) > 2) { follow.yaw = Math.atan2(p.x - face.x, p.z - face.z); player.yaw = follow.yaw + Math.PI; }
    follow.pitch = 0.12; follow.snap();
  },
  setHour: (h) => { hour = h; },
  quality: () => renderer.applyQuality(),
  pause: (open) => { input.playing = playing && !open; input.down.clear(); },
});

// A phone may be turned while the campus is still loading.
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

async function begin(): Promise<void> {
  // Draws nothing yet, but builds the shaders of the smoothing and the glow while the files arrive.
  renderer.render(0);
  onDownload((done, total) => ui.progress(0.55 * done / total, 'Unrolling the map'));
  await Promise.all([loadCampus(), preloadPeople(), loadTrees(), preloadVehicleTextures(), document.fonts.load('700 20px "Radio Canada Big"').catch(() => null)]);
  const root = new THREE.Group(), rig = new LightingRig(scene);
  const step = async (share: number, what: string, job: () => THREE.Object3D): Promise<void> => {
    ui.progress(share, what);
    await new Promise((r) => setTimeout(r, 16));
    const part = job();
    root.add(part);
    renderer.prepare(part, scene, camera);
  };
  await step(0.6, 'Levelling the ground', () => createGround(renderer.webglRenderer.capabilities.getMaxAnisotropy()));
  await step(0.66, 'Raising 2,000 buildings', buildBuildings);
  await step(0.72, 'Setting the library columns', buildLibrary);
  await step(0.76, 'Painting crosswalks', buildSurfaces);
  await step(0.8, 'Planting 13,000 trees', buildTrees);
  await step(0.86, 'Filling the parking lots', buildParkedCars);
  await step(0.9, 'Polishing the matador', buildLandmarks);
  scene.add(root);
  const grass = new Grass(), traffic = new Traffic(), mountains = createMountains(), sky = createSkyDome();
  scene.add(grass.mesh, traffic.group, mountains.mesh, sky.mesh);
  ui.progress(0.95, 'Waking the students');
  await new Promise((r) => setTimeout(r, 16));
  const crowd = new Crowd();
  player = new Player(); follow = new FollowCamera(camera);
  scene.add(crowd.group, player.group);
  player.teleport(0, 30, undefined, Math.PI);
  const haze = new HazeCulling(root);
  renderer.enableAdaptiveQuality();

  let look = query.get('look')?.split(',').map(Number);
  let last = performance.now(), tick = 0;
  const advance = (now: number): number => {
    // The first frame may be stamped before the clock was read, and a step back in time breaks the poses.
    const real = Math.max(0, now - last) / 1000, dt = Math.min(0.05, real);
    last = now;
    if (!ui.open && playing) hour = (hour + dt / 120) % 24;
    waterTime.value += dt; updateSculptures(waterTime.value); updateGrounds(waterTime.value);
    if (playing) player.update(dt, input, follow.yaw, (at, y) => traffic.bump(at, y));
    else player.person.update(dt, player.position.x, player.position.y, player.position.z, player.yaw, groundAt);
    if (look) { camera.position.set(look[0], look[1], look[2]); camera.lookAt(look[3], look[4], look[5]); }
    else if (playing) follow.update(dt, input, player);
    else { const a = now * 0.00004 + 0.35; camera.position.set(Math.sin(a) * 62, 17, 38 + Math.cos(a) * 20); camera.lookAt(0, 8.5, -30); }
    camera.updateMatrixWorld();
    const centre = look || !playing ? camera.position : player.position;
    crowd.update(dt, centre); traffic.update(dt, player.position);
    grass.update(centre.x, centre.z, drawn.quality.grass);
    const light = computeTimeOfDayLighting(hour), metres = renderer.viewMeters();
    rig.update(light, centre, metres);
    sky.update(light, camera.position); renderer.setTimeOfDayLighting(light);
    const night = THREE.MathUtils.smoothstep(light.windowEmissiveIntensity, 0.4, 0.92);
    facadeUniforms.uGlow.value = night; lampUniform.value = night;
    mountains.mesh.position.set(camera.position.x, 0, camera.position.z); mountains.update(rig.fog.color, night);
    haze.update(camera, rig.fog.far);
    renderer.updateAdaptiveQuality(real);
    return dt;
  };
  const frame = (now: number): void => {
    renderer.render(advance(now));
    if (now - tick > 90) { ui.setClock(hour); if (playing) ui.update((now - tick) / 1000, player.position.x, player.position.y - groundAt(player.position.x, player.position.z), player.position.z, player.yaw, follow.yaw, RIDE[player.mode], crowd.nearest(player.position) !== null); tick = now; }
    requestAnimationFrame(frame);
  };
  input.onKey = (code) => {
    if (!playing) return;
    if (code === 'KeyM') ui.toggle('map');
    else if (code === 'KeyH') ui.toggle('help');
    else if (code === 'Escape' && ui.open) ui.toggle(null);
    else if (code === 'KeyT') hour = (hour + 2) % 24;
    else if (ui.open) return;
    else if (code === 'KeyV') player.ride(MODES[(MODES.indexOf(player.mode) + 1) % MODES.length]);
    else if (/^Digit[1-4]$/.test(code)) player.ride(MODES[+code[5] - 1]);
    else if (code === 'KeyE') { const w = crowd.nearest(player.position); if (w) ui.say(crowd.talk(w)); }
  };
  // Everything stands where the first picture shows it. What the steps above did not ask for is asked for now.
  // That picture also sends the campus to the graphics card. It should not fall on the first steps of the player.
  const dt = advance(performance.now());
  renderer.prepare(scene, scene, camera);
  await renderer.prepared();
  renderer.render(dt);
  last = performance.now();
  requestAnimationFrame(frame);
  ui.progress(1, 'Ready');
  ui.ready();
  // For the checks in tools/ and for the curious.
  Object.assign(window, { sim: { player, follow, renderer, input, traffic, crowd, ui, scene, setHour: (h: number) => { hour = h; }, look: (v?: number[]) => { look = v; } } });
}
begin().catch((error) => { console.error(error); ui.failed('The campus could not be loaded. Reload the page to try again.'); });
