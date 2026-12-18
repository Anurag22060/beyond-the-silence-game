import * as THREE from 'three';
import { Collision } from './collision';
import { buildCaretaker, buildChild, buildHollow, buildWatcher, M, Rig } from './models';
import type { WP, HideSpot } from './types';
import type { Door } from './builder';
import { audio, Emitter } from './audio';

// =====================================================================
//  Navigation: waypoint graph with LOS-based edges + A*
// =====================================================================
export class Nav {
  adj = new Map<string, { id: string; cost: number; link: boolean }[]>();
  byId = new Map<string, WP>();
  constructor(public nodes: WP[], links: [string, string][], private col: Collision) {
    for (const n of nodes) { this.byId.set(n.id, n); this.adj.set(n.id, []); }
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j];
      if (a.area !== b.area) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      if (d > 15) continue;
      if (this.clear(a.x, a.z, b.x, b.z)) { this.adj.get(a.id)!.push({ id: b.id, cost: d, link: false }); this.adj.get(b.id)!.push({ id: a.id, cost: d, link: false }); }
    }
    for (const [a, b] of links) {
      this.adj.get(a)?.push({ id: b, cost: 6, link: true }); this.adj.get(b)?.push({ id: a, cost: 6, link: true });
    }
  }
  /** Line clear for an agent ~0.35 radius (three parallel rays), ignoring doors (they open for the enemy). */
  clear(ax: number, az: number, bx: number, bz: number): boolean {
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1; const px = -dz / l * 0.3, pz = dx / l * 0.3;
    return !this.col.blocked(ax, az, bx, bz, true) && !this.col.blocked(ax + px, az + pz, bx + px, bz + pz, true) && !this.col.blocked(ax - px, az - pz, bx - px, bz - pz, true);
  }
  nearest(x: number, z: number, enabled: (n: WP) => boolean, needLOS: boolean): WP | null {
    let best: WP | null = null, bd = 1e9, bestAny: WP | null = null, bdAny = 1e9;
    for (const n of this.nodes) {
      if (!enabled(n)) continue;
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bdAny) { bdAny = d; bestAny = n; }
      if (needLOS && d < bd && this.clear(x, z, n.x, n.z)) { bd = d; best = n; }
    }
    return best ?? bestAny;
  }
  path(from: string, to: string, enabled: (n: WP) => boolean): string[] {
    if (from === to) return [from];
    const dist = new Map<string, number>(), prev = new Map<string, string>(), open = new Set<string>([from]);
    dist.set(from, 0);
    const goal = this.byId.get(to)!;
    while (open.size) {
      let cur = '', bf = 1e9;
      for (const id of open) {
        const n = this.byId.get(id)!; const f = dist.get(id)! + Math.hypot(n.x - goal.x, n.z - goal.z) * 0.5;
        if (f < bf) { bf = f; cur = id; }
      }
      if (cur === to) break;
      open.delete(cur);
      for (const e of this.adj.get(cur) ?? []) {
        const n = this.byId.get(e.id)!; if (!enabled(n)) continue;
        const nd = dist.get(cur)! + e.cost;
        if (nd < (dist.get(e.id) ?? 1e9)) { dist.set(e.id, nd); prev.set(e.id, cur); open.add(e.id); }
      }
    }
    if (!prev.has(to)) return [from];
    const out = [to]; let c = to;
    while (prev.has(c)) { c = prev.get(c)!; out.unshift(c); }
    return out;
  }
}

// =====================================================================
//  The Caretaker
// =====================================================================
export type CState = 'dormant' | 'idle' | 'patrol' | 'investigate' | 'chase' | 'search' | 'lose' | 'attack';

export interface PlayerView {
  x: number; z: number; crouch: boolean; running: boolean; hidden: boolean; hideId: string | null; flashlight: boolean; light: number; moving: boolean;
}

interface RoutePt { x: number; z: number; tp?: { x: number; z: number } }

