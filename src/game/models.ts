import * as THREE from 'three';
import type { TexSet } from './textures';

// ---------- geometry/material helpers ----------
const geoCache = new Map<string, THREE.BufferGeometry>();

/** Box with UVs scaled by world size so textures tile at a constant density. */
export function boxGeo(w: number, h: number, d: number, ts = 2): THREE.BoxGeometry {
  const key = `b${w.toFixed(3)},${h.toFixed(3)},${d.toFixed(3)},${ts}`;
  let g = geoCache.get(key) as THREE.BoxGeometry | undefined;
  if (g) return g;
  g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const spans = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, uv.getX(i) * spans[f][0] / ts, uv.getY(i) * spans[f][1] / ts);
  }
  geoCache.set(key, g);
  return g;
}

export interface Mats {
  [k: string]: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | THREE.MeshPhongMaterial;
}

export function makeMats(t: TexSet): Record<string, THREE.MeshStandardMaterial> {
  const std = (map: THREE.Texture | null, color = 0xffffff, rough = 0.92, metal = 0) =>
    new THREE.MeshStandardMaterial({ map, color, roughness: rough, metalness: metal });
  const m: Record<string, THREE.MeshStandardMaterial> = {
    ground: std(t.ground, 0xffffff, 1),
    road: std(t.road, 0xffffff, 0.8),
    bark: std(t.bark, 0xcccccc),
    leaves: std(t.leaves, 0xffffff, 1),
    wood: std(t.wood),
    woodDark: std(t.woodDark),
    planks: std(t.planks, 0xffffff, 0.75),
    wallpaper: std(t.wallpaper),
    wallpaper2: std(t.wallpaper2),
    plaster: std(t.plaster),
    brick: std(t.brick),
    concrete: std(t.concrete),
    roof: std(t.roof),
    tile: std(t.floorTile, 0xffffff, 0.45),
    metal: std(t.metal, 0xffffff, 0.5, 0.6),
    fabric: std(t.fabric),
    fabricBlue: std(t.fabric, 0x6a7fa0),
    skin: std(t.skin, 0xffffff, 0.8),
    burlap: std(t.burlap, 0xffffff, 1),
    black: std(null, 0x080808, 1),
    white: std(null, 0xcfcfc8, 0.9),
    glass: new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.8 }),
    rust: std(t.metal, 0x8a5a3a, 0.8, 0.4),
    paper: std(null, 0xcfc7a8, 1),
    carBody: new THREE.MeshStandardMaterial({ color: 0x23323f, roughness: 0.45, metalness: 0.55 }),
    rubber: std(null, 0x0d0d0d, 0.95),
    emissiveWarm: new THREE.MeshStandardMaterial({ color: 0x2a1d0e, emissive: 0xffb25a, emissiveIntensity: 0, roughness: 0.6 }),
    windowDark: new THREE.MeshStandardMaterial({ color: 0x07090c, roughness: 0.15, metalness: 0.4 }),
    windowGlow: new THREE.MeshStandardMaterial({ color: 0x1a1408, emissive: 0xffc070, emissiveIntensity: 0, roughness: 0.5 }),
    bloodStain: new THREE.MeshStandardMaterial({ color: 0x300808, roughness: 0.4, transparent: true, opacity: 0.85 }),
    clock: std(t.clockFace, 0xffffff, 0.6),
    painting: std(t.painting, 0xffffff, 0.8),
    mirror: new THREE.MeshStandardMaterial({ map: t.mirror, roughness: 0.05, metalness: 0.6, transparent: true, opacity: 0.88 }),
  };
  return m;
}

export type M = ReturnType<typeof makeMats>;

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
}
export function bx(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, ts = 2, shadow = true): THREE.Mesh {
  return mesh(boxGeo(w, h, d, ts), mat, x, y, z, shadow);
}
export function cyl(rt: number, rb: number, h: number, mat: THREE.Material, x = 0, y = 0, z = 0, seg = 12, shadow = true): THREE.Mesh {
  return mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat, x, y, z, shadow);
}

