/** Start screen, heads-up display, campus map with travel, passport and help. */
import { handheld } from '../engine/device';
import { drawn, QUALITY, QUALITY_LEVELS, type QualityLevel, saveQuality, setQuality } from '../engine/quality';
import { campus, inRing, ringArea, world } from '../world/campus';
import { type Place, PLACES } from '../world/places';
import { drawPlan, SCALE } from './plan';

const KEY = 'csun_passport';
const el = <T extends HTMLElement>(html: string): T => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as T; };
const clock = (h: number): string => { const m = Math.floor(h * 60) % 1440, H = Math.floor(m / 60); return `${H % 12 || 12}:${String(m % 60).padStart(2, '0')} ${H < 12 ? 'AM' : 'PM'}`; };

export interface Hooks { play(): void; /** Goes to a point, looking at the second one if given. */ travel(x: number, z: number, face?: { x: number; z: number }): void; setHour(h: number): void; quality(): void; pause(open: boolean): void }
export class Ui {
  private readonly start = el(`<section id="start"><h1>CSUN<br>Simulator</h1><p>The whole Northridge campus at full size, built from a laser survey. Walk it, skate it or fly over it.</p>
    <div class="row"><div class="bar" role="progressbar" aria-label="Loading"><i></i></div><span class="step">Unrolling the map</span></div>
    <small>An unofficial student project, not affiliated with or endorsed by California State University, Northridge. Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. Heights: USGS. Aerial colour: USDA NAIP. Built on the engine of <a href="https://github.com/brianzliu/ucsd-simulator" target="_blank" rel="noopener">UCSD Simulator</a>.</small></section>`);
  private readonly hud = el(`<section id="hud"><div id="where"><b></b><span></span></div><canvas id="mini" width="352" height="352" aria-label="Small map"></canvas><div id="prompt"></div><div id="say" role="status"></div><div id="stamp" role="status"></div>
    <div id="keys"><span><kbd>V</kbd>ride</span><span><kbd>E</kbd>talk</span><span><kbd>M</kbd>map</span><span><kbd>H</kbd>help</span></div></section>`);
  private readonly map = el('<section id="map" class="sheet" role="dialog" aria-label="Campus map"><div><div class="plan"><canvas></canvas></div><aside><header><h2>Matador Passport</h2><button class="close">Close</button></header><p></p><ol></ol></aside></div></section>');
  private readonly help = el(`<section id="help" class="sheet" role="dialog" aria-label="Help"><div><header><h2>How to get around</h2><button class="close">Close</button></header><dl>
    <dt><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd></dt><dd>Move. Drag or click the view to look around.</dd><dt><kbd>Shift</kbd></dt><dd>Go faster</dd><dt><kbd>Space</kbd></dt><dd>Jump, or climb with the jetpack</dd><dt><kbd>C</kbd></dt><dd>Sink with the jetpack</dd>
    <dt><kbd>V</kbd></dt><dd>Change ride: feet, skateboard, scooter, jetpack</dd><dt><kbd>E</kbd></dt><dd>Talk to someone</dd><dt><kbd>M</kbd></dt><dd>Map. Click anywhere to go there.</dd><dt><kbd>T</kbd></dt><dd>Skip ahead two hours</dd></dl>
    <label><span>Time of day</span><input type="range" min="0" max="23.9" step="0.1"><b class="hour"></b></label><label><span>Graphics</span><span class="seg"></span></label></div></section>`);
  private plan!: HTMLCanvasElement;
  private readonly found = new Set<string>(this.saved());
  private readonly zones: { name: string; ring: number[] }[] = [];
  private sayFor = 0; private hour = 0;
  /** Stamps still to be shown, and the seconds left for the one on screen. Two places can be reached in the same moment, and each has something to read. */
  private cardFor = 0;
  private readonly cards: { place: Place; count: number }[] = [];
  private view = { x: 110, z: -120, k: 1 };
  private readonly me = { x: 0, z: 0, yaw: 0 };
  open: 'map' | 'help' | null = null;

