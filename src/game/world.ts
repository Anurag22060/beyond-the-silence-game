import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, Door } from './builder';
import { buildCar, buildStreetLamp, bx, cyl, makeMats, mesh, M } from './models';
import type { TexSet } from './textures';
import type { GameAPI } from './types';
import { buildHouse } from './house';
import { buildCellar } from './cellar';
import { buildUpper, UPPER_X as UX } from './upper';
import { buildFacility, FAC_X } from './facility';
import { buildChamber, CH_X } from './chamber';
import { buildEchoes } from './echoes';
import { buildForest3, FOR_X, FOREST_INTERIORS } from './forest';
import { buildVillage2, buildMountains, newClearing, INTERIORS } from './village2';
import { audio } from './audio';
import { mergeStatic } from './merge';

import { chunkInstanced } from './chunk';
export interface WorldOpts { trees: number; quality: 'low' | 'medium' | 'high' }

export const BOUNDS = { minX: -76, maxX: 112, minZ: -84, maxZ: 72 };
export const HOUSE_BOX = { minX: -14, maxX: 14, minZ: -70.2, maxZ: -39.8 };
export const CELLAR_X = 80;
export { UPPER_X } from './upper';

let rngSeed = 90210;
const rnd = () => { rngSeed = (rngSeed * 16807) % 2147483647; return (rngSeed - 1) / 2147483646; };