// ---------- characters ----------
export interface Rig {
  root: THREE.Group;
  parts: Record<string, THREE.Object3D>;
  phase: number;
  animate(dt: number, speed: number, mood?: number): void;
  setOpacity(o: number): void;
  eyes: THREE.Mesh[];
}

function limb(len: number, rTop: number, rBot: number, mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const m = mesh(new THREE.CylinderGeometry(rTop, rBot, len, 8), mat, 0, -len / 2, 0);
  g.add(m);
  const cap = mesh(new THREE.SphereGeometry(rBot, 8, 6), mat, 0, -len, 0);
  g.add(cap);
  return g;
}

function setCastShadow(o: THREE.Object3D, on: boolean) { o.traverse(c => { if ((c as THREE.Mesh).isMesh) { c.castShadow = on; c.frustumCulled = true; } }); }

/** The Caretaker: tall, hunched, burlap-sack head, long arms, hooked lantern. */
export function buildCaretaker(m: M): Rig {
  const root = new THREE.Group();
  const coatMat = new THREE.MeshStandardMaterial({ color: 0x1c1b18, roughness: 1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x14130f, roughness: 1 });
  const hip = new THREE.Group(); hip.position.y = 1.02; root.add(hip);
  const spine = new THREE.Group(); spine.rotation.x = 0.35; hip.add(spine);
  // torso: lathe coat
  const pts = [[0.0, -0.1], [0.34, -0.05], [0.4, 0.3], [0.3, 0.7], [0.36, 0.95], [0.25, 1.05], [0, 1.08]].map(p => new THREE.Vector2(p[0], p[1]));
  const coat = mesh(new THREE.LatheGeometry(pts, 14), coatMat, 0, 0, 0); coat.scale.set(1, 1, 0.78); spine.add(coat);
  // long coat skirt hanging to the knees
  const skirt = mesh(new THREE.CylinderGeometry(0.36, 0.52, 0.65, 12, 1, true), coatMat, 0, -0.3, 0); skirt.scale.z = 0.8; (skirt.material as THREE.Material).side = THREE.DoubleSide; hip.add(skirt);
  // head (burlap sack) + neck rope + eye glints + stitched mouth
  const head = new THREE.Group(); head.position.set(0, 1.12, 0.12); head.rotation.x = 0.35; spine.add(head);
  const sack = mesh(new THREE.SphereGeometry(0.22, 14, 12), m.burlap, 0, 0.12, 0.05); sack.scale.set(0.95, 1.18, 1); head.add(sack);
  const knot = mesh(new THREE.ConeGeometry(0.07, 0.16, 8), m.burlap, 0, 0.42, 0.04); head.add(knot);
  const rope = mesh(new THREE.TorusGeometry(0.15, 0.025, 6, 14), darkMat, 0, -0.04, 0.03); rope.rotation.x = Math.PI / 2; head.add(rope);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xe8e2c0 });
  const holeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const hole = mesh(new THREE.CircleGeometry(0.052, 10), holeMat, sx * 0.082, 0.15, 0.225, false); hole.rotation.y = sx * 0.28; head.add(hole);
    const glint = mesh(new THREE.SphereGeometry(0.014, 6, 6), eyeMat, sx * 0.082, 0.152, 0.226, false); head.add(glint); eyes.push(glint);
  }
  for (let i = 0; i < 7; i++) {
    const st = bx(0.012, 0.045, 0.008, darkMat, -0.09 + i * 0.03, 0.0, 0.22 - Math.abs(i - 3) * 0.003, 1, false); st.rotation.z = (i % 2 ? 0.6 : -0.6); head.add(st);
  }
  // arms (long, reaching almost to the knees)
  const armL = limb(1.0, 0.07, 0.05, coatMat); armL.position.set(-0.42, 0.9, 0); spine.add(armL);
  const armR = limb(1.0, 0.07, 0.05, coatMat); armR.position.set(0.42, 0.9, 0); spine.add(armR);
  for (const a of [armL, armR]) { const hand = mesh(new THREE.SphereGeometry(0.075, 8, 6), m.skin, 0, -1.04, 0); hand.scale.set(1, 1.5, 0.8); a.add(hand); }
  // meat-hook in right hand
  const hookG = new THREE.Group(); hookG.position.set(0, -1.04, 0.05);
  hookG.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.55, 6), m.metal, 0, -0.1, 0.0));
  const hk = mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI * 1.3), m.metal, 0, -0.38, 0.06); hk.rotation.y = Math.PI / 2; hookG.add(hk);
  armR.add(hookG);
  // lantern in left hand
  const lan = new THREE.Group(); lan.position.set(0, -1.1, 0.05);
  lan.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.18, 8), m.metal, 0, -0.06, 0));
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffc27a })); glow.position.set(0, -0.06, 0); lan.add(glow);
  armL.add(lan);
  // legs
  const legL = limb(1.0, 0.1, 0.07, darkMat); legL.position.set(-0.17, 0.02, 0); hip.add(legL);
  const legR = limb(1.0, 0.1, 0.07, darkMat); legR.position.set(0.17, 0.02, 0); hip.add(legR);
  for (const l of [legL, legR]) { const foot = bx(0.12, 0.08, 0.28, darkMat, 0, -1.02, 0.07, 1); l.add(foot); }
  setCastShadow(root, true);
  const rig: Rig = {
    root, parts: { hip, spine, head, armL, armR, legL, legR, lan }, phase: 0, eyes,
    animate(dt, speed, mood = 0) {
      this.phase += dt * (1.4 + speed * 1.7);
      const s = Math.sin(this.phase), amp = Math.min(1, speed / 3.5);
      legL.rotation.x = s * 0.6 * amp; legR.rotation.x = -s * 0.6 * amp;
      armL.rotation.x = -s * 0.3 * amp - 0.1; armR.rotation.x = s * 0.3 * amp - 0.1 - mood * 0.6;
      hip.position.y = 1.02 + Math.abs(Math.cos(this.phase)) * 0.04 * amp;
      hip.rotation.z = Math.sin(this.phase * 0.5) * 0.05 * amp;
      spine.rotation.x = 0.3 + mood * 0.25 + Math.sin(this.phase * 0.7) * 0.03;
      head.rotation.z = Math.sin(this.phase * 0.35) * 0.1; head.rotation.y = Math.sin(this.phase * 0.2) * 0.25 * (1 - mood);
    },
    setOpacity() { /* solid */ },
  };
  return rig;
}

