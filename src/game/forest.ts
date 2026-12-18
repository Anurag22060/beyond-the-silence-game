import { chunkInstanced } from './chunk';
import * as THREE from 'three';
import { Builder } from './builder';
import { bx, cyl, mesh, M } from './models';
import type { GameAPI } from './types';
import { audio } from './audio';

/** Chapter 3: the deep forest. Its own region at world x > 440. */
export const FOR_X = 440;
export const FOREST_START = { x: 500, z: 10, yaw: 0 };
export const FOREST_BOX = { minX: 446, maxX: 556, minZ: -152, maxZ: 18 };
export const JEEP = { x: 500, z: -142 };
export const DRIVER = { x: 499.0, z: -141.6 };
/** Rooms where indoor lighting applies. [minX, maxX, minZ, maxZ] */
export const FOREST_INTERIORS: [number, number, number, number][] = [[459, 465, -62.5, -57.5]];

type P = [number, number];
const TRAIL: P[] = [[500, 12], [500, -20], [486, -45], [472, -60], [490, -85], [522, -96], [520, -120], [500, -134], [500, -148]];
const BRANCH: P[] = [[510, -126], [490, -118], [470, -112]];
const SPOTS: [number, number, number][] = [[462, -60, 9], [534, -98, 10], [470, -112, 7], [JEEP.x, JEEP.z, 11], [500, 8, 7]];

let seed = 31337;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function distSeg(x: number, z: number, a: P, b: P): number {
  const dx = b[0] - a[0], dz = b[1] - a[1]; const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}
function clear(x: number, z: number, pad = 0): boolean {
  for (const [sx, sz, r] of SPOTS) if (Math.hypot(x - sx, z - sz) < r + pad) return true;
  for (const line of [TRAIL, BRANCH]) for (let i = 0; i < line.length - 1; i++) if (distSeg(x, z, line[i], line[i + 1]) < 3.4 + pad) return true;
  return false;
}