export class Caretaker {
  rig: Rig;
  light: THREE.PointLight;
  pos = new THREE.Vector3(); yaw = 0;
  state: CState = 'dormant';
  awareness = 0;
  route: RoutePt[] = [];
  lastKnown = { x: 0, z: 0 };
  sawHide: string | null = null;
  private timer = 0; private replan = 0; private loseTimer = 0; private stride = 0; private doorPause = 0;
  private searchTime = 0; private visited: string[] = [];
  private presence: Emitter | null = null;
  private checking: { spot: HideSpot; t: number } | null = null;
  private checkedSpots = new Set<string>();
  private vanishTimer = 40 + Math.random() * 30;
  private speed = 0;
  onCaught: (() => void) | null = null;
  onStateChange: ((s: CState, prev: CState) => void) | null = null;
  attackT = 0;
  /** Set by the game: cellar nodes become walkable once the power is on. */
  enabledNode: (n: WP) => boolean = () => true;
  speeds = { patrol: 1.45, investigate: 2.2, chase: 3.5, search: 1.9 };
  /** Chapter 2: the Hollow is this same agent with a different body, no eyes and a long memory for sound. */
  blind = false;
  private presenceHz = 82;
  setHollow(m: M) {
    this.scene.remove(this.rig.root);
    this.rig = buildHollow(m); this.rig.root.visible = this.state !== 'dormant';
    this.rig.parts.hip.add(this.light); this.light.color.setHex(0x9fb4c8); this.light.position.set(0, 0.6, 0.3);
    this.scene.add(this.rig.root);
    this.blind = true; this.presenceHz = 54; this.speeds = { patrol: 1.2, investigate: 2.4, chase: 4.0, search: 1.7 };
  }

  constructor(private nav: Nav, private col: Collision, private doors: Door[], private hideSpots: HideSpot[], m: M, private scene: THREE.Scene) {
    this.rig = buildCaretaker(m);
    this.rig.root.visible = false;
    this.light = new THREE.PointLight(0xffb060, 0, 9, 1.6); this.light.position.set(-0.45, 0.9, 0.3);
    this.rig.parts.hip.add(this.light);
    scene.add(this.rig.root);
  }

  spawn(nodeId: string) {
    const n = this.nav.byId.get(nodeId)!;
    this.pos.set(n.x, 0, n.z); this.rig.root.visible = true; this.light.intensity = 5;
    this.setState('idle'); this.timer = 2;
    if (audio.ready) this.presence = audio.presenceLoop([n.x, 1.2, n.z], this.presenceHz, 0.12);
  }
  despawn() {
    this.rig.root.visible = false; this.state = 'dormant'; this.presence?.stop(); this.presence = null; this.light.intensity = 0;
  }
  get active() { return this.state !== 'dormant'; }

  private setState(s: CState) {
    if (s === this.state) return;
    const prev = this.state; this.state = s; this.onStateChange?.(s, prev);
  }

  private hereNode(): WP | null { return this.nav.nearest(this.pos.x, this.pos.z, this.enabledNode, true); }