/** The Watcher: impossibly tall silhouette, no face, two pale slits. */
export function buildWatcher(): Rig {
  const root = new THREE.Group();
  const body = new THREE.MeshBasicMaterial({ color: 0x020203, transparent: true, opacity: 1 });
  const edge = new THREE.MeshBasicMaterial({ color: 0x0b1118, transparent: true, opacity: 1, side: THREE.BackSide });
  const add = (g: THREE.BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(g, body); m.position.set(x, y, z); m.scale.set(sx, sy, sz); root.add(m);
    const o = new THREE.Mesh(g, edge); o.position.copy(m.position); o.scale.set(sx * 1.08, sy * 1.03, sz * 1.08); root.add(o);
    return m;
  };
  add(new THREE.SphereGeometry(0.2, 12, 10), 0, 2.58, 0, 0.8, 1.35, 0.9);           // elongated head
  add(new THREE.CylinderGeometry(0.06, 0.1, 0.3, 8), 0, 2.28, 0);                   // neck
  add(new THREE.CapsuleGeometry(0.17, 0.95, 4, 10), 0, 1.65, 0, 0.9, 1, 0.55);       // torso
  const armL = new THREE.Group(), armR = new THREE.Group();
  for (const [a, sx] of [[armL, -1], [armR, 1]] as [THREE.Group, number][]) {
    a.position.set(sx * 0.22, 2.1, 0);
    const u = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.03, 1.4, 6), body); u.position.y = -0.7; a.add(u);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.03, 0.55, 5), body); f.position.set(0, -1.55, 0); a.add(f);
    a.rotation.z = sx * 0.07; root.add(a);
  }
  const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.035, 1.35, 6), body); legL.position.set(-0.09, 0.67, 0);
  const legR = legL.clone(); legR.position.x = 0.09; root.add(legL, legR);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xf2f6ff });
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.016), eyeMat); e.position.set(sx * 0.065, 2.62, 0.185); e.rotation.z = sx * -0.25; root.add(e); eyes.push(e);
  }
  root.traverse(o => { (o as THREE.Mesh).castShadow = false; });
  return {
    root, parts: { armL, armR }, phase: 0, eyes,
    animate(dt) { this.phase += dt; armL.rotation.x = Math.sin(this.phase * 0.7) * 0.05; armR.rotation.x = Math.sin(this.phase * 0.6 + 1) * 0.05; root.rotation.z = Math.sin(this.phase * 0.5) * 0.015; },
    setOpacity(o) { body.opacity = o; edge.opacity = o; eyeMat.transparent = true; eyeMat.opacity = o; },
  };
}

