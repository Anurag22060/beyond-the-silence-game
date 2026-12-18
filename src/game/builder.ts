import * as THREE from 'three';
import { Collision, Box } from './collision';
import { boxGeo, bx, cyl, mesh, M } from './models';
import type { GameAPI, HideSpot, Interactable, Lamp, WP, Zone } from './types';
import { ITEMS } from './data';
import { audio } from './audio';

export interface Opening { c: number; w: number; y0: number; y1: number; kind: 'door' | 'arch' | 'window' }

export class Door {
  pivot = new THREE.Group();
  box: Box;
  open = false;
  angle = 0; target = 0;
  locked: string | null;     // key item id, 'story' or null
  pos: THREE.Vector3;
  id: string;
  slam = 0;
  creakCooldown = 0;
  constructor(public B: Builder, id: string, public hx: number, public hz: number, public axis: 'x' | 'z', public dir: 1 | -1,
    public width: number, public swing: 1 | -1, locked: string | null = null, mat?: THREE.Material, public hint = '') {
    this.id = id; this.locked = locked && !B.G.flags['unlocked:' + id] ? locked : null;
    const m = mat ?? B.M.woodDark;
    const panel = bx(width, 2.28, 0.06, m, (width / 2) * dir, 1.14, 0, 1.5);
    this.pivot.add(panel);
    const knob = mesh(new THREE.SphereGeometry(0.035, 8, 6), B.M.metal, (width - 0.12) * dir, 1.0, 0.06, false);
    const knob2 = knob.clone(); knob2.position.z = -0.06;
    this.pivot.add(knob, knob2);
    this.pivot.userData.keep = true;
    this.pivot.position.set(hx, 0, hz);
    this.pivot.rotation.y = axis === 'z' ? -Math.PI / 2 : 0;
    const x0 = axis === 'x' ? Math.min(hx, hx + dir * width) : hx - 0.05, x1 = axis === 'x' ? Math.max(hx, hx + dir * width) : hx + 0.05;
    const z0 = axis === 'z' ? Math.min(hz, hz + dir * width) : hz - 0.05, z1 = axis === 'z' ? Math.max(hz, hz + dir * width) : hz + 0.05;
    this.box = B.col.add(x0, z0, x1, z1, true);
    this.pos = new THREE.Vector3(axis === 'x' ? hx + dir * width * 0.5 : hx, 1.1, axis === 'z' ? hz + dir * width * 0.5 : hz);
    B.group.add(this.pivot);
    B.doors.push(this);
    B.interactables.push({
      id: 'door:' + id, pos: this.pos, range: 2.6, box: this.box,
      label: () => (this.locked ? 'Locked' : this.open ? 'Close door' : 'Open door'),
      use: () => this.playerUse(),
    });
  }

  playerUse() {
    if (this.locked) {
      if (this.locked !== 'story' && this.B.G.has(this.locked)) {
        this.locked = null; this.B.G.flags['unlocked:' + this.id] = true;
        audio.click(); this.B.G.toast('Unlocked.');
        this.B.G.event('unlock', this.id);
        this.set(true, false);
      } else {
        audio.rattle([this.pos.x, 1, this.pos.z]);
        this.B.G.noise(this.pos.x, this.pos.z, 4);
        this.B.G.event('locked', this.id);
      }
      return;
    }
    this.set(!this.open, false);
    this.B.G.noise(this.pos.x, this.pos.z, this.open ? 7 : 8);
  }

  /** Programmatic open/close (enemy or paranormal). */
  set(open: boolean, byEnemy: boolean, slam = false) {
    if (this.open === open) return;
    this.open = open;
    this.box.active = !open;
    this.target = open ? this.swing * Math.PI * 0.46 : 0;
    const p: [number, number, number] = [this.pos.x, 1.2, this.pos.z];
    if (open) { if (this.creakCooldown <= 0) { audio.doorCreak(p, !byEnemy); this.creakCooldown = 2; } }
    else audio.doorThud(p, slam);
    if (slam) this.slam = 1;
  }
  update(dt: number) {
    this.creakCooldown -= dt;
    const k = this.slam > 0 ? 18 : 4.5;
    this.angle += (this.target - this.angle) * Math.min(1, dt * k);
    this.slam = Math.max(0, this.slam - dt * 2);
    this.pivot.rotation.y = (this.axis === 'z' ? -Math.PI / 2 : 0) + this.angle;
  }
}