export function buildWorld(G: GameAPI, T: TexSet, opts: WorldOpts) {
  rngSeed = 90210;
  const M = makeMats(T);
  const B = new Builder(G, M);

  // ---------------- ground, road ----------------
  B.plane(-200, -200, 200, 200, 0, M.ground, 4);
  B.plane(-2.6, -30, 2.6, 76, 0.015, M.road, 4);
  B.plane(-9, -14, 9, 0, 0.02, M.concrete, 3.5);          // village square
  B.plane(-3.2, -41, 3.2, -30, 0.02, M.concrete, 3);     // estate drive
  for (let i = 0; i < 18; i++) { // road centre dashes
    const d = bx(0.12, 0.01, 1.6, new THREE.MeshStandardMaterial({ color: 0x7a7660, roughness: 1 }), 0, 0.03, 70 - i * 5, 1, false); B.add(d);
  }

  // ---------------- forest (instanced) ----------------
  buildForest(B, M, opts);

  // scatter rocks & logs (cheap flavour)
  for (let i = 0; i < 40; i++) {
    const x = (rnd() - 0.5) * 140, z = -80 + rnd() * 150;
    if (nearClearing(x, z, 3)) continue;
    const r = 0.3 + rnd() * 0.9;
    const rock = mesh(new THREE.DodecahedronGeometry(r, 0), M.concrete, x, r * 0.4, z); rock.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3); rock.scale.y = 0.6; B.add(rock);
    B.col.addCenter(x, z, r * 1.4, r * 1.4);
  }

  // ---------------- the car ----------------
  const car = buildCar(M); car.position.set(3.4, 0, 57); car.rotation.y = Math.PI / 2; B.add(car);
  B.col.addCenter(3.4, 57, 1.9, 4.8);
  B.named.car = car;
  if (!G.flags['picked:car_flash']) {
    B.interactables.push({
      id: 'car_glovebox', pos: new THREE.Vector3(2.3, 1.0, 57.6), range: 2.4,
      label: () => (G.flags['car_opened'] ? null : 'Check glovebox'),
      use: () => {
        G.flags['car_opened'] = true; audio.click();
        G.give('battery', 1); G.flags['picked:car_flash'] = true; G.event('pickup', 'flashlight', 'car_flash');
      },
    });
  }
  B.readable('car_phone', 'car', new THREE.Vector3(2.6, 1.0, 56.2), 'Check phone');

  // ---------------- road lamps ----------------
  const lampPos: [number, number, number][] = [[-3.3, 0, 44], [3.3, 0, 28], [-3.3, 0, 14], [3.3, 0, -2]];
  lampPos.forEach(([x, , z], i) => {
    const { group } = buildStreetLamp(M);
    group.position.set(x, 0, z); group.rotation.y = x < 0 ? 0 : Math.PI; B.add(group);
    B.col.addCenter(x, z, 0.3, 0.3);
    const dirx = x < 0 ? 1 : -1;
    B.lamp('street' + i, x + dirx * 1.0, 4.35, z, { color: 0xa8c8ff, intensity: 18, distance: 16, on: i !== 0, kind: 'none', outdoor: true, flicker: 0.5 });
  });

  // ---------------- poster pole ----------------
  B.add(cyl(0.06, 0.07, 2.6, M.woodDark, 3.6, 1.3, 15.4, 6));
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshStandardMaterial({ color: 0xd6d0bc, roughness: 1 }));
  poster.position.set(3.55, 1.6, 15.4); poster.rotation.y = -Math.PI / 2; B.add(poster);
  B.readable('poster', 'poster', new THREE.Vector3(3.5, 1.6, 15.4), 'Read poster', () => G.event('poster'));

  // ---------------- village ----------------
  const husks: [number, number, number, number, number][] = [ // x, z, w, d, rotY (front faces road)
    [-16, -6, 7, 6, -Math.PI / 2], [16, -7, 7, 6.5, Math.PI / 2], [-17, -21, 7.5, 6, -Math.PI / 2],
    [17, -22, 6.5, 6.5, Math.PI / 2], [12.5, 12, 6, 5.5, Math.PI / 2], [-13, 6, 6, 5.5, -Math.PI / 2],
  ];
  husks.forEach(([x, z, w, d, r], i) => husk(B, M, 'husk' + i, x, z, w, d, r));
  // well
  const well = new THREE.Group(); well.position.set(0, 0, -7);
  well.add(cyl(1.0, 1.1, 0.9, M.concrete, 0, 0.45, 0, 14));
  well.add(cyl(0.8, 0.8, 0.02, M.black, 0, 0.88, 0, 14, false));
  for (const s of [-1, 1]) well.add(bx(0.1, 2.2, 0.1, M.woodDark, s * 0.95, 1.5, 0, 1));
  const wroof = bx(2.4, 0.1, 1.4, M.roof, 0, 2.6, 0, 2); wroof.rotation.z = 0; well.add(wroof);
  B.add(well); B.col.addCenter(0, -7, 2.2, 2.2);
  // old radio on the well rim
  const radio = bx(0.34, 0.22, 0.14, M.woodDark, 0.6, 1.0, -6.4, 1); B.add(radio); B.named.radioPos = new THREE.Vector3(0.6, 1.0, -6.4);
  B.add(mesh(new THREE.CircleGeometry(0.06, 8), M.metal, 0.6, 1.0, -6.32, false));
  // village sign
  const signG = new THREE.Group(); signG.position.set(-4.3, 0, 40);
  signG.add(cyl(0.05, 0.05, 2, M.woodDark, 0, 1, 0, 6)); signG.add(bx(1.4, 0.5, 0.06, M.woodDark, 0, 1.9, 0, 1)); signG.rotation.y = 0.3; B.add(signG);

  // ---------------- lodge ----------------
  buildLodge(B, M, G);

  // ---------------- estate: fence, gate, yard ----------------
  buildEstate(B, M, G);

  // ---------------- house & cellar ----------------
  buildHouse(B, M, G, T);
  buildCellar(B, M, G, T);
  buildUpper(B, M, G, T);
  buildFacility(B, M, G, T);
  buildVillage2(B, M, G);
  buildMountains(B);
  buildForest3(B, M, G, opts.trees);
  buildEchoes(B, G);
  buildChamber(B, M, G);

  B.named.mergeStats = mergeStatic(B.group);

  // ---------------- boundary ----------------
  const bd = BOUNDS;
  B.col.add(bd.minX - 4, bd.minZ - 4, bd.maxX + 4, bd.minZ);       // north
  B.col.add(bd.minX - 4, bd.maxZ, bd.maxX + 4, bd.maxZ + 4);       // south
  B.col.add(bd.minX - 4, bd.minZ, bd.minX, bd.maxZ);               // west
  B.col.add(bd.maxX, bd.minZ, bd.maxX + 4, bd.maxZ);               // east

  // ---------------- zones ----------------
  B.zone('roadMid', -8, 8, 28, 44);
  B.zone('village', -10, 10, -2, 14);
  B.zone('well', -4, 4, -11, -3);
  B.zone('gateArea', -6, 6, -34, -26);
  B.zone('yard', -8, 8, -40, -35);
  B.zone('houseEnter', -2.5, 2.5, -45, -41);
  B.zone('mirror', -2.9, 0, -44, -39.9, false);
  B.zone('study', -13, -4, -59, -51);
  B.zone('nursery', -13, -4, -69, -61);
  B.zone('dining', 4, 13, -49, -41);
  B.zone('kitchen', 4, 13, -59, -51);
  B.zone('living', -13, -4, -49, -41);
  B.zone('vestibule', -2.5, 2.5, -69, -61);
  B.zone('cellarEnter', CELLAR_X + 16, CELLAR_X + 24, 0, 9);
  B.zone('cellarCorridor', CELLAR_X + 18, CELLAR_X + 22, -18, -6);
  B.zone('breakerRoom', CELLAR_X + 14, CELLAR_X + 26, -31, -21);
  B.zone('tapeRoom', CELLAR_X + 14, CELLAR_X + 26, -47, -33);

  const surfaceAt = (x: number, z: number): 'dirt' | 'wood' | 'tile' | 'road' => {
    if (x >= CH_X) return 'tile';
    if (x > FOR_X) return 'dirt';
    if (x > FAC_X) return 'tile';
    if (x > UX) return 'wood';
    if (x > 33.4 && x < 46.6 && z > -5.7 && z < -2.3) return 'wood';
    for (const [a, b, c, d] of INTERIORS) if (x > a && x < b && z > c && z < d) return 'wood';
    if (x > CELLAR_X) return 'tile';
    if (x > -14 && x < 14 && z > -70 && z < -40) return (x > 3 && z < -50 && z > -60) ? 'tile' : 'wood';
    if (x > -15 && x < -9 && z > 25.5 && z < 30.5) return 'wood';
    if (Math.abs(x) < 2.6 && z > -30 && z < 76) return 'road';
    if (x > -9 && x < 9 && z > -14 && z < 0) return 'road';
    return 'dirt';
  };
  const indoorAt = (x: number, z: number): number => {
    if (x >= CH_X) return 1;
    if (x > FOR_X) { for (const [a, b, c, d] of FOREST_INTERIORS) if (x > a && x < b && z > c && z < d) return 1; return 0; }
    if (x > CELLAR_X) return 1;
    for (const [a, b, c, d] of INTERIORS) if (x > a && x < b && z > c && z < d) return 1;
    if (x > -14 && x < 14 && z > -70.1 && z < -39.9) return 1;
    if (x > -15 && x < -9 && z > 25.5 && z < 30.5) return 1;
    return 0;
  };

  const update = (dt: number, t: number) => {
    for (const d of B.doors) d.update(dt);
    for (const u of B.updaters) u(dt, t);
  };

  return { B, M, update, surfaceAt, indoorAt };
}

