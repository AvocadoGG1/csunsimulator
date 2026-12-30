/** Keyboard, mouse and touch as one set of wishes. */
import { handheld } from '../engine/device';

export class Input {
  readonly down = new Set<string>();
  /** Stick of a phone, right and forward. */
  readonly stick = { x: 0, y: 0 };
  lookX = 0; lookY = 0; zoom = 0;
  touchUp = false; touchDown = false;
  /** False while a menu is open. */
  playing = false;
  onKey: (code: string) => void = () => {};

  constructor(canvas: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement && e.target.type !== 'range') return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && this.playing) e.preventDefault();
      if (!e.repeat && !e.ctrlKey && !e.metaKey) this.onKey(e.code);
      // A Mac does not tell when a key is let go while Cmd is down, so none is held then.
      if (!e.metaKey) this.down.add(e.code);
    });
    addEventListener('keyup', (e) => { if (e.key === 'Meta') this.down.clear(); else this.down.delete(e.code); });
    addEventListener('blur', () => this.down.clear());
    let dragging = -1, px = 0, py = 0;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.playing) return;
      if (e.pointerType === 'mouse') { void (canvas.requestPointerLock?.() as unknown as Promise<void> | undefined)?.catch?.(() => {}); }
      if (dragging < 0) { dragging = e.pointerId; px = e.clientX; py = e.clientY; }
    });
    addEventListener('pointermove', (e) => {
      if (!this.playing) return;
      if (document.pointerLockElement === canvas) { this.lookX += e.movementX; this.lookY += e.movementY; }
      else if (e.pointerId === dragging) { const k = e.pointerType === 'mouse' ? 1 : 1.9; this.lookX += (e.clientX - px) * k; this.lookY += (e.clientY - py) * k; px = e.clientX; py = e.clientY; }
    });
    const drop = (e: PointerEvent): void => { if (e.pointerId === dragging) dragging = -1; };
    addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
    canvas.addEventListener('wheel', (e) => { if (this.playing) this.zoom += Math.sign(e.deltaY); e.preventDefault(); }, { passive: false });
    if (handheld) this.touch();
  }

  private touch(): void {
    const pad = document.createElement('div'); pad.id = 'stick'; pad.innerHTML = '<i></i>';
    const keys = document.createElement('div'); keys.id = 'touch';
    keys.innerHTML = '<button data-k="KeyE">Talk</button><button data-k="KeyV">Ride</button><button data-k="KeyM">Map</button><button data-k="KeyH">Help</button><button data-h="down">Down</button><button data-h="up">Jump</button>';
    document.body.append(pad, keys);
    const knob = pad.firstElementChild as HTMLElement;
    let id = -1;
    const move = (e: PointerEvent): void => { const r = pad.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1, l = Math.max(1, Math.hypot(x, y)); this.stick.x = x / l; this.stick.y = -y / l; knob.style.transform = `translate(${x / l * 38}px, ${y / l * 38}px)`; };
    pad.addEventListener('pointerdown', (e) => { if (id >= 0) return; id = e.pointerId; pad.setPointerCapture(id); move(e); });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) move(e); });
    const end = (e: PointerEvent): void => { if (e.pointerId !== id) return; id = -1; this.stick.x = this.stick.y = 0; knob.style.transform = ''; };
    pad.addEventListener('pointerup', end); pad.addEventListener('pointercancel', end);
    for (const b of keys.querySelectorAll('button')) {
      if (b.dataset.k) b.addEventListener('click', () => this.onKey(b.dataset.k!));
      else { const set = (on: boolean): void => { if (b.dataset.h === 'up') this.touchUp = on; else this.touchDown = on; }; b.addEventListener('pointerdown', () => set(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => set(false)); }
    }
  }
  get moveX(): number { return this.playing ? (this.held('KeyD', 'ArrowRight') ? 1 : 0) - (this.held('KeyA', 'ArrowLeft') ? 1 : 0) + this.stick.x : 0; }
  get moveY(): number { return this.playing ? (this.held('KeyW', 'ArrowUp') ? 1 : 0) - (this.held('KeyS', 'ArrowDown') ? 1 : 0) + this.stick.y : 0; }
  get fast(): boolean { return this.playing && (this.held('ShiftLeft', 'ShiftRight') || Math.hypot(this.stick.x, this.stick.y) > 0.97); }
  get up(): boolean { return this.playing && (this.held('Space') || this.touchUp); }
  get sink(): boolean { return this.playing && (this.held('KeyC') || this.touchDown); }
  private held(...codes: string[]): boolean { return codes.some((c) => this.down.has(c)); }
}