  planTo(x: number, z: number) {
    this.route = [];
    const ax = (v: number) => (v > 150 ? 2 : v > 80 ? 1 : 0);
    if (ax(this.pos.x) === ax(x) && this.nav.clear(this.pos.x, this.pos.z, x, z)) { this.route.push({ x, z }); return; }
    const a = this.nav.nearest(this.pos.x, this.pos.z, this.enabledNode, true);
    if (!a) { this.route.push({ x, z }); return; }
    // pick the closest node that can see the target AND is actually reachable from here
    const cands = this.nav.nodes.filter(n => this.enabledNode(n) && this.nav.clear(x, z, n.x, n.z)).sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z)).slice(0, 5);
    let ids: string[] = [];
    for (const c of cands) { const pth = this.nav.path(a.id, c.id, this.enabledNode); if (pth[pth.length - 1] === c.id) { ids = pth; break; } }
    if (!ids.length) { const b = this.nav.nearest(x, z, this.enabledNode, false); ids = b ? this.nav.path(a.id, b.id, this.enabledNode) : [a.id]; }
    for (let i = 0; i < ids.length; i++) {
      const n = this.nav.byId.get(ids[i])!;
      const next = ids[i + 1] ? this.nav.byId.get(ids[i + 1])! : null;
      if (next && next.area !== n.area) this.route.push({ x: n.x, z: n.z, tp: { x: next.x, z: next.z } });
      else this.route.push({ x: n.x, z: n.z });
    }
    this.route.push({ x, z });
  }

  hearNoise(x: number, z: number, radius: number) {
    if (!this.active || this.state === 'chase' || this.state === 'attack') return;
    const d = Math.hypot(x - this.pos.x, z - this.pos.z);
    const wallFactor = this.col.blocked(this.pos.x, this.pos.z, x, z, true) ? 0.6 : 1;
    if (d > radius * wallFactor) return;
    this.lastKnown = { x, z };
    this.awareness = Math.min(0.9, this.awareness + 0.35);
    if (this.state === 'investigate' || this.state === 'search' || this.state === 'patrol' || this.state === 'idle') {
      this.setState('investigate'); this.planTo(x, z); this.timer = 0; this.checking = null;
    }
  }

  alertTo(x: number, z: number) { this.lastKnown = { x, z }; this.setState('investigate'); this.planTo(x, z); this.speeds.investigate = 3.0; }

  canSee(p: PlayerView): boolean {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z; const d = Math.hypot(dx, dz);
    if (d > 16 || this.col.blocked(this.pos.x, this.pos.z, p.x, p.z, false)) return false;
    return true;
  }

  update(dt: number, p: PlayerView, t: number) {
    if (this.state === 'dormant') return;
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z; const dist = Math.hypot(dx, dz) || 0.001;
    this.col; // collision used in movement
    // ---------------- perception ----------------
    const los = !this.col.blocked(this.pos.x, this.pos.z, p.x, p.z, false);
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw);
    const cosA = (dx * fx + dz * fz) / dist;
    let range = 9.5 * (p.crouch ? 0.55 : 1) * (p.hidden ? 0.16 : 1) * (0.5 + 0.5 * p.light) * (p.flashlight ? 1.2 : 1) * (p.running ? 1.15 : 1);
    if (this.state === 'chase') range *= 1.4;
    // blind: it hunts by sound. Distance at which it 'hears' you depends on how loud you are being.
    const near = dist < (this.blind ? (p.hidden ? 0.7 : p.moving ? (p.crouch ? 1.8 : p.running ? 7 : 3.6) : 1.3) : (p.hidden ? 0.9 : 2.1)) && los;
    if (this.blind) range = 1;
    const inCone = cosA > (this.state === 'chase' ? -0.2 : 0.35);
    const seen = los && (near || (inCone && dist < range));
    if (seen) this.awareness = Math.min(1, this.awareness + dt * 0.75 * (0.45 + 2.4 * (1 - Math.min(1, dist / range))) * (near ? 3 : 1));
    else this.awareness = Math.max(0, this.awareness - dt * 0.3);
    if (this.state !== 'chase' && this.state !== 'attack' && this.awareness >= 1) {
      this.lastKnown = { x: p.x, z: p.z }; this.loseTimer = 0; this.checking = null;
      this.speeds.investigate = 2.2;
      this.setState('chase'); this.planTo(p.x, p.z); this.replan = 0.3;
    }

    // ---------------- state logic ----------------
    this.speed = 0;
    switch (this.state) {
      case 'idle': {
        this.timer -= dt; this.rig.parts.head.rotation.y = Math.sin(t * 0.9) * 0.7;
        if (this.timer <= 0) { this.pickPatrol(); this.setState('patrol'); }
        break;
      }
      case 'patrol': {
        this.speed = this.speeds.patrol; this.follow(dt);
        this.vanishTimer -= dt;
        if (!this.route.length) { this.setState('idle'); this.timer = 1.2 + Math.random() * 2.5; }
        if (this.vanishTimer <= 0 && !los && dist > 14) { this.vanishTimer = 45 + Math.random() * 40; this.relocate(p); }
        break;
      }
      case 'investigate': {
        this.speed = this.speeds.investigate; this.follow(dt);
        if (!this.route.length) {
          this.timer += dt; this.rig.parts.head.rotation.y = Math.sin(t * 1.4) * 0.9;
          if (this.timer > 3) { this.beginSearch(this.lastKnown.x, this.lastKnown.z, 12); }
        }
        break;
      }
      case 'chase': {
        this.speed = this.speeds.chase;
        if (p.hidden && this.sawHide && p.hideId === this.sawHide) {
          const spot = this.hideSpots.find(h => h.id === this.sawHide)!;
          if (Math.hypot(spot.pos.x - this.pos.x, spot.pos.z - this.pos.z) < 1.5) { this.catchPlayer(); break; }
          if (!this.route.length || this.replan <= 0) { this.planTo(spot.pos.x, spot.pos.z); this.replan = 0.5; }
        } else if (seen) {
          this.lastKnown = { x: p.x, z: p.z }; this.loseTimer = 0;
          this.replan -= dt;
          if (dist < 1.2 && !p.hidden) { this.catchPlayer(); break; }
          if (los && dist < 12) this.route = [{ x: p.x, z: p.z }];
          else if (this.replan <= 0) { this.planTo(p.x, p.z); this.replan = 0.35; }
        } else {
          this.loseTimer += dt;
          if (!this.route.length) this.route = [{ x: this.lastKnown.x, z: this.lastKnown.z }];
          if (this.loseTimer > (p.hidden ? 1.2 : 3.2) && (!this.route.length || this.loseTimer > 8 || p.hidden)) { this.setState('lose'); this.timer = 1.4; audio.growl([this.pos.x, 1.2, this.pos.z], 0.35); }
        }
        this.follow(dt);
        break;
      }
      case 'lose': {
        this.timer -= dt; this.rig.parts.head.rotation.y = Math.sin(t * 2.4) * 1.0;
        if (this.timer <= 0) this.beginSearch(this.lastKnown.x, this.lastKnown.z, 14);
        break;
      }
      case 'search': {
        this.searchTime -= dt;
        if (this.checking) {
          // opening a hiding place
          this.checking.t -= dt; this.rig.parts.head.rotation.y = 0;
          if (this.checking.t <= 0) {
            const sp = this.checking.spot; this.checking = null;
            if (p.hidden && p.hideId === sp.id) { this.catchPlayer(); break; }
          }
        } else {
          this.speed = this.speeds.search; this.follow(dt);
          if (!this.route.length) {
            this.timer -= dt; this.rig.parts.head.rotation.y = Math.sin(t * 1.7) * 0.9;
            if (this.timer <= 0) this.nextSearchStep();
          }
          // maybe check a nearby hiding place
          for (const h of this.hideSpots) {
            if (this.checkedSpots.has(h.id)) continue;
            if (Math.hypot(h.pos.x - this.pos.x, h.pos.z - this.pos.z) < 2.6) {
              this.checkedSpots.add(h.id);
              const willCheck = (p.hidden && p.hideId === h.id) ? Math.random() < 0.5 : Math.random() < 0.45;
              if (willCheck) { this.checking = { spot: h, t: 2.2 }; this.route = []; audio.doorCreak([h.pos.x, 1, h.pos.z], false); this.yaw = Math.atan2(h.pos.x - this.pos.x, h.pos.z - this.pos.z); }
              break;
            }
          }
        }
        if (this.searchTime <= 0 && !this.checking) { this.awareness = 0; this.sawHide = null; this.pickPatrol(); this.setState('patrol'); }
        break;
      }
      case 'attack': {
        this.attackT += dt;
        this.yaw = Math.atan2(dx, dz);
        this.rig.animate(dt, 0, 1);
        if (this.attackT > 0.9) { this.onCaught?.(); this.attackT = -999; }
        break;
      }
    }

    // ---------------- audio / visuals ----------------
    this.rig.root.position.copy(this.pos);
    this.rig.root.rotation.y = this.yaw;
    this.rig.animate(dt, this.speed, this.state === 'chase' ? 1 : this.state === 'attack' ? 1 : 0);
    this.light.intensity = (4.2 + Math.sin(t * 9 + 2) * 0.6 + Math.sin(t * 23) * 0.4) * (this.state === 'chase' ? 1.3 : 1);
    if (this.speed > 0.2) {
      this.stride += dt * this.speed * 0.85;
      if (this.stride > 1) {
        this.stride = 0;
        const pd = dist; if (pd < 32) audio.footstep((this.pos.x > 80 && this.pos.x < 150) || this.pos.x > 250 ? 'tile' : 'wood', Math.min(1, 14 / (pd + 4)), [this.pos.x, 0.1, this.pos.z], true);
      }
    }
    this.presence?.setPos(this.pos.x, 1.2, this.pos.z);
    this.presence?.gain.gain.setTargetAtTime(this.state === 'chase' ? 0.3 : 0.12, audio.ctx.currentTime, 0.3);
  }

  private catchPlayer() {
    if (this.state === 'attack') return;
    this.setState('attack'); this.attackT = 0; this.route = [];
    audio.growl([this.pos.x, 1.2, this.pos.z], 1);
  }

  private beginSearch(x: number, z: number, radius: number) {
    this.setState('search'); this.searchTime = 16 + Math.random() * 8; this.timer = 0;
    this.checkedSpots.clear(); this.searchCenter = { x, z, r: radius };
    this.nextSearchStep();
  }
  private searchCenter = { x: 0, z: 0, r: 12 };
  private nextSearchStep() {
    const c = this.searchCenter;
    const cands = this.nav.nodes.filter(n => this.enabledNode(n) && Math.hypot(n.x - c.x, n.z - c.z) < c.r && !n.id.startsWith('d') && n.id !== 'stairTop');
    const n = cands[Math.floor(Math.random() * cands.length)];
    if (n) this.planTo(n.x, n.z);
    this.timer = 1.5 + Math.random() * 1.5;
  }
  private pickPatrol() {
    const rooms = this.nav.nodes.filter(n => this.enabledNode(n) && (n.area === 'house' || n.area === 'upper' || n.area === 'facility') && !n.id.startsWith('d') && !n.id.startsWith('u_d') && n.id !== 'stairTop' && n.id !== 'kStairIn' && !this.visited.includes(n.id));
    if (!rooms.length) this.visited = [];
    const pool = rooms.length ? rooms : this.nav.nodes.filter(n => n.area === 'house' && !n.id.startsWith('d'));
    const n = pool[Math.floor(Math.random() * pool.length)];
    this.visited.push(n.id); if (this.visited.length > 8) this.visited.shift();
    this.planTo(n.x, n.z);
  }
  private relocate(p: PlayerView) {
    const far = this.nav.nodes.filter(n => n.area === 'house' && !n.id.startsWith('d') && Math.hypot(n.x - p.x, n.z - p.z) > 16 && !this.col.blocked(n.x, n.z, p.x, p.z, false));
    const n = far[Math.floor(Math.random() * far.length)];
    if (n) { this.pos.set(n.x, 0, n.z); this.pickPatrol(); }
  }

  private follow(dt: number) {
    if (this.doorPause > 0) { this.doorPause -= dt; this.speed = 0; return; }
    const tgt = this.route[0]; if (!tgt) return;
    // open any closed door close ahead
    for (const d of this.doors) {
      if (!d.open && Math.hypot(d.pos.x - this.pos.x, d.pos.z - this.pos.z) < 1.7) {
        const toD = (d.pos.x - this.pos.x) * (tgt.x - this.pos.x) + (d.pos.z - this.pos.z) * (tgt.z - this.pos.z);
        if (toD > -0.5) { d.set(true, true); this.doorPause = 0.55; return; }
      }
    }
    const dx = tgt.x - this.pos.x, dz = tgt.z - this.pos.z; const dist = Math.hypot(dx, dz);
    if (dist < 0.45) {
      if (tgt.tp) { this.pos.set(tgt.tp.x, 0, tgt.tp.z); audio.footstep('tile', 1, [tgt.tp.x, 0.1, tgt.tp.z], true); }
      this.route.shift(); return;
    }
    const step = Math.min(dist, this.speed * dt);
    const nx = this.pos.x + (dx / dist) * step, nz = this.pos.z + (dz / dist) * step;
    const r = this.col.resolve(nx, nz, 0.4, true);
    this.pos.x = r.x; this.pos.z = r.z;
    const want = Math.atan2(dx, dz);
    let da = want - this.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    this.yaw += da * Math.min(1, dt * (this.state === 'chase' ? 9 : 5));
    // stuck guard
    this.stuck += dt; if (step > 0.001 && Math.hypot(r.x - nx, r.z - nz) < 0.02) this.stuck = 0;
    if (this.stuck > 3) { this.stuck = 0; this.route.shift(); }
  }
  private stuck = 0;
}