export type World = ReturnType<typeof buildWorld>;

function nearClearing(x: number, z: number, pad = 0): boolean {
  if (newClearing(x, z, pad)) return true;
  if (Math.abs(x) < 5 + pad && z > -32 && z < 76) return true;           // road
  if (Math.abs(x) < 26 + pad && z > -33 && z < 14) return true;          // village
  if (Math.abs(x) < 26 + pad && z > -82 && z <= -30) return true;        // estate
  if (x > -17 - pad && x < -7 + pad && z > 23 - pad && z < 33 + pad) return true; // lodge
  if (x > 1.5 - pad && x < 6.5 + pad && z > 53 - pad && z < 61 + pad) return true; // car
  return false;
}

function buildForest(B: Builder, M: M, opts: WorldOpts) {
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.34, 6, 7); trunkGeo.translate(0, 3, 0);
  const cones = [0, 1, 2].map(i => { const c = new THREE.ConeGeometry(2.3 - i * 0.55, 3.4, 8); c.translate(0, 3.2 + i * 1.7, 0); return c; });
  const canopyGeo = mergeGeometries(cones)!;
  // dead tree: trunk + bare branches
  const br: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const b = new THREE.CylinderGeometry(0.03, 0.09, 2.2, 5); b.translate(0, 1.1, 0);
    b.rotateZ(0.7 + rnd() * 0.5); b.rotateY(rnd() * Math.PI * 2); b.translate(0, 2.8 + rnd() * 3, 0); br.push(b);
  }
  const deadGeo = mergeGeometries([trunkGeo.clone(), ...br])!;
  const N = Math.round(opts.trees * 1.2);
  const pine = Math.floor(N * 0.78), dead = N - pine;
  const trunks = new THREE.InstancedMesh(trunkGeo, M.bark, pine);
  const canopy = new THREE.InstancedMesh(canopyGeo, M.leaves, pine);
  const deads = new THREE.InstancedMesh(deadGeo, M.bark, dead);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  let ip = 0, id = 0, tries = 0;
  const bd = BOUNDS;
  while ((ip < pine || id < dead) && tries++ < N * 12) {
    // denser toward the map edge
    const x = bd.minX + 2 + rnd() * (bd.maxX - bd.minX - 4), z = bd.minZ + 2 + rnd() * (bd.maxZ - bd.minZ - 4);
    if (nearClearing(x, z)) continue;
    const sc = 0.8 + rnd() * 0.9;
    q.setFromEuler(new THREE.Euler((rnd() - 0.5) * 0.06, rnd() * 6.28, (rnd() - 0.5) * 0.06));
    s.set(sc, sc * (0.9 + rnd() * 0.5), sc); p.set(x, 0, z);
    m4.compose(p, q, s);
    const isDead = id < dead && (ip >= pine || rnd() < 0.22);
    if (isDead) { deads.setMatrixAt(id++, m4); }
    else if (ip < pine) {
      trunks.setMatrixAt(ip, m4); canopy.setMatrixAt(ip, m4);
      const g = 0.7 + rnd() * 0.5; c.setRGB(g * 0.9, g, g * 0.95); canopy.setColorAt(ip, c);
      ip++;
    } else continue;
    B.col.addCenter(x, z, 0.8 * sc, 0.8 * sc);
  }
  trunks.count = ip; canopy.count = ip; deads.count = id;
  for (const m of [trunks, canopy, deads]) { m.castShadow = false; m.receiveShadow = false; m.instanceMatrix.needsUpdate = true; }
  if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
  for (const m of [trunks, canopy, deads]) for (const c of chunkInstanced(m)) B.add(c);
}