/** Lily, the Lost Child: pale nightdress, curtain of black hair, hollow eyes. */
export function buildChild(m: M): Rig {
  const root = new THREE.Group();
  const dress = new THREE.MeshStandardMaterial({ color: 0xb9c1cc, roughness: 1, side: THREE.DoubleSide, emissive: 0x151a22 });
  const hair = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1, side: THREE.DoubleSide });
  const hipG = new THREE.Group(); hipG.position.y = 0.52; root.add(hipG);
  const gown = mesh(new THREE.LatheGeometry([[0.0, -0.1], [0.2, -0.45], [0.22, -0.5], [0.12, 0.05], [0.1, 0.3], [0.0, 0.34]].map(p => new THREE.Vector2(p[0], p[1])), 12), dress, 0, 0.0, 0);
  hipG.add(gown);
  const head = new THREE.Group(); head.position.set(0, 0.5, 0); hipG.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.11, 12, 10), m.skin, 0, 0.1, 0); skull.scale.set(0.95, 1.05, 1); head.add(skull);
  const eyeBlack = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const eyes: THREE.Mesh[] = [];
  for (const sx of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeBlack, sx * 0.04, 0.105, 0.095, false); e.scale.set(1, 1.5, 0.5); head.add(e); eyes.push(e); }
  const hairBack = mesh(new THREE.SphereGeometry(0.125, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.75), hair, 0, 0.11, -0.02); head.add(hairBack);
  const curtainL = mesh(new THREE.PlaneGeometry(0.1, 0.36), hair, -0.07, -0.05, 0.095); curtainL.rotation.y = 0.2; head.add(curtainL);
  const curtainR = mesh(new THREE.PlaneGeometry(0.1, 0.36), hair, 0.07, -0.05, 0.095); curtainR.rotation.y = -0.2; head.add(curtainR);
  const armL = limb(0.38, 0.03, 0.022, m.skin); armL.position.set(-0.11, 0.33, 0); hipG.add(armL);
  const armR = limb(0.38, 0.03, 0.022, m.skin); armR.position.set(0.11, 0.33, 0); hipG.add(armR);
  const legL = limb(0.5, 0.035, 0.025, m.skin); legL.position.set(-0.05, 0, 0); legL.rotation.x = 0; root.add(legL); legL.position.y = 0.5;
  const legR = limb(0.5, 0.035, 0.025, m.skin); legR.position.set(0.05, 0.5, 0); root.add(legR);
  setCastShadow(root, false);
  return {
    root, parts: { head, armL, armR, legL, legR, hipG }, phase: 0, eyes,
    animate(dt, speed) {
      this.phase += dt * (1 + speed * 3);
      const s = Math.sin(this.phase);
      hipG.position.y = 0.52 + Math.sin(this.phase * 0.6) * 0.008;
      head.rotation.z = 0.2 + Math.sin(this.phase * 0.4) * 0.08; // always tilted
      armL.rotation.x = s * 0.3 * Math.min(1, speed); armR.rotation.x = -s * 0.3 * Math.min(1, speed);
      legL.rotation.x = -s * 0.3 * Math.min(1, speed); legR.rotation.x = s * 0.3 * Math.min(1, speed);
    },
    setOpacity(o) { dress.transparent = hair.transparent = true; dress.opacity = o; hair.opacity = o; },
  };
}