// =====================================================================
//  The Watcher
// =====================================================================
export type WMode = 'stand' | 'stalk' | 'window';

export class Watcher {
  rig: Rig; active = false; mode: WMode = 'stand';
  pos = new THREE.Vector3(); yaw = 0;
  private opacity = 0; private seen = 0; private life = 0; private dead = false; private target = 0;
  onStrike: (() => void) | null = null;
  onVanish: ((why: string) => void) | null = null;
  hops = 0; ignoreLOS = false;
  constructor(scene: THREE.Scene) { this.rig = buildWatcher(); this.rig.root.visible = false; scene.add(this.rig.root); }

  show(x: number, z: number, mode: WMode, life = 60) {
    this.pos.set(x, 0, z); this.mode = mode; this.active = true; this.dead = false; this.opacity = 0; this.target = 1; this.seen = 0; this.life = life;
    this.rig.root.visible = true; this.rig.root.position.copy(this.pos); this.rig.setOpacity(0);
  }
  vanish(why = 'gone', quiet = false) {
    if (!this.active) return;
    this.dead = true; this.target = 0; if (!quiet) audio.whisper([this.pos.x, 1.6, this.pos.z], 0.1);
    this.onVanish?.(why);
  }
  /** px/pz player pos; yawP camera yaw; flashlightOn */
  update(dt: number, px: number, pz: number, yawP: number, flashOn: boolean, col: Collision, t: number) {
    if (!this.active) return;
    this.opacity += (this.target - this.opacity) * Math.min(1, dt * (this.dead ? 5 : 3));
    this.rig.setOpacity(Math.max(0, Math.min(1, this.opacity)));
    if (this.dead && this.opacity < 0.03) { this.active = false; this.rig.root.visible = false; return; }
    const dx = px - this.pos.x, dz = pz - this.pos.z; const dist = Math.hypot(dx, dz) || 0.01;
    this.life -= dt; if (this.life <= 0 && !this.dead) this.vanish('timeout', true);
    // is the player looking at it?
    const fx = -Math.sin(yawP), fz = -Math.cos(yawP);
    const cosL = (-dx * fx - dz * fz) / dist;  // direction player->watcher vs facing
    const looking = cosL > 0.86 && (this.ignoreLOS || !col.blocked(px, pz, this.pos.x, this.pos.z, true));
    const desiredYaw = Math.atan2(dx, dz);
    if (this.mode !== 'window' || dist < 14) { let da = desiredYaw - this.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; this.yaw += da * Math.min(1, dt * 4); }
    if (this.mode === 'window') this.yaw = this.yawFixed ?? this.yaw;
    this.rig.animate(dt, 0);
    this.rig.root.rotation.y = this.yaw;
    if (looking) this.seen += dt; else this.seen = Math.max(0, this.seen - dt * 0.5);
    if (this.dead) return;
    if (this.mode === 'stand') {
      if (this.seen > 2.3 || dist < 8) this.vanish('seen');
    } else if (this.mode === 'window') {
      if (this.seen > 1.4 || dist < 3.2) this.vanish('seen');
    } else if (this.mode === 'stalk') {
      if (!looking) {
        // advance only while unobserved
        const sp = 2.8 + this.hops * 0.5;
        const nx = this.pos.x + (dx / dist) * sp * dt, nz = this.pos.z + (dz / dist) * sp * dt;
        this.pos.x = nx; this.pos.z = nz;
        this.rig.root.position.y = Math.sin(t * 7) * 0.02;
      } else if (flashOn && dist < 15 && cosL > 0.93) {
        this.seen += dt * 1.5; // light hurts it
        if (this.seen > 1.6) { this.vanish('light'); }
      } else if (this.seen > 5.5) this.vanish('seen');
      this.rig.root.position.x = this.pos.x; this.rig.root.position.z = this.pos.z;
      if (dist < 2.3 && !this.dead) { this.onStrike?.(); this.hops++; this.vanish('strike', true); }
    }
    if (this.mode !== 'stalk') { this.rig.root.position.set(this.pos.x, 0, this.pos.z); }
  }
  yawFixed: number | null = null;
  get dist2(): number { return 0; }
}