/** Non-enterable village house: boarded door, dark windows, gabled roof. */
function husk(B: Builder, M: M, id: string, x: number, z: number, w: number, d: number, rotY: number) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
  const H = 3.4;
  g.add(bx(w, H, d, i32(id) % 2 ? M.plaster : M.brick, 0, H / 2, 0, 2.5));
  // gable roof (prism)
  const sh = new THREE.Shape(); sh.moveTo(-d / 2 - 0.4, 0); sh.lineTo(d / 2 + 0.4, 0); sh.lineTo(0, 1.9); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: w + 0.8, bevelEnabled: false });
  const uv = rg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
  const roof = new THREE.Mesh(rg, M.roof); roof.rotation.y = Math.PI / 2; roof.position.set(-w / 2 - 0.4, H, 0); roof.castShadow = true; g.add(roof);
  // front (local +z): door + windows
  g.add(bx(1.1, 2.1, 0.08, M.woodDark, 0, 1.05, d / 2 + 0.03, 1.5));
  for (let i = 0; i < 3; i++) { const plank = bx(1.4, 0.12, 0.05, M.wood, 0, 0.6 + i * 0.5, d / 2 + 0.08, 1, false); plank.rotation.z = (i - 1) * 0.12; g.add(plank); }
  const glowMat = M.windowGlow.clone();
  const wins: [number, number][] = [[-w / 3, 0], [w / 3, 1]];
  for (const [wx, k] of wins) {
    g.add(bx(1.0, 1.1, 0.06, k === 1 ? glowMat : M.windowDark, wx, 1.9, d / 2 + 0.03, 1, false));
    g.add(bx(1.12, 0.07, 0.08, M.woodDark, wx, 2.5, d / 2 + 0.04, 1, false)); g.add(bx(1.12, 0.07, 0.08, M.woodDark, wx, 1.35, d / 2 + 0.04, 1, false));
    g.add(bx(0.06, 1.2, 0.08, M.woodDark, wx, 1.9, d / 2 + 0.04, 1, false));
  }
  g.add(bx(1.8, 0.2, 1.1, M.concrete, 0, 0.1, d / 2 + 0.6, 2));
  B.add(g);
  B.col.addCenter(x, z, Math.abs(Math.sin(rotY)) > 0.5 ? d : w, Math.abs(Math.sin(rotY)) > 0.5 ? w : d);
  // glowing window can be lit by events
  const wx = x + Math.sin(rotY) * (d / 2 + 0.4) + Math.cos(rotY) * (w / 3), wz = z + Math.cos(rotY) * (d / 2 + 0.4) - Math.sin(rotY) * (w / 3);
  const lamp = B.lamp(id + '_win', wx, 1.9, wz, { color: 0xffc070, intensity: 6, distance: 7, on: false, kind: 'none', outdoor: true });
  lamp.mats = [glowMat];
  B.named[id] = { x, z, rotY, w, d, win: new THREE.Vector3(wx, 1.9, wz), lamp };
}
function i32(s: string): number { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }

