import { ui } from './store';

export type Action = 'forward' | 'back' | 'left' | 'right' | 'run' | 'crouch' | 'jump' | 'interact' | 'flashlight' | 'inventory' | 'reload';

/** Unified input: keyboard + mouse (pointer lock) + touch (virtual controls write here) + gamepad. */
export class Input {
  held = new Set<Action>();
  private edge = new Set<Action>();
  moveX = 0; moveY = 0;           // analog from joystick/gamepad (y = forward)
  lookX = 0; lookY = 0;           // accumulated look delta (radians-ish pixels)
  locked = false;
  dragging = false;               // fallback look: hold the mouse button / touchpad click and drag
  onLockLost: (() => void) | null = null;
  onPause: (() => void) | null = null;
  private el: HTMLElement | null = null;
  enabled = false;
  private padPrev: Record<string, boolean> = {};

  attach(el: HTMLElement) {
    this.el = el;
    window.addEventListener('keydown', this.kd);
    window.addEventListener('keyup', this.ku);
    window.addEventListener('mousemove', this.mm);
    window.addEventListener('mousedown', this.md);
    window.addEventListener('mouseup', () => { this.dragging = false; });
    document.addEventListener('pointerlockchange', this.plc);
    window.addEventListener('blur', () => this.held.clear());
  }

  private actionFor(code: string): Action | null {
    const keys = ui.get().settings.keys;
    for (const a in keys) if (keys[a] === code) return a as Action;
    return null;
  }

  private kd = (e: KeyboardEvent) => {
    if (!this.enabled) return;
    const a = this.actionFor(e.code);
    if (a) {
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (!this.held.has(a)) this.edge.add(a);
      this.held.add(a);
    }
    if (e.code === 'Escape' || e.code === 'KeyP') this.onPause?.();
  };
  private ku = (e: KeyboardEvent) => {
    const a = this.actionFor(e.code);
    if (a) this.held.delete(a);
  };
  private mm = (e: MouseEvent) => {
    if (!this.enabled || ui.get().touch) return;
    // pointer lock gives raw deltas; if the browser refused the lock, dragging still lets you look around
    if (!this.locked && !this.dragging) return;
    this.lookX += e.movementX; this.lookY += e.movementY;
  };
  private md = (e: MouseEvent) => {
    if (!this.enabled || ui.get().touch || ui.get().overlay !== "none") return;
    this.dragging = true;
    if (!this.locked) this.lock();   // a click is a user gesture, so the browser will allow the lock now
    void e;
  };
  private plc = () => {
    const was = this.locked;
    this.locked = document.pointerLockElement === this.el;
    if (was && !this.locked) this.onLockLost?.();
  };

  lock() {
    if (ui.get().touch) return;
    try {
      const p: any = this.el?.requestPointerLock?.();
      if (p && p.catch) p.catch(() => { /* user cancelled */ });
    } catch { /* ignore */ }
  }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); }

  /** Called by touch buttons. */
  press(a: Action) { this.edge.add(a); }
  hold(a: Action, on: boolean) { if (on) { this.held.add(a); } else this.held.delete(a); }
  addLook(dx: number, dy: number) { this.lookX += dx; this.lookY += dy; }

  wasPressed(a: Action): boolean { return this.edge.has(a); }
  clearEdges() { this.edge.clear(); }

  consumeLook(): { x: number; y: number } {
    const r = { x: this.lookX, y: this.lookY }; this.lookX = 0; this.lookY = 0; return r;
  }

  /** Movement vector: x strafe right, y forward. */
  getMove(): { x: number; y: number } {
    let x = this.moveX, y = this.moveY;
    if (this.held.has('forward')) y += 1;
    if (this.held.has('back')) y -= 1;
    if (this.held.has('right')) x += 1;
    if (this.held.has('left')) x -= 1;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  pollGamepad(dt: number) {
    const pads = navigator.getGamepads?.();
    const p = pads && Array.from(pads).find(g => g && g.connected);
    if (!p) return;
    const dz = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
    this.moveX = dz(p.axes[0] || 0); this.moveY = -dz(p.axes[1] || 0);
    this.lookX += dz(p.axes[2] || 0) * 900 * dt; this.lookY += dz(p.axes[3] || 0) * 700 * dt;
    const btn = (i: number) => !!p.buttons[i]?.pressed;
    const map: [number, Action][] = [[0, 'interact'], [1, 'crouch'], [2, 'flashlight'], [3, 'reload'], [5, 'run'], [7, 'run'], [4, 'jump'], [9, 'inventory']];
    for (const [i, a] of map) {
      const down = btn(i); const was = this.padPrev[a + i];
      if (down && !was) { this.edge.add(a); }
      if (a === 'run' || a === 'crouch') { if (down) this.held.add(a); else if (was) this.held.delete(a); }
      this.padPrev[a + i] = down;
    }
    if (btn(8) && !this.padPrev['pause']) this.onPause?.();
    this.padPrev['pause'] = btn(8);
  }
}

export const input = new Input();