// ---------- props ----------
export function buildCar(m: M): THREE.Group {
  const g = new THREE.Group();
  const s = new THREE.Shape();
  s.moveTo(-2.3, 0.25); s.lineTo(-2.3, 0.85); s.lineTo(-1.55, 0.95); s.lineTo(-1.0, 1.42); s.lineTo(0.7, 1.45); s.lineTo(1.4, 0.98); s.lineTo(2.25, 0.88); s.lineTo(2.3, 0.3); s.lineTo(2.1, 0.25);
  s.lineTo(1.5, 0.25); s.absarc(1.15, 0.25, 0.36, 0, Math.PI, false); s.lineTo(-0.85, 0.25); s.absarc(-1.2, 0.25, 0.36, 0, Math.PI, false); s.lineTo(-2.3, 0.25);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, steps: 1 });
  geo.translate(0, 0, -0.85);
  const body = new THREE.Mesh(geo, m.carBody); body.castShadow = true; body.receiveShadow = true; g.add(body);
  // windows
  const win = new THREE.Shape();
  win.moveTo(-0.85, 0.98); win.lineTo(-0.55, 1.36); win.lineTo(0.6, 1.38); win.lineTo(1.1, 0.98);
  const wg = new THREE.ExtrudeGeometry(win, { depth: 1.72, bevelEnabled: false }); wg.translate(0, 0, -0.86);
  g.add(new THREE.Mesh(wg, m.glass));
  for (const [x, z] of [[1.15, 0.86], [1.15, -0.86], [-1.2, 0.86], [-1.2, -0.86]]) {
    const w = cyl(0.36, 0.36, 0.22, m.rubber, x, 0.36, z, 16); w.rotation.x = Math.PI / 2; g.add(w);
    const hub = cyl(0.17, 0.17, 0.24, m.metal, x, 0.36, z, 10); hub.rotation.x = Math.PI / 2; g.add(hub);
  }
  // headlights (off), taillights
  const hl = new THREE.MeshStandardMaterial({ color: 0x888d90, roughness: 0.2, metalness: 0.5 });
  for (const z of [-0.55, 0.55]) { g.add(mesh(new THREE.SphereGeometry(0.12, 8, 6), hl, 2.28, 0.68, z, false)); g.add(mesh(new THREE.BoxGeometry(0.05, 0.1, 0.3), new THREE.MeshStandardMaterial({ color: 0x5a0a0a, emissive: 0x3a0505 }), -2.34, 0.7, z * 1.2, false)); }
  g.add(bx(0.08, 0.12, 1.5, m.rubber, 2.32, 0.34, 0, 1)); // bumper
  g.add(bx(0.08, 0.12, 1.5, m.rubber, -2.34, 0.34, 0, 1));
  return g;
}

export function buildStreetLamp(m: M): { group: THREE.Group; bulb: THREE.Mesh } {
  const g = new THREE.Group();
  g.add(cyl(0.07, 0.11, 4.6, m.metal, 0, 2.3, 0, 8));
  const arm = cyl(0.04, 0.04, 1.2, m.metal, 0.5, 4.55, 0, 6); arm.rotation.z = Math.PI / 2; g.add(arm);
  g.add(cyl(0.3, 0.14, 0.2, m.metal, 1.0, 4.52, 0, 10));
  const bulb = mesh(new THREE.SphereGeometry(0.13, 8, 8), new THREE.MeshBasicMaterial({ color: 0x3a3425 }), 1.0, 4.4, 0, false);
  g.add(bulb);
  return { group: g, bulb };
}