function buildLodge(B: Builder, M: M, G: GameAPI) {
  const x0 = -15, x1 = -9, z0 = 25.5, z1 = 30.5, H = 2.7;
  const th = 0.2;
  // walls: east wall has the door
  B.wall('z', x1, z0, z1, th, H, M.plaster, M.wallpaper2, [{ c: 28, w: 1.1, y0: 0, y1: 2.2, kind: 'door' }]);
  B.wall('z', x0, z0, z1, th, H, M.wallpaper2, M.plaster, [{ c: 28, w: 1.0, y0: 0.9, y1: 1.9, kind: 'window' }]);
  B.wall('x', z0, x0, x1, th, H, M.wallpaper2, M.plaster);
  B.wall('x', z1, x0, x1, th, H, M.plaster, M.wallpaper2, [{ c: -12, w: 1.0, y0: 0.9, y1: 1.9, kind: 'window' }]);
  B.plane(x0, z0, x1, z1, 0.02, M.planks, 2);
  B.plane(x0, z0, x1, z1, H, M.woodDark, 2, true);
  // roof
  const sh = new THREE.Shape(); sh.moveTo(-3.4, 0); sh.lineTo(3.4, 0); sh.lineTo(0, 1.4); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 6.8, bevelEnabled: false });
  const rr = new THREE.Mesh(rg, M.roof); rr.rotation.y = Math.PI / 2; rr.position.set(x0 - 0.4, H, (z0 + z1) / 2 - 0.0); rr.scale.set(0.82, 1, 1); B.add(rr);
  new Door(B, 'lodge', x1, 27.45, 'z', 1, 1.1, 1, null, M.wood);
  // door-side lamp is an oil lamp on the table
  B.lamp('lodge_lamp', -12, 1.15, 29.6, { color: 0xffa860, intensity: 6, distance: 8, on: true, kind: 'table', flicker: 0.25 });
  B.table(-12, 29.6, 1.3, 0.7, 0.76, M.wood);
  // cot
  B.bed('lodge_cot', -13.8, 26.8, 0, false, 0.9, 1.9, M.fabricBlue);
  // key board with hook and gate key
  const board = bx(1.2, 0.8, 0.05, M.woodDark, -14.85, 1.5, 28.0, 1); board.rotation.y = Math.PI / 2; B.add(board);
  if (!G.flags['picked:gatekey']) {
    const key = new THREE.Group();
    key.add(bx(0.05, 0.15, 0.015, M.metal, 0, 0, 0, 1, false)); key.add(mesh(new THREE.TorusGeometry(0.035, 0.012, 6, 8), M.metal, 0, 0.09, 0, false));
    key.position.set(-14.78, 1.5, 28.0); key.rotation.y = Math.PI / 2; B.add(key);
    B.pickup('gatekey', 'gateKey', new THREE.Vector3(-14.5, 1.5, 28.0), key, 1);
  }
  B.readable('lodge_note', 'lodge', new THREE.Vector3(-12, 0.85, 29.6), 'Read note');
  // shelf with battery
  B.bookshelf(-12, 30.35, Math.PI, 1.6);
  const bat = cyl(0.04, 0.04, 0.12, M.metal, -11.6, 1.28, 30.0, 8); B.add(bat);
  B.pickup('lodge_battery', 'battery', new THREE.Vector3(-11.6, 1.3, 30.0), bat, 1);
  // drawer with photograph piece A
  const dresser = bx(0.9, 0.9, 0.5, M.wood, -14.6, 0.45, 29.6, 1.5); B.add(dresser); B.col.addCenter(-14.6, 29.6, 0.9, 0.5);
  const dr = bx(0.8, 0.25, 0.04, M.woodDark, -14.35, 0.62, 29.6, 1, false); dr.rotation.y = Math.PI / 2; B.add(dr);
  B.container('lodge_drawer', new THREE.Vector3(-14.2, 0.7, 29.6), dr, 'x', 0.3, { item: 'photoA', label: 'Open drawer' });
  B.crate(-10, 26.4, 0.7);
  B.zone('lodgeIn', -14.5, -9.5, 26, 30, true);
}