// =====================================================================
//  Lily, the Lost Child
// =====================================================================
export type CMode = 'stand' | 'run' | 'point' | 'scare' | 'stay';

export class LostChild {
  rig: Rig; active = false; mode: CMode = 'stand';
  pos = new THREE.Vector3(); yaw = 0;
  private opacity = 0; private target = 1; private seen = 0; private life = 0; private dead = false;
  private run = { x: 0, z: 0 };
  private pointYaw = 0; private hum: number | null = null; private glitch = 0;
  constructor(m: M, scene: THREE.Scene) { this.rig = buildChild(m); this.rig.root.visible = false; scene.add(this.rig.root); }

  show(x: number, z: number, mode: CMode, o: { life?: number; toX?: number; toZ?: number; pointToX?: number; pointToZ?: number; hum?: boolean; instant?: boolean } = {}) {
    this.pos.set(x, 0, z); this.mode = mode; this.active = true; this.dead = false; this.opacity = o.instant ? 1 : 0; this.target = 1; this.seen = 0; this.life = o.life ?? 9;
    this.rig.root.visible = true; this.rig.root.position.copy(this.pos); this.rig.setOpacity(o.instant ? 1 : 0);
    if (mode === 'run') { this.run = { x: o.toX ?? x, z: o.toZ ?? z }; }
    if (mode === 'point') this.pointYaw = Math.atan2((o.pointToX ?? x) - x, (o.pointToZ ?? z) - z);
    this.rig.parts.armR.rotation.x = 0;
    if (o.hum) audio.musicBox([x, 1, z], 10, 0.25, 0.1);
    this.glitch = 0;
  }
  vanish() { if (!this.active) return; this.dead = true; this.target = 0; }
  update(dt: number, px: number, pz: number, yawP: number, col: Collision, t: number) {
    if (!this.active) return;
    this.opacity += (this.target - this.opacity) * Math.min(1, dt * (this.dead ? 7 : 4));
    // creepy flicker
    this.glitch -= dt; const flick = this.glitch > 0 ? (Math.random() < 0.5 ? 0.2 : 1) : 1;
    if (Math.random() < dt * 0.4) this.glitch = 0.25;
    this.rig.setOpacity(Math.max(0, Math.min(1, this.opacity)) * flick);
    if (this.dead && this.opacity < 0.04) { this.active = false; this.rig.root.visible = false; return; }
    const dx = px - this.pos.x, dz = pz - this.pos.z; const dist = Math.hypot(dx, dz) || 0.01;
    this.life -= dt; if (this.life <= 0 && !this.dead) this.vanish();
    const fx = -Math.sin(yawP), fz = -Math.cos(yawP);
    const cosL = (-dx * fx - dz * fz) / dist;
    const looking = cosL > 0.9 && !col.blocked(px, pz, this.pos.x, this.pos.z, true);
    let speed = 0;
    if (this.mode === 'run') {
      const rx = this.run.x - this.pos.x, rz = this.run.z - this.pos.z, rd = Math.hypot(rx, rz);
      if (rd < 0.6) this.vanish(); else { speed = 5.5; this.pos.x += (rx / rd) * speed * dt; this.pos.z += (rz / rd) * speed * dt; this.yaw = Math.atan2(rx, rz); }
    } else if (this.mode === 'stand') {
      let da = Math.atan2(dx, dz) - this.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; this.yaw += da * Math.min(1, dt * 3);
      if (looking) this.seen += dt; else this.seen = Math.max(0, this.seen - dt * 0.3);
      if (this.seen > 1.6 || dist < 2.4) this.vanish();
    } else if (this.mode === 'point') {
      let da = this.pointYaw - this.yaw; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2; this.yaw += da * Math.min(1, dt * 3);
      this.rig.parts.armR.rotation.x = -Math.PI / 2 + 0.1;
      // head looks back at the player
      let hd = Math.atan2(dx, dz) - this.yaw; while (hd > Math.PI) hd -= Math.PI * 2; while (hd < -Math.PI) hd += Math.PI * 2;
      this.rig.parts.head.rotation.y = Math.max(-1.3, Math.min(1.3, hd));
      if (looking) this.seen += dt; else this.seen = Math.max(0, this.seen - dt * 0.3);
      if (this.seen > 2.6 || dist < 2.2) this.vanish();
    } else if (this.mode === 'scare' || this.mode === 'stay') {
      this.yaw = Math.atan2(dx, dz);
    }
    this.rig.animate(dt, speed > 0 ? 1 : 0);
    this.rig.root.position.set(this.pos.x, 0, this.pos.z);
    this.rig.root.rotation.y = this.yaw;
    if (this.mode !== 'point' && speed === 0) this.rig.parts.head.rotation.y = 0;
    void t;
  }
}