/** The Hollow: a staff member who answered the chamber. Pale, faceless, tall, jerky. It cannot see; it listens. */
export function buildHollow(_m: M): Rig {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0x9aa39f, roughness: 0.55 });
  const gown = new THREE.MeshStandardMaterial({ color: 0x5f635e, roughness: 1, side: THREE.DoubleSide });
  const dark = new THREE.MeshStandardMaterial({ color: 0x0a0b0b, roughness: 0.4 });
  const hip = new THREE.Group(); hip.position.y = 1.18; root.add(hip);
  const spine = new THREE.Group(); spine.rotation.x = 0.25; hip.add(spine);
  const torso = mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.95, 10), skin, 0, 0.5, 0); torso.scale.z = 0.62; spine.add(torso);
  for (let i = 0; i < 4; i++) { const rib = mesh(new THREE.TorusGeometry(0.19 - i * 0.012, 0.01, 4, 12, Math.PI), skin, 0, 0.72 - i * 0.1, 0.05); rib.rotation.x = Math.PI / 2; rib.rotation.z = Math.PI; spine.add(rib); }
  const rag = mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.78, 10, 1, true), gown, 0, -0.1, 0); rag.scale.z = 0.7; hip.add(rag);
  // head: elongated, faceless, with a vertical black slit that opens when it hunts
  const head = new THREE.Group(); head.position.set(0, 1.08, 0.1); head.rotation.x = 0.5; spine.add(head);
  const skull = mesh(new THREE.SphereGeometry(0.15, 12, 10), skin, 0, 0.17, 0.04); skull.scale.set(0.82, 1.5, 0.95); head.add(skull);
  const slit = mesh(new THREE.PlaneGeometry(0.035, 0.3), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.DoubleSide }), 0, 0.14, 0.17, false); head.add(slit);
  const armL = limb(1.45, 0.045, 0.03, skin); armL.position.set(-0.27, 0.92, 0); spine.add(armL);
  const armR = limb(1.45, 0.045, 0.03, skin); armR.position.set(0.27, 0.92, 0); spine.add(armR);
  for (const a of [armL, armR]) for (let f = -1; f <= 1; f++) { const fg = mesh(new THREE.CylinderGeometry(0.008, 0.004, 0.32, 4), dark, f * 0.025, -1.58, 0, false); a.add(fg); }
  const legL = limb(1.2, 0.06, 0.04, skin); legL.position.set(-0.11, 0.02, 0); hip.add(legL);
  const legR = limb(1.2, 0.06, 0.04, skin); legR.position.set(0.11, 0.02, 0); hip.add(legR);
  const lan = new THREE.Group(); hip.add(lan);
  setCastShadow(root, true);
  const rig: Rig = {
    root, parts: { hip, spine, head, armL, armR, legL, legR, lan }, phase: 0, eyes: [],
    animate(dt, speed, mood = 0) {
      this.phase += dt * (1.1 + speed * 1.5);
      const s = Math.sin(this.phase), amp = Math.min(1, speed / 3.5);
      legL.rotation.x = s * 0.5 * amp; legR.rotation.x = -s * 0.5 * amp;
      armL.rotation.x = -s * 0.2 * amp + 0.15 - mood * 0.9; armR.rotation.x = s * 0.2 * amp + 0.15 - mood * 0.9;
      hip.position.y = 1.18 + Math.abs(Math.cos(this.phase)) * 0.03 * amp;
      spine.rotation.x = 0.25 + mood * 0.35;
      // listening twitch: the head snaps toward sound in small, wrong increments
      head.rotation.z = Math.sin(this.phase * 2.3) * 0.12 * (1 - mood) + Math.sign(Math.sin(this.phase * 0.5)) * 0.05;
      head.rotation.y = Math.floor(Math.sin(this.phase * 0.3) * 3) * 0.22 * (1 - mood);
      slit.scale.x = 1 + mood * 3;
    },
    setOpacity() { /* solid */ },
  };
  return rig;
}