function buildEstate(B: Builder, M: M, G: GameAPI) {
  // iron fence: instanced bars + rails + colliders
  const barGeo = new THREE.BoxGeometry(0.035, 2.0, 0.035);
  const barMat = M.metal;
  const segs: [number, number, number, number][] = [
    [-24, -30, -1.8, -30], [1.8, -30, 24, -30], [-24, -30, -24, -80], [24, -30, 24, -80], [-24, -80, 24, -80],
  ];
  let total = 0; for (const s of segs) total += Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 0.3);
  const bars = new THREE.InstancedMesh(barGeo, barMat, total + 8);
  const mm = new THREE.Matrix4(); let n = 0;
  for (const [ax, az, bx2, bz] of segs) {
    const len = Math.hypot(bx2 - ax, bz - az), cnt = Math.ceil(len / 0.3);
    for (let i = 0; i <= cnt && n < total + 8; i++) {
      const t = i / cnt;
      mm.makeTranslation(ax + (bx2 - ax) * t, 1.0, az + (bz - az) * t); bars.setMatrixAt(n++, mm);
    }
    const mx = (ax + bx2) / 2, mz = (az + bz) / 2, horiz = Math.abs(bz - az) < 0.01;
    const rail = bx(horiz ? len : 0.06, 0.06, horiz ? 0.06 : len, barMat, mx, 1.85, mz, 1, false); B.add(rail);
    const rail2 = bx(horiz ? len : 0.06, 0.06, horiz ? 0.06 : len, barMat, mx, 0.3, mz, 1, false); B.add(rail2);
    B.col.addCenter(mx, mz, horiz ? len : 0.3, horiz ? 0.3 : len);
  }
  bars.count = n; bars.instanceMatrix.needsUpdate = true; bars.frustumCulled = false; B.add(bars);
  // brick gate pillars
  for (const px of [-2.1, 2.1]) { B.add(bx(0.7, 3.0, 0.7, M.brick, px, 1.5, -30, 1.5)); B.add(bx(0.9, 0.2, 0.9, M.concrete, px, 3.1, -30, 1.5)); B.col.addCenter(px, -30, 0.8, 0.8); }
  B.lamp('gate_lamp', -2.1, 3.3, -29.4, { color: 0xffa860, intensity: 8, distance: 10, on: false, kind: 'candle', outdoor: true, flicker: 0.4 });

  // double gate (custom): two leaves swinging inward (north)
  const gateBox = B.col.add(-1.8, -30.1, 1.8, -29.9);
  const leaves: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const lf = new THREE.Group(); lf.position.set(s * 1.8, 0, -30);
    for (let i = 0; i < 6; i++) lf.add(bx(0.035, 2.0, 0.035, barMat, -s * (0.1 + i * 0.28), 1.0, 0, 1, false));
    lf.add(bx(1.8, 0.07, 0.07, barMat, -s * 0.9, 1.9, 0, 1, false)); lf.add(bx(1.8, 0.07, 0.07, barMat, -s * 0.9, 0.3, 0, 1, false));
    lf.add(bx(1.8, 0.05, 0.05, barMat, -s * 0.9, 1.1, 0, 1, false));
    lf.userData.keep = true; B.add(lf); leaves.push(lf);
  }
  const chain = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 6, 14), M.rust); chain.userData.keep = true; chain.position.set(0, 1.1, -30); B.add(chain);
  let open = !!G.flags['gate_open'], ang = open ? 1 : 0;
  gateBox.active = !open; if (open) chain.visible = false;
  const gp = new THREE.Vector3(0, 1.1, -29.4);
  B.named.gate = { pos: gp };
  B.interactables.push({
    id: 'gate', pos: gp, range: 3.0, box: gateBox,
    label: () => (open ? null : G.flags['unlocked:gate'] ? 'Open gate' : 'Chained gate'),
    use: () => {
      if (!G.flags['unlocked:gate']) {
        if (G.has('gateKey')) { G.flags['unlocked:gate'] = true; audio.click(); G.toast('The padlock falls away.'); }
        else { audio.rattle([0, 1, -30]); G.event('locked', 'gate'); return; }
      }
      open = true; G.flags['gate_open'] = true; gateBox.active = false; chain.visible = false;
      audio.metalDoor([0, 1.2, -30]); G.noise(0, -30, 10); G.event('gateOpen');
    },
  });
  B.updaters.push((dt) => {
    ang += ((open ? 1 : 0) - ang) * Math.min(1, dt * 1.6);
    leaves[0].rotation.y = ang * 1.5; leaves[1].rotation.y = -ang * 1.5;
  });

  // front yard: dead fountain, statue of a girl facing the house, gravel path, hedges
  const fountain = new THREE.Group(); fountain.position.set(0, 0, -35.5);
  fountain.add(cyl(1.5, 1.7, 0.5, M.concrete, 0, 0.25, 0, 16)); fountain.add(cyl(1.2, 1.2, 0.08, M.black, 0, 0.48, 0, 16, false));
  fountain.add(cyl(0.15, 0.25, 1.3, M.concrete, 0, 1.0, 0, 8));
  B.add(fountain); B.col.addCenter(0, -35.5, 3.2, 3.2);
  const statue = new THREE.Group(); statue.position.set(-9, 0, -35);
  statue.add(bx(0.8, 0.8, 0.8, M.concrete, 0, 0.4, 0, 1));
  statue.add(mesh(new THREE.CylinderGeometry(0.1, 0.3, 1.0, 10), M.concrete, 0, 1.3, 0));
  statue.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), M.concrete, 0, 1.95, 0));
  statue.add(mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.6, 6), M.concrete, 0.2, 1.5, 0.15)).rotation.z = 0.4;
  statue.userData.keep = true; statue.rotation.y = Math.PI * 0.85; B.add(statue); B.col.addCenter(-9, -35, 1, 1);
  B.named.statue = statue;
  for (let i = 0; i < 10; i++) {
    const sx = i < 5 ? -1 : 1, hx = sx * (6 + (i % 5) * 3), hz = -36 - (i % 2) * 0.5;
    if (Math.abs(hx) < 4) continue;
    const hdg = bx(2.4, 1.2, 0.8, M.leaves, hx, 0.6, hz - 2, 1.5); B.add(hdg); B.col.addCenter(hx, hz - 2, 2.4, 0.8);
  }
  // front steps and porch
  B.add(bx(4.4, 0.18, 1.6, M.concrete, 0, 0.09, -39.0, 2)); B.add(bx(3.4, 0.36, 0.9, M.concrete, 0, 0.18, -38.6, 2));
  for (const px of [-1.7, 1.7]) { B.add(cyl(0.2, 0.25, 3.4, M.concrete, px, 1.7, -38.5, 10)); B.col.addCenter(px, -38.5, 0.5, 0.5); }
  B.add(bx(4.4, 0.3, 1.8, M.woodDark, 0, 3.5, -38.8, 2));
  B.lamp('porch', 0, 2.9, -39.0, { color: 0xffa05a, intensity: 9, distance: 9, on: true, kind: 'hang', outdoor: true, flicker: 0.35 });
}