export function buildForest3(B: Builder, M: M, G: GameAPI, trees: number) {
  seed = 31337;
  const F = FOREST_BOX;
  // ---------- ground and boundary ----------
  B.plane(F.minX - 10, F.minZ - 10, F.maxX + 10, F.maxZ + 10, 0, M.ground, 4);
  B.col.add(F.minX - 4, F.minZ - 4, F.maxX + 4, F.minZ);
  B.col.add(F.minX - 4, F.maxZ, F.maxX + 4, F.maxZ + 4);
  B.col.add(F.minX - 4, F.minZ, F.minX, F.maxZ);
  B.col.add(F.maxX, F.minZ, F.maxX + 4, F.maxZ);

  // ---------- trails ----------
  const seg = (a: P, b: P) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz);
    const g = new THREE.PlaneGeometry(3.2, len + 0.6); g.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(g, M.road); m.position.set((a[0] + b[0]) / 2, 0.017, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(dx, dz); m.receiveShadow = true; B.add(m);
  };
  for (const line of [TRAIL, BRANCH]) for (let i = 0; i < line.length - 1; i++) seg(line[i], line[i + 1]);

  // ---------- trees ----------
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.36, 6.5, 7); trunkGeo.translate(0, 3.2, 0);
  const cones = [0, 1, 2, 3].map(i => { const c = new THREE.ConeGeometry(2.4 - i * 0.5, 3.4, 8); c.translate(0, 3.0 + i * 1.6, 0); return c; });
  const canopyGeo = mergeGeo(cones);
  const N = Math.max(300, Math.min(850, Math.round(trees * 1.2)));
  const trunks = new THREE.InstancedMesh(trunkGeo, M.bark, N);
  const canopy = new THREE.InstancedMesh(canopyGeo, M.leaves, N);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let n = 0, tries = 0; const placed: P[] = [];
  while (n < N && tries++ < N * 14) {
    const x = F.minX + 2 + rnd() * (F.maxX - F.minX - 4), z = F.minZ + 2 + rnd() * (F.maxZ - F.minZ - 4);
    if (clear(x, z)) continue;
    const sc = 0.85 + rnd() * 0.9;
    q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.05, rnd() * 6.28, (rnd() - 0.5) * 0.05));
    s.set(sc, sc * (0.9 + rnd() * 0.6), sc); p.set(x, 0, z); m4.compose(p, q, s);
    trunks.setMatrixAt(n, m4); canopy.setMatrixAt(n, m4);
    const g = 0.55 + rnd() * 0.4; c.setRGB(g * 0.85, g, g * 0.9); canopy.setColorAt(n, c);
    B.col.addCenter(x, z, 0.8 * sc, 0.8 * sc); placed.push([x, z]); n++;
  }
  trunks.count = n; canopy.count = n;
  for (const m of [trunks, canopy]) m.instanceMatrix.needsUpdate = true;
  if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
  for (const m of [trunks, canopy]) for (const c of chunkInstanced(m)) B.add(c);

  // rocks
  for (let i = 0; i < 40; i++) {
    const x = F.minX + 3 + rnd() * (F.maxX - F.minX - 6), z = F.minZ + 3 + rnd() * (F.maxZ - F.minZ - 6); if (clear(x, z)) continue;
    const r = 0.4 + rnd() * 1.0; const k = mesh(new THREE.DodecahedronGeometry(r, 0), M.concrete, x, r * 0.4, z); k.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); k.scale.y = 0.6; B.add(k); B.col.addCenter(x, z, r * 1.4, r * 1.4);
  }

  // ---------- red cloth markers (Mara) ----------
  const red = new THREE.MeshStandardMaterial({ color: 0x8a1414, emissive: 0x2a0404, roughness: 1 });
  const marks: P[] = [[502.4, 4], [497.6, -14], [502.6, -30], [489.5, -43], [468.8, -58], [479, -72], [492.5, -84], [524, -93], [523, -108], [517.8, -121], [502.5, -131], [497.8, -139]];
  for (const [x, z] of marks) { B.add(cyl(0.13, 0.15, 2.2, M.bark, x, 1.1, z, 6)); B.col.addCenter(x, z, 0.3, 0.3); const r = bx(0.12, 0.55, 0.03, red, x, 1.7, z + 0.15, 1, false); r.rotation.z = 0.2; B.add(r); }

  // ---------- trail lanterns (few, so the dark stays dark) ----------
  const lan: P[] = [[502, 2], [497.8, -24], [489, -50], [486, -74], [507, -92], [522.5, -112], [498, -128], [502.5, -139]];
  lan.forEach(([x, z], i) => {
    B.add(cyl(0.05, 0.06, 2.2, M.woodDark, x, 1.1, z, 6)); B.add(bx(0.22, 0.28, 0.22, M.emissiveWarm, x, 2.3, z, 1, false)); B.col.addCenter(x, z, 0.25, 0.25);
    B.lamp('for_l' + i, x, 2.3, z, { color: 0xffb866, intensity: 7, distance: 11, on: true, kind: 'none', outdoor: true, flicker: 0.35 });
  });

  // ---------- the hatch (start) ----------
  B.add(cyl(1.0, 1.0, 0.25, M.concrete, 500, 0.12, 14.2, 12)); B.add(cyl(0.7, 0.7, 0.28, M.black, 500, 0.13, 14.2, 12, false));
  B.col.addCenter(500, 14.2, 2.0, 2.0);
  B.add(bx(0.05, 1.5, 0.05, M.metal, 499.7, 0.75, 13.7, 1, false));
  const tr = bx(0.9, 0.05, 0.7, M.woodDark, 497, 1.4, -2, 1, false); void tr;
  B.add(bx(0.12, 1.7, 0.12, M.woodDark, 497, 0.85, -2.6, 1)); B.add(bx(0.9, 0.6, 0.06, M.woodDark, 497, 1.55, -2.6, 1));
  B.col.addCenter(497, -2.6, 0.3, 0.3);
  B.readable('for_mara', 'f3_mara', new THREE.Vector3(497, 1.5, -2.2), 'Read the note');
  B.zone('forGo', 494, 506, -18, -10);

  // ---------- ranger hut ----------
  const wm = M.planks, H = 2.6;
  B.plane(459, -62.5, 465, -57.5, 0.02, M.planks, 3); B.plane(459, -62.5, 465, -57.5, H, M.woodDark, 3, true);
  B.wall('x', -62.5, 459, 465, 0.2, H, wm, wm, []); B.wall('x', -57.5, 459, 465, 0.2, H, wm, wm, []);
  B.wall('z', 459, -62.5, -57.5, 0.2, H, wm, wm, []);
  B.wall('z', 465, -62.5, -57.5, 0.2, H, wm, wm, [{ c: -60, w: 1.4, y0: 0, y1: 2.2, kind: 'arch' }]);
  B.add(bx(6.6, 0.5, 5.6, M.roof, 462, H + 0.3, -60, 3, false));
  B.lamp('for_hut', 462, 2.3, -60, { color: 0xffc27a, intensity: 8, distance: 9, on: true, kind: 'hang', flicker: 0.3 });
  B.table(460.6, -61.5, 2.2, 0.8, 0.8, M.woodDark);
  const can = new THREE.Group(); can.position.set(460.4, 0.8, -61.5);
  can.add(bx(0.34, 0.45, 0.16, M.rust, 0, 0.23, 0, 1)); can.add(cyl(0.05, 0.05, 0.1, M.black, 0.08, 0.5, 0, 6, false)); B.add(can);
  B.pickup('for_fuel', 'fuelCan', new THREE.Vector3(460.4, 1.1, -61.5), can);
  B.readable('for_rlog', 'r_log', new THREE.Vector3(461.5, 0.85, -61.5), 'Read the ranger log');
  B.crate(463.8, -58.4, 0.8); B.crate(463.7, -61.6, 0.6);
  B.pickup('for_bat1', 'battery', new THREE.Vector3(463.8, 1.0, -58.4), null);
  B.zone('forHut', 458, 468, -64, -56);

  // ---------- hunter's camp ----------
  const cx = 534, cz = -98;
  const tent = new THREE.Shape(); tent.moveTo(-1.5, 0); tent.lineTo(1.5, 0); tent.lineTo(0, 1.7); tent.closePath();
  const tg = new THREE.ExtrudeGeometry(tent, { depth: 3.0, bevelEnabled: false });
  const tm = new THREE.Mesh(tg, M.fabric); tm.position.set(cx + 4.5, 0, cz - 2.2); tm.rotation.y = 0.3; B.add(tm); B.col.addCenter(cx + 4.4, cz - 0.8, 3.2, 3.4);
  B.lamp('for_fire', cx, 0.6, cz, { color: 0xff8a3a, intensity: 15, distance: 17, on: true, kind: 'fire', outdoor: true, flicker: 0.6 });
  for (let i = 0; i < 5; i++) { const l = cyl(0.07, 0.07, 0.8, M.bark, cx + Math.cos(i * 1.26) * 0.3, 0.12, cz + Math.sin(i * 1.26) * 0.3, 6, false); l.rotation.z = 1.2; l.rotation.y = i * 1.26; B.add(l); }
  B.add(mesh(new THREE.CircleGeometry(0.8, 10), M.black, cx, 0.03, cz, false)).rotation.x = -Math.PI / 2;
  B.col.addCenter(cx, cz, 1.0, 1.0);
  for (const [lx, lz] of [[cx - 2.2, cz + 0.4], [cx + 0.6, cz + 2.4]]) { const lg = cyl(0.25, 0.25, 1.6, M.bark, lx, 0.25, lz, 8); lg.rotation.z = Math.PI / 2; lg.rotation.y = lx > cx ? 0.2 : 1.3; B.add(lg); B.col.addCenter(lx, lz, 1.5, 0.6); }
  const bat = new THREE.Group(); bat.position.set(cx + 2.6, 0.45, cz + 2.0);
  bat.add(bx(0.4, 0.22, 0.22, M.black, 0, 0, 0, 1)); bat.add(bx(0.06, 0.06, 0.06, M.metal, -0.1, 0.13, 0, 1, false)); B.add(bat);
  B.crate(cx + 2.6, cz + 2.0, 0.7);
  B.pickup('for_jbat', 'jeepBattery', new THREE.Vector3(cx + 2.6, 1.1, cz + 2.0), bat);
  B.readable('for_cdiary', 'c_diary', new THREE.Vector3(cx - 2.2, 0.9, cz + 0.4), 'Read the diary');
  B.pickup('for_band1', 'bandage', new THREE.Vector3(cx + 3.5, 0.6, cz - 0.2), null);
  B.zone('forCamp', cx - 8, cx + 8, cz - 8, cz + 8);

  // ---------- logger's lean-to ----------
  const lx = 470, lz = -112;
  B.wall('z', lx - 3.2, lz - 2, lz + 2, 0.2, 2.6, M.planks, M.planks, []);
  const roofL = bx(6, 0.15, 5, M.roof, lx, 2.9, lz, 3, false); roofL.rotation.x = 0.0; roofL.rotation.z = -0.18; B.add(roofL);
  for (const [px, pz] of [[lx + 2.7, lz - 2], [lx + 2.7, lz + 2]]) { B.add(cyl(0.12, 0.12, 2.8, M.bark, px, 1.4, pz, 6)); B.col.addCenter(px, pz, 0.35, 0.35); }
  B.table(lx - 1.8, lz, 1.0, 2.6, 0.85, M.woodDark);
  B.lamp('for_lean', lx, 2.3, lz, { color: 0xffbb70, intensity: 7, distance: 9, on: true, kind: 'hang', flicker: 0.4 });
  const key = new THREE.Group(); key.position.set(lx - 1.8, 0.88, lz + 0.7);
  key.add(bx(0.18, 0.02, 0.05, M.metal, 0, 0, 0, 1, false)); key.add(cyl(0.05, 0.05, 0.02, M.metal, -0.1, 0, 0, 8, false)); B.add(key);
  B.pickup('for_jkey', 'jeepKey', new THREE.Vector3(lx - 1.8, 1.0, lz + 0.7), key);
  B.readable('for_lnotes', 'l_notes', new THREE.Vector3(lx - 1.8, 0.95, lz - 0.7), 'Read the notes');
  B.pickup('for_bat2', 'battery', new THREE.Vector3(lx - 2.6, 0.5, lz + 1.6), null);
  B.crate(lx - 2.6, lz + 1.6, 0.6);
  B.zone('forLean', lx - 5, lx + 5, lz - 5, lz + 5);

  // ---------- the jeep ----------
  const jg = new THREE.Group(); jg.position.set(JEEP.x, 0, JEEP.z);
  const olive = new THREE.MeshStandardMaterial({ color: 0x3a4630, roughness: 0.85, metalness: 0.3 });
  jg.add(bx(1.9, 0.7, 4.0, olive, 0, 0.75, 0, 1)); jg.add(bx(1.7, 0.45, 1.3, olive, 0, 1.2, -1.15, 1));
  jg.add(bx(1.8, 0.07, 0.07, M.black, 0, 1.75, 0.2, 1, false));
  for (const sx of [-0.85, 0.85]) jg.add(bx(0.07, 0.6, 0.07, M.black, sx, 1.45, 0.2, 1, false));
  jg.add(bx(1.7, 0.6, 0.05, M.glass, 0, 1.35, 0.55, 1, false));
  jg.add(bx(1.5, 0.12, 0.8, M.rust, 0, 0.5, 2.0, 1, false));
  for (const [wx, wz] of [[0.95, 1.3], [-0.95, 1.3], [0.95, -1.3], [-0.95, -1.3]]) { const w = cyl(0.42, 0.42, 0.3, M.rubber, wx, 0.42, wz, 14); w.rotation.z = Math.PI / 2; jg.add(w); }
  jg.add(mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshStandardMaterial({ color: 0xbfc4c0, emissive: 0x303030 }), 0.6, 0.95, -2.02, false));
  jg.add(mesh(new THREE.SphereGeometry(0.14, 8, 6), new THREE.MeshStandardMaterial({ color: 0xbfc4c0, emissive: 0x303030 }), -0.6, 0.95, -2.02, false));
  B.add(jg); B.col.addCenter(JEEP.x, JEEP.z, 2.1, 4.2);
  B.lamp('for_jeepl', JEEP.x - 3, 2.3, JEEP.z + 3, { color: 0xffbb70, intensity: 8, distance: 12, on: true, kind: 'none', outdoor: true, flicker: 0.35 });
  const need = () => ['fuelCan', 'jeepBattery', 'jeepKey'].filter(i => !G.has(i));
  B.interactables.push({
    id: 'for_jeep', pos: new THREE.Vector3(JEEP.x - 1.5, 1.0, JEEP.z - 0.5), range: 2.6,
    label: () => (G.flags['driving'] ? null : need().length ? 'Inspect the jeep' : 'Start the jeep'),
    use: () => {
      const m = need();
      if (m.length) { audio.rattle([JEEP.x, 1, JEEP.z]); G.event('jeepMissing', m); } else G.event('jeepStart');
    },
  });
  B.zone('forJeep', JEEP.x - 9, JEEP.x + 9, JEEP.z - 8, JEEP.z + 8);
  B.readable('for_plate', 'j_plate', new THREE.Vector3(JEEP.x + 1.2, 1.0, JEEP.z - 2.1), 'Read the stencil');

  // ---------- eyes in the trees ----------
  const pairs: { x: number; z: number; y: number; ph: number }[] = [];
  let tr2 = 0;
  while (pairs.length < 70 && tr2++ < 2000) {
    const t = placed[Math.floor(rnd() * placed.length)]; if (!t) break;
    // only trees within 5–16 m of the trail
    let dmin = 1e9; for (let i = 0; i < TRAIL.length - 1; i++) dmin = Math.min(dmin, distSeg(t[0], t[1], TRAIL[i], TRAIL[i + 1]));
    if (dmin < 4.5 || dmin > 16) continue;
    pairs.push({ x: t[0], z: t[1], y: 1.5 + rnd() * 1.2, ph: rnd() * 10 });
  }
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3a22 });
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 4), eyeMat, pairs.length * 2);
  eyes.frustumCulled = false; B.add(eyes);
  const em = new THREE.Matrix4(), ez = new THREE.Matrix4(); ez.makeScale(0, 0, 0);
  for (let i = 0; i < pairs.length * 2; i++) eyes.setMatrixAt(i, ez);
  let acc = 0;
  B.updaters.push((dt, t) => {
    acc += dt; if (acc < 0.1) return; acc = 0;
    const g = G as any; const pl = g.p; if (!pl || pl.x < FOR_X) return;
    const fx = -Math.sin(pl.yaw), fz = -Math.cos(pl.yaw);
    for (let i = 0; i < pairs.length; i++) {
      const e = pairs[i]; const dx = e.x - pl.x, dz = e.z - pl.z, d = Math.hypot(dx, dz) || 1;
      const looked = d < 30 && (dx * fx + dz * fz) / d > 0.8;
      const vis = !looked && d > 5 && d < 34 && Math.sin(t * 0.8 + e.ph) > -0.55;
      // the eyes face the player: offset sideways across the line of sight
      const nx = -dz / d * 0.11, nz = dx / d * 0.11;
      for (let k = 0; k < 2; k++) {
        const sgn = k ? 1 : -1;
        if (vis) { em.makeTranslation(e.x - dx / d * 0.5 + nx * sgn, e.y, e.z - dz / d * 0.5 + nz * sgn); eyes.setMatrixAt(i * 2 + k, em); } else eyes.setMatrixAt(i * 2 + k, ez);
      }
    }
    eyes.instanceMatrix.needsUpdate = true;
  });
  void pairs;
}

function mergeGeo(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  // tiny local merge to avoid another import: bake into one non-indexed geometry
  const parts = list.map(g => g.toNonIndexed());
  let total = 0; for (const g of parts) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array as Float32Array, o * 3); nor.set(g.attributes.normal.array as Float32Array, o * 3); uv.set(g.attributes.uv.array as Float32Array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}
