import * as THREE from 'three';
import { Builder, Door } from './builder';
import { bx, cyl, mesh, M } from './models';
import type { GameAPI } from './types';
import { audio } from './audio';

/** Chapter 5: the Chamber (Level 3). Its own region at world x >= 640, centred on x = 700. */
export const CH_X = 640;
export const CX5 = 700;
export const CHAMBER_START = { x: CX5, z: -4, yaw: 0 };
const CH = 3.2;

export function buildChamber(B: Builder, M: M, G: GameAPI) {
  if (G.flags['chapter'] !== 5) return;
  const wm = M.concrete;
  const room = (x0: number, z0: number, x1: number, z1: number, floor: THREE.Material) => { B.plane(x0, z0, x1, z1, 0.02, floor, 3); B.plane(x0, z0, x1, z1, CH, M.concrete, 3, true); };
  const arch = (c: number, w = 3) => ({ c, w, y0: 0, y1: 2.6, kind: 'arch' as const });
  const dr = (c: number) => ({ c, w: 1.2, y0: 0, y1: 2.3, kind: 'door' as const });
  const W = (axis: 'x' | 'z', fixed: number, a: number, b: number, ops: any[] = []) => B.wall(axis, fixed, a, b, 0.2, CH, wm, wm, ops);
  const tube = (id: string, x: number, z: number, o: { intensity?: number; color?: number; flicker?: number; distance?: number } = {}) =>
    B.lamp(id, x, 2.9, z, { color: o.color ?? 0xdfeeff, intensity: o.intensity ?? 7, distance: o.distance ?? 12, on: true, kind: 'bulb', flicker: o.flicker ?? 0.4 });

  // ---------- shells ----------
  room(694, -10, 706, 0, M.tile);                  // landing under the hatch
  room(698.5, -30, 701.5, -10, M.concrete);        // corridor A
  room(684, -50, 716, -30, M.tile);                // hub (Hale's laboratory)
  room(668, -50, 684, -30, M.concrete);            // cells
  room(716, -50, 732, -30, M.tile);                // console room
  room(698.5, -70, 701.5, -50, M.concrete);        // corridor B
  room(678, -112, 722, -70, M.concrete);           // the chamber
  W('x', 0, 694, 706); W('z', 694, -10, 0); W('z', 706, -10, 0); W('x', -10, 694, 706, [arch(CX5)]);
  W('z', 698.5, -30, -10); W('z', 701.5, -30, -10);
  W('x', -30, 684, 716, [arch(CX5)]); W('x', -50, 684, 716, [arch(CX5)]);
  W('z', 684, -50, -30, [dr(-40)]); W('z', 716, -50, -30, [dr(-40)]);
  W('x', -30, 668, 684); W('x', -50, 668, 684); W('z', 668, -50, -30); W('z', 674, -50, -30, [dr(-40)]);
  W('x', -30, 716, 732); W('x', -50, 716, 732); W('z', 732, -50, -30);
  W('z', 698.5, -70, -50); W('z', 701.5, -70, -50);
  W('x', -70, 678, 722, [arch(CX5)]); W('z', 678, -112, -70); W('z', 722, -112, -70); W('x', -112, 678, 722);
  new Door(B, 'c5_west', 684, -40.6, 'z', 1, 1.2, 1, null, M.metal);
  new Door(B, 'c5_east', 716, -40.6, 'z', 1, 1.2, 1, null, M.metal);
  new Door(B, 'c5_cell', 674, -40.6, 'z', 1, 1.2, 1, 'cellKey', M.metal);

  // ---------- landing ----------
  tube('c5_l0', CX5, -5, { flicker: 0.6 });
  B.add(cyl(1.1, 1.1, 0.12, M.black, CX5, CH - 0.05, -5, 16, false));   // the open hatch above
  B.crate(703.6, -2.5, 0.8);
  B.pickup('c5_bat1', 'battery', new THREE.Vector3(703.6, 1.0, -2.5), null);
  B.zone('cLand', 694, 706, -10, 0);

  // ---------- corridor A ----------
  tube('c5_a1', CX5, -16, { flicker: 0.9, intensity: 5 }); tube('c5_a2', CX5, -26, { flicker: 0.6, intensity: 5 });

  // ---------- hub: Hale's laboratory ----------
  tube('c5_h1', 692, -40, { flicker: 0.5 }); tube('c5_h2', 708, -40, { flicker: 0.8, intensity: 6 });
  B.table(690, -46.5, 4.0, 1.0, 0.82, M.woodDark); B.table(710, -46.5, 4.0, 1.0, 0.82, M.metal);
  B.readable('c5_hale', 'c5_hale', new THREE.Vector3(690, 0.9, -46.5), 'Read the confession');
  B.readable('c5_board', 'c5_board', new THREE.Vector3(711, 0.9, -46.5), 'Read the letter');
  B.bookshelf(692, -49.78, 0, 2.6); B.crate(688, -32, 0.9); B.crate(712.4, -33, 0.8);
  B.wardrobe('c5_lock1', 685.5, -31, Math.PI, 'Hide in locker', M.metal);
  B.wardrobe('c5_lock2', 714.5, -49, 0, 'Hide in locker', M.metal);
  const key = new THREE.Group(); key.position.set(688, 0.9, -46.4);
  key.add(bx(0.2, 0.02, 0.06, M.metal, 0, 0, 0, 1, false)); key.add(cyl(0.06, 0.06, 0.02, M.metal, -0.12, 0, 0, 8, false)); B.add(key);
  B.pickup('c5_key', 'cellKey', new THREE.Vector3(688, 1.0, -46.4), key);
  B.zone('cHub', 686, 714, -48, -32);

  // ---------- cells ----------
  tube('c5_c1', 676, -40, { flicker: 0.7, intensity: 5, color: 0xc9d8ee });
  for (let i = 0; i < 3; i++) B.add(bx(0.05, 2.6, 0.05, M.metal, 678 + i * 2.2, 1.3, -49.7, 1, false));
  B.readable('c5_scratch', 'c5_mara', new THREE.Vector3(675.2, 1.3, -48.6), 'Read the scratches');
  // Mara (a dim figure in the cell)
  const mara = new THREE.Group(); mara.position.set(670.8, 0, -44);
  mara.add(cyl(0.22, 0.28, 0.9, new THREE.MeshStandardMaterial({ color: 0x6d1f1f, roughness: 1 }), 0, 0.5, 0, 8)); mara.add(mesh(new THREE.SphereGeometry(0.17, 10, 8), M.skin, 0, 1.15, 0));
  mara.add(bx(0.55, 0.12, 0.3, M.fabric, 0, 0.06, 0.35, 1, false)); mara.rotation.y = -0.6; mara.userData.keep = true; B.add(mara); B.col.addCenter(670.8, -44, 0.7, 0.7);
  B.add(bx(1.6, 0.3, 0.8, M.fabric, 670.5, 0.15, -46.5, 1));
  B.interactables.push({
    id: 'c5_maraTalk', pos: new THREE.Vector3(672, 1.0, -43.5), range: 2.8,
    label: () => (G.flags['maraFree'] ? null : G.has('cellKey') ? 'Free Mara' : 'Mara (the cell is locked)'),
    use: () => { if (G.flags['maraFree']) return; if (G.has('cellKey')) G.event('freeMara'); else G.event('maraLocked'); },
  });
  B.updaters.push(() => { mara.visible = true; });
  B.zone('cCells', 669, 683, -49, -31);

  // ---------- console room ----------
  tube('c5_k1', 724, -40, { flicker: 0.9, intensity: 6, color: 0xd6ffd9 });
  B.table(724, -48.6, 6.0, 1.0, 0.82, M.metal);
  const scr = new THREE.MeshBasicMaterial({ color: 0x1c5a38 });
  for (let i = 0; i < 4; i++) { B.add(bx(0.8, 0.5, 0.05, M.black, 721.5 + i * 1.6, 1.35, -49.4, 1, false)); B.add(mesh(new THREE.PlaneGeometry(0.7, 0.4), scr, 721.5 + i * 1.6, 1.35, -49.37, false)); }
  B.updaters.push((_d, t) => scr.color.setRGB(0.08 + Math.sin(t * 6) * 0.02, 0.33 + Math.sin(t * 2.7) * 0.06, 0.2));
  B.readable('c5_seal_doc', 'c5_seal', new THREE.Vector3(721, 0.9, -48.6), 'Read the procedure');
  const core = new THREE.Group(); core.position.set(727, 0.95, -44);
  const coreMat = new THREE.MeshStandardMaterial({ color: 0x113344, emissive: 0x2a9dff, emissiveIntensity: 1.4 });
  core.add(cyl(0.16, 0.16, 0.5, coreMat, 0, 0.25, 0, 10, false)); core.add(bx(0.5, 0.1, 0.5, M.metal, 0, -0.03, 0, 1, false)); B.add(core);
  B.add(bx(0.7, 0.9, 0.7, M.metal, 727, 0.45, -44, 1)); B.col.addCenter(727, -44, 0.7, 0.7);
  B.lamp('c5_corelight', 727, 1.6, -44, { color: 0x6fb8ff, intensity: 5, distance: 7, on: true, kind: 'none', flicker: 0.3 });
  B.pickup('c5_core', 'sealCore', new THREE.Vector3(727, 1.6, -44), core);
  B.crate(730, -32.5, 0.8); B.pickup('c5_band1', 'bandage', new THREE.Vector3(730, 1.0, -32.5), null);
  B.wardrobe('c5_lock3', 718, -31, Math.PI, 'Hide in locker', M.metal);
  B.zone('cCon', 718, 731, -48, -32);

  // ---------- corridor B ----------
  tube('c5_b1', CX5, -60, { flicker: 1.0, intensity: 5 });
  B.add(bx(0.1, 2.0, 0.6, M.rust, 698.65, 1.0, -56, 1, false));

  // ---------- the chamber ----------
  B.lamp('c5_red1', 686, 3.0, -76, { color: 0xff2a1e, intensity: 5, distance: 14, on: true, kind: 'bulb', flicker: 0.8 });
  B.lamp('c5_red2', 714, 3.0, -76, { color: 0xff2a1e, intensity: 5, distance: 14, on: true, kind: 'bulb', flicker: 0.8 });
  const glow = B.lamp('c5_listener', CX5, 1.0, -94, { color: 0x6fa8ff, intensity: 9, distance: 24, on: true, kind: 'none', flicker: 0.5 });
  void glow;
  for (const [px, pz] of [[684, -80], [716, -80], [684, -104], [716, -104]]) { B.add(cyl(0.6, 0.6, CH, M.concrete, px, CH / 2, pz, 10)); B.col.addCenter(px, pz, 1.2, 1.2); }
  // the pit and the Listener
  B.add(cyl(6.2, 6.2, 0.06, M.black, CX5, 0.03, -94, 28, false));
  const ring = mesh(new THREE.TorusGeometry(6.0, 0.18, 8, 36), M.metal, CX5, 0.12, -94, false); ring.rotation.x = Math.PI / 2; B.add(ring);
  B.col.addCenter(CX5, -94, 11.5, 11.5);
  const L = new THREE.Group(); L.position.set(CX5, 0, -94);
  const lm = new THREE.MeshStandardMaterial({ color: 0x05070d, emissive: 0x1a3c66, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.3 });
  const spire = mesh(new THREE.ConeGeometry(2.0, 8, 12), lm, 0, 4.0, 0, false); L.add(spire);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; const tn = mesh(new THREE.ConeGeometry(0.35, 5.2, 6), lm, Math.cos(a) * 2.4, 2.4, Math.sin(a) * 2.4, false); tn.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); L.add(tn); }
  L.userData.keep = true; B.add(L);
  B.updaters.push((_d, t) => {
    const s = 1 + Math.sin(t * 0.9) * 0.05; L.scale.set(s, 1 + Math.sin(t * 1.3) * 0.04, s); L.rotation.y = t * 0.08;
    lm.emissiveIntensity = 0.8 + Math.sin(t * 2.1) * 0.3 + (G.flags['sealReady'] ? 0.4 : 0);
  });
  // the console at the south edge of the pit
  B.add(bx(4.5, 1.0, 0.8, M.metal, CX5, 0.5, -80.6, 1)); B.col.addCenter(CX5, -80.6, 4.5, 0.8);
  const socketMat = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0xff2200, emissiveIntensity: 0.8 });
  B.add(mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12), socketMat, CX5, 1.03, -80.6, false));
  B.updaters.push(() => socketMat.emissive.setHex(G.flags['sealReady'] ? 0x2299ff : 0xff2200));
  const at = (id: string, x: number, label: () => string | null, ev: string) => B.interactables.push({ id, pos: new THREE.Vector3(x, 1.2, -79.6), range: 1.5, label, use: () => G.event(ev) });
  at('c5_socket', CX5, () => (G.flags['sealReady'] ? null : G.has('sealCore') ? 'Place the seal core in the socket' : 'An empty socket'), 'socket');
  at('c5_answer', CX5 - 1.7, () => 'Answer the voice', 'ending:answer');
  at('c5_seal', CX5 + 1.7, () => (G.flags['sealReady'] ? 'Seal the chamber from inside' : null), 'ending:seal');
  at('c5_together', CX5 + 3.2, () => (G.flags['sealReady'] && G.flags['maraFree'] ? 'Seal it from the hatch. Leave together.' : null), 'ending:together');
  B.readable('c5_plate', 'c5_plate', new THREE.Vector3(CX5 - 3.2, 1.2, -79.6), 'Read the plaque');
  B.wardrobe('c5_lock4', 679.4, -74, Math.PI / 2, 'Hide in locker', M.metal);
  B.zone('cPit', 686, 714, -86, -72);
  B.zone('cCorrB', 698, 702, -66, -56);
  void audio;

  // ---------- waypoints ----------
  const N: [string, number, number][] = [
    ['c5_land', CX5, -4], ['c5_a1', CX5, -16], ['c5_a2', CX5, -26],
    ['c5_h1', CX5, -33], ['c5_h2', 692, -38], ['c5_h3', 708, -38], ['c5_h4', CX5, -44], ['c5_h5', 690, -34], ['c5_h6', 710, -34],
    ['c5_wD', 684, -40], ['c5_eD', 716, -40],
    ['c5_cell1', 678, -38], ['c5_cell2', 678, -46], ['c5_cellD', 674, -40],
    ['c5_con1', 724, -38], ['c5_con2', 724, -45], ['c5_con3', 730, -36],
    ['c5_b1', CX5, -52], ['c5_b2', CX5, -62], ['c5_b3', CX5, -68],
    ['c5_p1', CX5, -74], ['c5_p2', 688, -78], ['c5_p3', 712, -78], ['c5_p4', 686, -92], ['c5_p5', 714, -92], ['c5_p6', 690, -106], ['c5_p7', 710, -106], ['c5_p8', CX5, -108],
  ];
  for (const [id, x, z] of N) B.wp(id, x, z, 'facility');
}