  constructor(private readonly hooks: Hooks) {
    document.body.append(this.hud, this.map, this.help, this.start);
    for (const s of [this.map, this.help]) { s.querySelector('.close')!.addEventListener('click', () => this.toggle(null)); s.addEventListener('pointerdown', (e) => { if (e.target === s) this.toggle(null); }); }
    this.help.querySelector('input')!.addEventListener('input', (e) => { const h = +(e.target as HTMLInputElement).value; hooks.setHour(h); this.setClock(h); });
    this.quality(this.help.querySelector('.seg')!);
  }
  private saved(): string[] { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
  private quality(box: Element): void {
    for (const level of QUALITY_LEVELS) { const b = el<HTMLButtonElement>(`<button data-q="${level}">${QUALITY[level].label}</button>`); b.addEventListener('click', () => { setQuality(level); saveQuality(level); this.marks(level); this.hooks.quality(); }); box.append(b); }
    this.marks(drawn.level);
  }
  private marks(level: QualityLevel): void { for (const b of document.querySelectorAll<HTMLElement>('[data-q]')) b.setAttribute('aria-pressed', String(b.dataset.q === level)); }
  progress(share: number, step: string): void { this.start.querySelector<HTMLElement>('.bar i')!.style.width = `${share * 100}%`; this.start.querySelector('.step')!.textContent = step; }
  failed(message: string): void { this.start.querySelector('.row')!.textContent = message; }

  ready(): void {
    this.plan = drawPlan();
    for (const b of campus.buildings) if (b.name) this.zones.push({ name: b.name, ring: b.tiers[0].rings[0] });
    for (const a of campus.areas) if (a.name) this.zones.push({ name: a.name, ring: a.rings[0] });
    this.zones.sort((a, b) => Math.abs(ringArea(a.ring)) - Math.abs(ringArea(b.ring)));
    this.start.classList.add('ready');
    const row = this.start.querySelector('.row')!, seg = el('<span class="seg" role="group" aria-label="Graphics"></span>'), go = el<HTMLButtonElement>('<button class="go">Walk onto campus</button>');
    row.replaceChildren(go, seg); this.quality(seg);
    go.addEventListener('click', () => { this.start.classList.add('gone'); this.hud.classList.add('on'); document.body.classList.add('playing'); setTimeout(() => this.start.remove(), 800); this.hooks.play(); });
    go.focus({ preventScroll: true });
    this.wireMap();
  }
  setClock(h: number): void { this.hour = h; this.help.querySelector('.hour')!.textContent = clock(h); if (document.activeElement !== this.help.querySelector('input')) this.help.querySelector('input')!.value = String(h); }

  toggle(which: 'map' | 'help' | null): void {
    this.open = which === this.open ? null : which;
    this.map.classList.toggle('on', this.open === 'map'); this.help.classList.toggle('on', this.open === 'help');
    this.hooks.pause(this.open !== null);
    if (this.open) document.exitPointerLock?.();
    if (this.open === 'map') { this.view.x = Math.max(-300, Math.min(500, this.me.x)); this.view.z = Math.max(-1250, Math.min(300, this.me.z)); this.view.k = 1; this.list(); this.drawMap(); }
    if (this.open) (this.open === 'map' ? this.map : this.help).querySelector<HTMLElement>('.close')!.focus();
  }
  private list(): void {
    this.map.querySelector('aside p')!.textContent = `${this.found.size} of ${PLACES.length} places visited. Click the map or a name to go there. Drag and scroll to look around.`;
    this.map.querySelector('ol')!.replaceChildren(...PLACES.map((p) => {
      const li = el(`<li class="${this.found.has(p.id) ? 'found' : ''}"><button><i></i><span></span></button></li>`);
      li.querySelector('span')!.textContent = p.name;
      li.querySelector('button')!.addEventListener('click', () => this.go(p));
      return li;
    }));
  }
  private go(p: Place): void { this.toggle(null); const [x, z] = p.drop ?? [p.x, p.z + Math.min(8, p.r * 0.6)]; this.hooks.travel(x, z, p); }
  private wireMap(): void {
    const box = this.map.querySelector<HTMLElement>('.plan')!;
    // Where each finger is, or the mouse while its button is down.
    const fingers = new Map<number, [number, number]>();
    let moved = 0;
    const middle = (): { x: number; y: number; apart: number } => { const [a, b = a] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, apart: Math.hypot(a[0] - b[0], a[1] - b[1]) }; };
    const zoom = (by: number): void => { this.view.k = Math.max(0.45, Math.min(5, this.view.k * by)); };
    box.addEventListener('pointerdown', (e) => { if (e.isPrimary) fingers.clear(); if (fingers.size > 1) return; moved = fingers.size ? Infinity : 0; fingers.set(e.pointerId, [e.clientX, e.clientY]); box.setPointerCapture(e.pointerId); });
    box.addEventListener('pointermove', (e) => {
      if (!fingers.has(e.pointerId)) return;
      const was = middle();
      fingers.set(e.pointerId, [e.clientX, e.clientY]);
      const now = middle(), r = box.getBoundingClientRect(), before = this.zoomed(), x = now.x - r.left - r.width / 2, z = now.y - r.top - r.height / 2;
      if (fingers.size > 1) zoom(now.apart / Math.max(1, was.apart));
      // The spot between the fingers stays between them.
      const s = this.zoomed();
      this.view.x += (x - now.x + was.x) / before - x / s; this.view.z += (z - now.y + was.y) / before - z / s;
      moved += Math.abs(now.x - was.x) + Math.abs(now.y - was.y);
      this.drawMap();
    });
    box.addEventListener('pointerup', (e) => {
      if (fingers.delete(e.pointerId) && moved < 6) { const r = box.getBoundingClientRect(), s = this.zoomed(), x = this.view.x + (e.clientX - r.left - r.width / 2) / s, z = this.view.z + (e.clientY - r.top - r.height / 2) / s; if (x > world.x0 + 15 && x < world.x1 - 15 && z > world.z0 + 15 && z < world.z1 - 15) { this.toggle(null); this.hooks.travel(x, z); } }
    });
    box.addEventListener('pointercancel', (e) => fingers.delete(e.pointerId));
    box.addEventListener('wheel', (e) => { e.preventDefault(); zoom(1.15 ** -Math.sign(e.deltaY)); this.drawMap(); }, { passive: false });
    addEventListener('resize', () => { if (this.open === 'map') this.drawMap(); });
  }
  private zoomed(): number { return this.map.querySelector('.plan')!.clientHeight / 800 * this.view.k; }
  private drawMap(): void {
    const canvas = this.map.querySelector('canvas')!, dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight, c = canvas.getContext('2d')!, s = this.zoomed();
    canvas.width = w * dpr; canvas.height = h * dpr;
    c.scale(dpr, dpr); c.fillStyle = '#d9d2c0'; c.fillRect(0, 0, w, h);
    const X = (x: number): number => (x - this.view.x) * s + w / 2, Z = (z: number): number => (z - this.view.z) * s + h / 2;
    c.drawImage(this.plan, X(world.x0), Z(world.z0), this.plan.width / SCALE * s, this.plan.height / SCALE * s);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    const taken: number[][] = [], label = (t: string, x: number, y: number, size: number, colour: string): void => {
      c.font = `600 ${size}px "Radio Canada Big", sans-serif`;
      const l = c.measureText(t).width / 2 + 3;
      if (x + l < 0 || x - l > w || taken.some((b) => x - l < b[2] && x + l > b[0] && y - size < b[3] && y + size > b[1])) return;
      taken.push([x - l, y - size * 0.7, x + l, y + size * 0.7]);
      c.lineWidth = 3.5; c.strokeStyle = 'rgba(246,241,231,.92)'; c.strokeText(t, x, y); c.fillStyle = colour; c.fillText(t, x, y);
    };
    for (const p of PLACES) { c.beginPath(); c.arc(X(p.x), Z(p.z), 6, 0, 7); c.fillStyle = this.found.has(p.id) ? '#c8102e' : '#fff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#c8102e'; c.stroke(); }
    c.save(); c.translate(X(this.me.x), Z(this.me.z)); c.rotate(Math.PI - this.me.yaw); c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fillStyle = '#1b1614'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke(); c.restore();
    for (const p of PLACES) label(p.name, X(p.x), Z(p.z) + 16, 13, '#8f0c21');
    if (s > 0.8) for (const z of [...this.zones].reverse()) if (Math.abs(ringArea(z.ring)) * s * s > 900 && z.name.length > 2) { let x = 0, y = 0; for (let i = 0; i < z.ring.length; i += 2) { x += z.ring[i]; y += z.ring[i + 1]; } label(z.name, X(x / z.ring.length * 2), Z(y / z.ring.length * 2), 11, '#3d322a'); }
  }