export class Builder {
  group = new THREE.Group();
  col = new Collision();
  interactables: Interactable[] = [];
  doors: Door[] = [];
  hideSpots: HideSpot[] = [];
  lamps: Lamp[] = [];
  waypoints: WP[] = [];
  links: [string, string][] = [];
  zones: Zone[] = [];
  updaters: ((dt: number, t: number) => void)[] = [];
  named: Record<string, any> = {};
  bookMats?: THREE.MeshStandardMaterial[];
  constructor(public G: GameAPI, public M: M) { }

  add<T extends THREE.Object3D>(o: T): T { this.group.add(o); return o; }

  // ---------- planes ----------
  plane(x0: number, z0: number, x1: number, z1: number, y: number, mat: THREE.Material, ts = 3, faceDown = false): THREE.Mesh {
    const w = x1 - x0, d = z1 - z0;
    const g = new THREE.PlaneGeometry(w, d);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / ts, uv.getY(i) * d / ts);
    const m = new THREE.Mesh(g, mat);
    m.rotation.x = faceDown ? Math.PI / 2 : -Math.PI / 2;
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.receiveShadow = true;
    this.group.add(m);
    return m;
  }

  // ---------- walls ----------
  wall(axis: 'x' | 'z', fixed: number, a: number, b: number, th: number, H: number, matPos: THREE.Material, matNeg: THREE.Material,
    openings: Opening[] = [], opts: { collide?: boolean; ts?: number; trim?: THREE.Material } = {}) {
    const collide = opts.collide ?? true;
    const trim = opts.trim ?? this.M.plaster;
    const ts = opts.ts ?? 2.5;
    const ops = [...openings].sort((p, q) => p.c - q.c);
    const piece = (s0: number, s1: number, y0: number, y1: number, doCol: boolean) => {
      if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return;
      const len = s1 - s0, h = y1 - y0, mid = (s0 + s1) / 2, ym = (y0 + y1) / 2;
      const mats = [trim, trim, trim, trim, trim, trim];
      let m: THREE.Mesh;
      if (axis === 'x') { mats[4] = matPos; mats[5] = matNeg; m = new THREE.Mesh(boxGeo(len, h, th, ts), mats); m.position.set(mid, ym, fixed); }
      else { mats[0] = matPos; mats[1] = matNeg; m = new THREE.Mesh(boxGeo(th, h, len, ts), mats); m.position.set(fixed, ym, mid); }
      m.castShadow = true; m.receiveShadow = true;
      this.group.add(m);
      if (doCol && collide) {
        if (axis === 'x') this.col.add(s0, fixed - th / 2, s1, fixed + th / 2);
        else this.col.add(fixed - th / 2, s0, fixed + th / 2, s1);
      }
    };
    let cur = a;
    for (const o of ops) {
      const o0 = o.c - o.w / 2, o1 = o.c + o.w / 2;
      piece(cur, o0, 0, H, true);
      if (o.y0 > 0) piece(o0, o1, 0, o.y0, true);
      piece(o0, o1, o.y1, H, false);
      if (o.kind === 'window') {
        if (collide) { if (axis === 'x') this.col.add(o0, fixed - th / 2, o1, fixed + th / 2); else this.col.add(fixed - th / 2, o0, fixed + th / 2, o1); }
        const gl = new THREE.Mesh(new THREE.PlaneGeometry(o.w, o.y1 - o.y0), this.M.glass);
        const cy = (o.y0 + o.y1) / 2;
        if (axis === 'x') gl.position.set(o.c, cy, fixed); else { gl.position.set(fixed, cy, o.c); gl.rotation.y = Math.PI / 2; }
        this.group.add(gl);
        // frame
        const fm = this.M.woodDark;
        const hz = (axis === 'x');
        const fr = (w: number, h: number, dx: number, dy: number) => {
          const f = bx(hz ? w : 0.08, h, hz ? 0.08 : w, fm, hz ? o.c + dx : fixed, cy + dy, hz ? fixed : o.c + dx, 1, false); this.group.add(f);
        };
        fr(o.w, 0.06, 0, 0); fr(0.05, o.y1 - o.y0, 0, 0);
        fr(o.w, 0.07, 0, (o.y1 - o.y0) / 2); fr(o.w, 0.07, 0, -(o.y1 - o.y0) / 2);
      }
      cur = o1;
    }
    piece(cur, b, 0, H, true);
  }

  // ---------- lamps ----------
  lamp(id: string, x: number, y: number, z: number, o: { color?: number; intensity?: number; distance?: number; on?: boolean; kind?: 'table' | 'hang' | 'candle' | 'fire' | 'bulb' | 'none'; needsPower?: boolean; outdoor?: boolean; flicker?: number }): Lamp {
    const color = o.color ?? 0xffb067;
    const on = G_flag(this.G, 'lamp:' + id, o.on ?? true);
    const mat = new THREE.MeshStandardMaterial({ color: 0x241a10, emissive: color, emissiveIntensity: 0, roughness: 0.6 });
    const kind = o.kind ?? 'table';
    if (kind === 'table') {
      this.add(cyl(0.07, 0.1, 0.05, this.M.metal, x, y - 0.3, z, 8, false));
      this.add(cyl(0.015, 0.015, 0.25, this.M.metal, x, y - 0.17, z, 6, false));
      this.add(mesh(new THREE.CylinderGeometry(0.1, 0.18, 0.24, 10, 1, true), mat, x, y, z, false));
      (mat as any).side = THREE.DoubleSide;
    } else if (kind === 'hang') {
      this.add(cyl(0.012, 0.012, 0.6, this.M.metal, x, y + 0.35, z, 4, false));
      this.add(mesh(new THREE.SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.7), mat, x, y, z, false));
    } else if (kind === 'candle') {
      this.add(cyl(0.025, 0.03, 0.2, this.M.paper, x, y - 0.1, z, 6, false));
      this.add(mesh(new THREE.SphereGeometry(0.03, 6, 6), mat, x, y + 0.03, z, false));
    } else if (kind === 'bulb') {
      this.add(cyl(0.01, 0.01, 0.3, this.M.metal, x, y + 0.15, z, 4, false));
      this.add(mesh(new THREE.SphereGeometry(0.07, 8, 8), mat, x, y, z, false));
    } else if (kind === 'fire') {
      { const fp = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.6), mat); fp.position.set(x - 0.02, y + 0.1, z); fp.rotation.y = Math.PI / 2; this.add(fp); }
    }
    const lamp: Lamp = { id, pos: new THREE.Vector3(x, y, z), color, intensity: o.intensity ?? 8, distance: o.distance ?? 10, on, level: on ? 1 : 0,
      flicker: o.flicker ?? 0, glitch: 0, mats: [mat], needsPower: o.needsPower ?? false, outdoor: o.outdoor ?? false };
    this.lamps.push(lamp);
    return lamp;
  }

  // ---------- interactables ----------
  pickup(id: string, itemId: string, pos: THREE.Vector3, obj: THREE.Object3D | null, qty = 1, onTaken?: () => void): Interactable | null {
    if (this.G.flags['picked:' + id]) { return null; }
    if (obj) { obj.userData.keep = true; if (!obj.parent) this.group.add(obj); }
    const it: Interactable = {
      id, pos, range: 2.2,
      label: () => `Take ${ITEMS[itemId].name}${qty > 1 ? ' ×' + qty : ''}`,
      use: () => {
        if (this.G.give(itemId, qty)) {
          this.G.flags['picked:' + id] = true;
          if (obj) obj.visible = false;
          this.interactables.splice(this.interactables.indexOf(it), 1);
          audio.pickup(); this.G.event('pickup', itemId, id);
          onTaken?.();
        } else this.G.toast('Your pockets are full.');
      },
    };
    this.interactables.push(it);
    return it;
  }

  readable(id: string, docId: string, pos: THREE.Vector3, label = 'Read', onRead?: () => void, obj?: THREE.Object3D) {
    this.interactables.push({
      id, pos, range: 2.2, label: () => label,
      use: () => { audio.paper(); this.G.readDoc(docId); onRead?.(); if (obj) { /* stays */ } },
    });
  }

  /** A drawer/cupboard: first use opens it and grants contents. */
  container(id: string, pos: THREE.Vector3, slide: THREE.Object3D | null, slideAxis: 'x' | 'z', slideAmt: number, o: { item?: string; qty?: number; doc?: string; label?: string; emptyMsg?: string; onOpen?: () => void; item2?: string }) {
    if (slide) slide.userData.keep = true;
    const base = slide ? slide.position.clone() : new THREE.Vector3();
    const apply = () => { if (slide) { if (slideAxis === 'x') slide.position.x = base.x + slideAmt; else slide.position.z = base.z + slideAmt; } };
    let opened = !!this.G.flags['opened:' + id];
    if (opened) apply();
    this.interactables.push({
      id, pos, range: 2.2,
      label: () => (opened ? (o.item && !this.G.flags['picked:' + id] ? `Take ${ITEMS[o.item].name}` : 'Empty') : (o.label ?? 'Search')),
      use: () => {
        if (!opened) {
          opened = true; this.G.flags['opened:' + id] = true; apply();
          audio.doorCreak([pos.x, pos.y, pos.z], false); this.G.noise(pos.x, pos.z, 5);
          if (o.doc) { audio.paper(); this.G.readDoc(o.doc); }
          if (o.item) {
            if (this.G.give(o.item, o.qty ?? 1)) { this.G.flags['picked:' + id] = true; audio.pickup(); this.G.event('pickup', o.item, id); }
            else this.G.toast('Your pockets are full. Make room.');
          }
          this.G.event('open', id);
          o.onOpen?.();
          if (!o.item && !o.doc) this.G.toast(o.emptyMsg ?? 'Nothing useful.');
          return;
        }
        if (o.item && !this.G.flags['picked:' + id]) {
          if (this.G.give(o.item, o.qty ?? 1)) { this.G.flags['picked:' + id] = true; audio.pickup(); this.G.event('pickup', o.item, id); if (o.item2) this.G.give(o.item2); }
          else this.G.toast('Your pockets are full.');
        } else this.G.toast(o.emptyMsg ?? 'Empty.');
      },
    });
  }

  wp(id: string, x: number, z: number, area: 'house' | 'cellar' | 'upper' | 'facility' = 'house') { this.waypoints.push({ id, x, z, area }); }

  zone(id: string, minX: number, maxX: number, minZ: number, maxZ: number, once = true) {
    this.zones.push({ id, minX, maxX, minZ, maxZ, fired: false, once });
  }

  /** Static solid prop collider from a rotated group (only multiples of 90°). */
  solid(x: number, z: number, w: number, d: number, rotY = 0) {
    const sw = Math.abs(Math.round(rotY / (Math.PI / 2))) % 2 === 1;
    this.col.addCenter(x, z, sw ? d : w, sw ? w : d);
  }

  // ---------- furniture ----------
  wardrobe(id: string, x: number, z: number, rotY: number, label = 'Hide in wardrobe', mat = this.M.woodDark): HideSpot {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const W = 1.3, Hh = 2.2, D = 0.62;
    g.add(bx(0.05, Hh, D, mat, -W / 2 + 0.025, Hh / 2, 0, 1.5)); g.add(bx(0.05, Hh, D, mat, W / 2 - 0.025, Hh / 2, 0, 1.5));
    g.add(bx(W, Hh, 0.04, mat, 0, Hh / 2, -D / 2 + 0.02, 1.5));
    g.add(bx(W, 0.06, D, mat, 0, Hh - 0.03, 0, 1.5)); g.add(bx(W, 0.12, D, mat, 0, 0.06, 0, 1.5));
    const dl = new THREE.Group(); dl.position.set(-W / 2 + 0.02, 0, D / 2 - 0.02);
    dl.add(bx(W / 2 - 0.035, Hh - 0.14, 0.035, mat, (W / 2 - 0.035) / 2, Hh / 2, 0, 1.5));
    const dr = new THREE.Group(); dr.position.set(W / 2 - 0.02, 0, D / 2 - 0.02);
    dr.add(bx(W / 2 - 0.035, Hh - 0.14, 0.035, mat, -(W / 2 - 0.035) / 2, Hh / 2, 0, 1.5));
    g.add(dl, dr);
    dl.add(mesh(new THREE.SphereGeometry(0.025, 6, 6), this.M.metal, W / 2 - 0.1, 1.0, 0.03, false));
    dr.add(mesh(new THREE.SphereGeometry(0.025, 6, 6), this.M.metal, -(W / 2 - 0.1), 1.0, 0.03, false));
    this.add(g);
    this.solid(x, z, W, D, rotY);
    const fx = Math.sin(rotY), fz = Math.cos(rotY); // local +z in world
    const hp = new THREE.Vector3(x - fx * 0.05, 1.5, z - fz * 0.05);
    const spot: HideSpot = {
      id, label, hidePos: new THREE.Vector3(x - fx * 0.08, 1.45, z - fz * 0.08), yaw: Math.atan2(-fx, -fz) + 0,
      exitPos: new THREE.Vector3(x + fx * 1.0, 0, z + fz * 1.0), pos: new THREE.Vector3(x + fx * 0.6, 1.1, z + fz * 0.6), door: g,
    };
    // outward direction is local +z => yaw such that camera looks along +local z
    spot.yaw = Math.atan2(-fx, -fz);
    void hp;
    this.hideSpots.push(spot);
    this.interactables.push({ id: 'hide:' + id, pos: spot.pos, range: 1.9, label: () => label, use: () => this.G.hideIn(spot) });
    return spot;
  }

  bed(id: string, x: number, z: number, rotY: number, canHide: boolean, w = 1.5, l = 2.1, fabric = this.M.fabric) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const legH = 0.42;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.07, legH, 0.07, this.M.woodDark, sx * (w / 2 - 0.05), legH / 2, sz * (l / 2 - 0.05), 1, false));
    g.add(bx(w, 0.12, l, this.M.woodDark, 0, legH + 0.06, 0, 1.5));
    g.add(bx(w - 0.08, 0.24, l - 0.1, fabric, 0, legH + 0.24, 0, 1.2));
    g.add(bx(w, 0.9, 0.08, this.M.woodDark, 0, legH + 0.45, -l / 2 + 0.04, 1.5));
    g.add(bx(0.55, 0.12, 0.35, this.M.white, -0.3, legH + 0.42, -l / 2 + 0.3, 1));
    g.add(bx(w + 0.04, 0.2, 0.9, fabric, 0, legH + 0.37, l / 2 - 0.55, 1.2));
    this.add(g);
    this.solid(x, z, w, l, rotY);
    if (canHide) {
      const sx = Math.sin(rotY), sz = Math.cos(rotY);
      // slide in from the side (local +x)
      const lx = Math.cos(rotY), lz = -Math.sin(rotY);
      const spot: HideSpot = {
        id, label: 'Hide under bed', hidePos: new THREE.Vector3(x, 0.26, z), yaw: Math.atan2(lx, lz) + Math.PI, // look out sideways
        exitPos: new THREE.Vector3(x + lx * (w / 2 + 0.7), 0, z + lz * (w / 2 + 0.7)), pos: new THREE.Vector3(x + lx * (w / 2 + 0.5), 0.6, z + lz * (w / 2 + 0.5)),
      };
      spot.yaw = Math.atan2(-lx, -lz);
      void sx; void sz;
      this.hideSpots.push(spot);
      this.interactables.push({ id: 'hide:' + id, pos: spot.pos, range: 1.8, label: () => spot.label, use: () => this.G.hideIn(spot) });
    }
    return g;
  }

  table(x: number, z: number, w: number, d: number, h = 0.76, mat = this.M.wood, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    g.add(bx(w, 0.06, d, mat, 0, h, 0, 1.5));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.07, h, 0.07, mat, sx * (w / 2 - 0.08), h / 2, sz * (d / 2 - 0.08), 1, false));
    this.add(g); this.solid(x, z, w, d, rotY);
    return g;
  }
  chair(x: number, z: number, rotY: number, mat = this.M.wood) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    g.add(bx(0.44, 0.05, 0.44, mat, 0, 0.46, 0, 1));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(bx(0.04, 0.46, 0.04, mat, sx * 0.2, 0.23, sz * 0.2, 1, false));
    g.add(bx(0.44, 0.5, 0.04, mat, 0, 0.74, -0.2, 1));
    this.add(g); this.col.addCenter(x, z, 0.4, 0.4);
    return g;
  }
  sofa(x: number, z: number, rotY: number) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    g.add(bx(2.2, 0.4, 0.9, this.M.fabric, 0, 0.3, 0, 1.2));
    g.add(bx(2.2, 0.55, 0.22, this.M.fabric, 0, 0.7, -0.4, 1.2));
    g.add(bx(0.22, 0.55, 0.9, this.M.fabric, -1.05, 0.5, 0, 1.2)); g.add(bx(0.22, 0.55, 0.9, this.M.fabric, 1.05, 0.5, 0, 1.2));
    this.add(g); this.solid(x, z, 2.2, 0.9, rotY);
  }
  bookshelf(x: number, z: number, rotY: number, w = 2.0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const h = 2.3, d = 0.35;
    g.add(bx(w, h, 0.03, this.M.woodDark, 0, h / 2, -d / 2, 1.5));
    g.add(bx(0.04, h, d, this.M.woodDark, -w / 2, h / 2, 0, 1.5)); g.add(bx(0.04, h, d, this.M.woodDark, w / 2, h / 2, 0, 1.5));
    if (!this.bookMats) this.bookMats = [0x4a2a22, 0x2a3a4a, 0x3a4a2a, 0x5a4a2a, 0x2a2a2a, 0x5a2a3a].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 1 }));
    for (let s = 0; s < 5; s++) {
      g.add(bx(w, 0.03, d, this.M.woodDark, 0, 0.1 + s * 0.5, 0, 1.5));
      let bxp = -w / 2 + 0.08;
      while (bxp < w / 2 - 0.15) {
        const bw = 0.04 + Math.random() * 0.05, bh = 0.25 + Math.random() * 0.15;
        const bk = bx(bw, bh, 0.22, this.bookMats[Math.floor(Math.random() * this.bookMats.length)], bxp, 0.12 + s * 0.5 + bh / 2 + 0.015, 0, 1, false);
        bk.rotation.z = Math.random() < 0.1 ? 0.2 : 0; g.add(bk);
        bxp += bw + 0.005;
      }
    }
    this.add(g); this.solid(x, z, w, d, rotY);
  }
  painting(x: number, y: number, z: number, rotY: number, w: number, h: number, mat: THREE.Material) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rotY;
    g.add(bx(w + 0.12, h + 0.12, 0.05, this.M.woodDark, 0, 0, 0, 1, false));
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); p.position.z = 0.03; g.add(p);
    this.add(g);
    return g;
  }
  rug(x: number, z: number, w: number, d: number, color = 0x4a1f26) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 1, map: this.M.fabric.map });
    const r = this.plane(x - w / 2, z - d / 2, x + w / 2, z + d / 2, 0.012, m, 1.5);
    return r;
  }
  crate(x: number, z: number, s = 0.8, rotY = 0) {
    const c = bx(s, s, s, this.M.wood, x, s / 2, z, 1.2); c.rotation.y = rotY; this.add(c);
    this.col.addCenter(x, z, s * 1.1, s * 1.1);
    return c;
  }
}

function G_flag(G: GameAPI, key: string, def: boolean): boolean { return key in G.flags ? !!G.flags[key] : def; }