  say(text: string): void { const s = this.hud.querySelector<HTMLElement>('#say')!; s.textContent = text; s.style.display = 'block'; this.sayFor = 6; }
  /** Called a few times a second. */
  update(dt: number, x: number, y: number, z: number, yaw: number, view: number, mode: string, someone: boolean): void {
    Object.assign(this.me, { x, z, yaw });
    const here = this.zones.find((a) => inRing(x, z, a.ring)), within = PLACES.filter((p) => Math.hypot(p.x - x, p.z - z) < p.r), near = within.find((p) => !this.found.has(p.id)) ?? within[0];
    this.hud.querySelector('#where b')!.textContent = here?.name ?? near?.name ?? this.street(x, z);
    this.hud.querySelector('#where span')!.textContent = `${clock(this.hour)}  ·  ${mode}  ·  ${this.found.size}/${PLACES.length} places`;
    this.sayFor -= dt;
    const say = this.hud.querySelector<HTMLElement>('#say')!, prompt = this.hud.querySelector<HTMLElement>('#prompt')!;
    if (this.sayFor <= 0) say.style.display = 'none';
    prompt.style.display = someone && this.sayFor <= 0 && !handheld ? 'block' : 'none';
    if (someone && !prompt.firstChild) prompt.innerHTML = '<kbd>E</kbd> Talk';
    if (near && !this.found.has(near.id) && y < 90) this.stamp(near);
    this.cardFor -= dt;
    if (this.cardFor <= (this.cards.length ? 4 : 0)) { const next = this.cards.shift(); if (next) { this.card(next); this.cardFor = 8.5; } else this.hud.querySelector('#stamp')!.classList.remove('on'); }
    const c = this.hud.querySelector<HTMLCanvasElement>('#mini')!.getContext('2d')!, k = 1.15;
    c.save(); c.clearRect(0, 0, 352, 352); c.translate(176, 176); c.rotate(view); c.scale(k * 2 / SCALE, k * 2 / SCALE); c.drawImage(this.plan, -(x - world.x0) * SCALE, -(z - world.z0) * SCALE);
    for (const p of PLACES) { c.beginPath(); c.arc((p.x - x) * SCALE, (p.z - z) * SCALE, 6.5, 0, 7); c.fillStyle = this.found.has(p.id) ? '#c8102e' : '#fff'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#c8102e'; c.stroke(); }
    c.restore(); c.save(); c.translate(176, 176); c.rotate(Math.PI - yaw + view); c.beginPath(); c.moveTo(0, -20); c.lineTo(14, 15); c.lineTo(0, 7); c.lineTo(-14, 15); c.closePath(); c.fillStyle = '#1b1614'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#fff'; c.stroke(); c.restore();
  }
  private street(x: number, z: number): string {
    let best = 'CSUN', d = 26;
    for (const r of campus.roads) if (r.name) for (let i = 2; i < r.p.length; i += 2) { const ex = r.p[i] - r.p[i - 2], ez = r.p[i + 1] - r.p[i - 1], t = Math.max(0, Math.min(1, ((x - r.p[i - 2]) * ex + (z - r.p[i - 1]) * ez) / (ex * ex + ez * ez || 1))), l = Math.hypot(x - r.p[i - 2] - ex * t, z - r.p[i - 1] - ez * t); if (l < d) { d = l; best = r.name; } }
    return best;
  }
  private stamp(p: Place): void {
    // Another tab may have stamped places since this one was opened.
    for (const id of this.saved()) this.found.add(id);
    this.found.add(p.id);
    try { localStorage.setItem(KEY, JSON.stringify([...this.found])); } catch { /* Kept until the page closes. */ }
    this.cards.push({ place: p, count: this.found.size });
  }
  private card({ place: p, count }: { place: Place; count: number }): void {
    const s = this.hud.querySelector<HTMLElement>('#stamp')!, b = document.createElement('b'), n = document.createElement('div'), c = document.createElement('span');
    b.textContent = p.name; n.textContent = p.note; c.textContent = count === PLACES.length ? 'Every place found. You know this campus.' : `Stamped: ${count} of ${PLACES.length}`;
    s.replaceChildren(b, n, c); s.classList.add('on');
  }
}
