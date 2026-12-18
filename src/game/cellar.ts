import * as THREE from 'three';
import { Builder } from './builder';
import { bx, cyl, mesh, M } from './models';
import type { TexSet } from './textures';
import type { GameAPI } from './types';
import { audio } from './audio';
import { LINES } from './data';

const CX = 100;      // cellar centre line (world x)
const CH = 3.0;

export function buildCellar(B: Builder, M: M, G: GameAPI, _T: TexSet) {
  const wm = M.concrete;
  // ---------- shell ----------
  const room = (x0: number, z0: number, x1: number, z1: number, floor: THREE.Material) => {
    B.plane(x0, z0, x1, z1, 0.02, floor, 3); B.plane(x0, z0, x1, z1, CH, M.concrete, 3, true);
  };
  room(96, 0, 104, 8, M.tile);
  room(98.5, -20, 101.5, 0, M.concrete);
  room(93, -32, 107, -20, M.tile);
  room(93, -48, 107, -32, M.concrete);
  // R0 (entry)
  B.wall('x', 8, 96, 104, 0.2, CH, wm, wm);
  B.wall('z', 96, 0, 8, 0.2, CH, wm, wm);
  B.wall('z', 104, 0, 8, 0.2, CH, wm, wm);
  B.wall('x', 0, 96, 104, 0.2, CH, wm, wm, [{ c: CX, w: 3, y0: 0, y1: 2.6, kind: 'arch' }]);
  // corridor
  B.wall('z', 98.5, -20, 0, 0.2, CH, wm, wm);
  B.wall('z', 101.5, -20, 0, 0.2, CH, wm, wm);
  // R1 breaker room
  B.wall('x', -20, 93, 107, 0.2, CH, wm, wm, [{ c: CX, w: 3, y0: 0, y1: 2.6, kind: 'arch' }]);
  B.wall('z', 93, -32, -20, 0.2, CH, wm, wm);
  B.wall('z', 107, -32, -20, 0.2, CH, wm, wm);
  B.wall('x', -32, 93, 107, 0.2, CH, wm, wm, [{ c: CX, w: 2.2, y0: 0, y1: 2.6, kind: 'arch' }]);
  // R2 tape room
  B.wall('z', 93, -48, -32, 0.2, CH, wm, wm);
  B.wall('z', 107, -48, -32, 0.2, CH, wm, wm);
  B.wall('x', -48, 93, 107, 0.2, CH, wm, wm);

  // ---------- entry: steps going up ----------
  for (let i = 0; i < 7; i++) B.add(bx(2.4, 0.22 * (i + 1), 0.5, M.concrete, CX, 0.11 * (i + 1), 7.7 - i * 0.5, 2));
  B.col.add(CX - 1.2, 6.9, CX + 1.2, 7.95);
  B.interactables.push({
    id: 'stairs_up', pos: new THREE.Vector3(CX, 1.2, 6.3), range: 2.0,
    label: () => 'Climb the stairs',
    use: () => G.event('ascend'),
  });
  B.lamp('c_entry_bulb', CX, 2.6, 4, { color: 0xffd9a0, intensity: 7, distance: 10, on: false, kind: 'bulb', needsPower: true, flicker: 0.3 });
  B.add(bx(0.4, 0.6, 0.3, M.rust, 97, 0.3, 1.2, 1)); B.col.addCenter(97, 1.2, 0.5, 0.4);
  for (let i = 0; i < 3; i++) { const p = cyl(0.07, 0.07, 8.2, M.metal, 96.3 + i * 0.001, 2.6 - i * 0.18, 4, 8, false); p.rotation.x = Math.PI / 2; B.add(p); }

  // ---------- corridor ----------
  for (let i = 0; i < 3; i++) B.lamp('c_c' + i, CX, 2.6, -4 - i * 6.5, { color: 0xffd9a0, intensity: 7, distance: 10, on: false, kind: 'bulb', needsPower: true, flicker: 0.4 });
  for (let i = 0; i < 3; i++) { const p = cyl(0.06, 0.06, 20, M.metal, 99.0 + i * 0.22, 2.8, -10, 8, false); p.rotation.x = Math.PI / 2; B.add(p); }
  for (let i = 0; i < 6; i++) B.add(bx(0.06, 0.5, 0.06, M.rust, 99.0, 2.55, -2 - i * 3.2, 1, false));
  // blood-ish stains + a wheelchair-like stretcher
  const st = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.2), M.bloodStain); st.rotation.x = -Math.PI / 2; st.position.set(CX + 0.3, 0.03, -13); B.add(st);
  B.bed('c_gurney', 101.0, -6.4, 0, false, 0.7, 1.9, M.fabricBlue);
  B.wardrobe('c_locker', 98.91, -9.4, Math.PI / 2, 'Hide in locker', M.metal);
  B.add(mesh(new THREE.PlaneGeometry(0.4, 0.5), new THREE.MeshStandardMaterial({ color: 0xc9c2a0, roughness: 1 }), 101.4, 1.5, -15, false)).rotation.y = -Math.PI / 2;

  // ---------- breaker room ----------
  B.lamp('c_emergency', 106.3, 2.4, -22, { color: 0xff2a1e, intensity: 4, distance: 9, on: true, kind: 'bulb', flicker: 0.9 });
  B.lamp('c_r1', CX, 2.7, -26, { color: 0xffd9a0, intensity: 8, distance: 12, on: false, kind: 'bulb', needsPower: true, flicker: 0.3 });
  // breaker panel on the west wall
  const panel = new THREE.Group(); panel.position.set(93.15, 1.5, -26);
  panel.add(bx(0.12, 1.2, 0.9, M.metal, 0, 0, 0, 1, false));
  panel.add(bx(0.05, 0.12, 0.12, M.black, 0.08, 0.3, 0, 1, false));
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff2200, emissiveIntensity: 0.6 });
  const led = mesh(new THREE.SphereGeometry(0.035, 6, 6), slotMat, 0.08, 0.5, -0.3, false); panel.add(led);
  B.add(panel);
  B.updaters.push(() => { slotMat.emissive.setHex(G.flags['power'] ? 0x22ff55 : 0xff2200); });
  B.interactables.push({
    id: 'breaker', pos: new THREE.Vector3(94.0, 1.5, -26), range: 2.4,
    label: () => (G.flags['power'] ? null : G.has('fuse') ? 'Install fuse' : 'Breaker panel'),
    use: () => {
      if (G.has('fuse')) { G.take('fuse'); G.setFlag('power', true); audio.powerOn(); G.event('power'); }
      else G.say(LINES.noFuse);
    },
  });
  // the grate (the "ear")
  const grate = new THREE.Group(); grate.position.set(CX, 0, -26);
  grate.add(cyl(1.3, 1.3, 0.05, M.black, 0, 0.03, 0, 24, false));
  grate.add(mesh(new THREE.TorusGeometry(1.3, 0.07, 6, 28), M.metal, 0, 0.05, 0, false)).rotation.x = Math.PI / 2;
  for (let i = -3; i <= 3; i++) grate.add(bx(0.05, 0.03, 2.4 * Math.cos(Math.asin(i / 3.6)), M.metal, i * 0.34, 0.06, 0, 1, false));
  B.add(grate); B.named.grate = new THREE.Vector3(CX, 0.2, -26);
  for (const [x, z] of [[105.8, -28], [94.2, -30.5], [105.8, -22.5]]) { B.add(cyl(0.4, 0.4, 0.9, M.rust, x, 0.45, z, 12)); B.col.addCenter(x, z, 0.8, 0.8); }
  B.wardrobe('c_locker2', 106.58, -29.5, -Math.PI / 2, 'Hide in locker', M.metal);
  // steel door (slides up)
  const steel = bx(2.2, 2.6, 0.18, M.metal, CX, 1.3, -32, 1.5); steel.userData.keep = true; B.add(steel);
  const steelBox = B.col.add(CX - 1.1, -32.1, CX + 1.1, -31.9, true);
  let sOpen = !!G.flags['steelOpen']; if (sOpen) { steel.position.y = 3.9; steelBox.active = false; }
  B.updaters.push((dt) => { steel.position.y += ((sOpen ? 3.9 : 1.3) - steel.position.y) * Math.min(1, dt * 1.2); });
  B.interactables.push({
    id: 'steel_door', pos: new THREE.Vector3(CX, 1.2, -30.6), range: 2.4, box: steelBox,
    label: () => (sOpen ? null : G.flags['power'] ? 'Open steel door' : 'Steel door (no power)'),
    use: () => {
      if (!G.flags['power']) { audio.rattle([CX, 1, -32]); G.toast('Dead. The lock is electric.'); return; }
      sOpen = true; G.flags['steelOpen'] = true; steelBox.active = false; audio.metalDoor([CX, 1.2, -32]); G.noise(CX, -31, 22); G.event('steelOpen');
    },
  });

  // ---------- tape room ----------
  B.wardrobe('c_locker3', 106.58, -37.5, -Math.PI / 2, 'Hide in locker', M.metal);
  B.lamp('c_r2', CX, 2.7, -40, { color: 0xffe2b0, intensity: 8, distance: 13, on: false, kind: 'bulb', needsPower: true, flicker: 0.2 });
  B.table(CX, -44.3, 2.2, 0.9, 0.78, M.woodDark);
  const rec = new THREE.Group(); rec.position.set(CX - 0.3, 0.82, -44.3);
  rec.add(bx(0.4, 0.14, 0.26, M.black, 0, 0.07, 0, 1, false)); rec.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), M.metal, -0.1, 0.15, 0, false)); rec.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), M.metal, 0.1, 0.15, 0, false));
  B.add(rec);
  B.add(mesh(new THREE.PlaneGeometry(0.22, 0.14), new THREE.MeshStandardMaterial({ color: 0xcdc19a, roughness: 1 }), CX + 0.5, 0.815, -44.2, false)).rotation.x = -Math.PI / 2;
  B.interactables.push({
    id: 'tape', pos: new THREE.Vector3(CX, 1.0, -43.6), range: 2.4,
    label: () => (G.flags['tapePlayed'] || G.flags['chapter'] === 4 ? null : 'Play the cassette'),
    use: () => { G.flags['tapePlayed'] = true; G.event('tape'); },
  });
  // investigation board (Mara's work): photos + red thread
  const board = bx(3.2, 1.6, 0.06, M.woodDark, 93.2, 1.6, -40, 1.5); board.rotation.y = Math.PI / 2; B.add(board);
  const red = new THREE.LineBasicMaterial({ color: 0xaa2222 });
  const pts: THREE.Vector3[] = [];
  const photos: THREE.Vector3[] = [];
  for (let i = 0; i < 9; i++) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26), new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.1, 0.1, 0.45 + Math.random() * 0.2), roughness: 1 }));
    const pz = -41.2 + (i % 3) * 1.2, py = 2.1 - Math.floor(i / 3) * 0.55;
    p.position.set(93.27, py, pz); p.rotation.y = Math.PI / 2; p.rotation.z = (Math.random() - 0.5) * 0.3; B.add(p); photos.push(p.position.clone());
  }
  [0, 4, 2, 6, 8, 1, 5, 3, 7, 0].forEach(i => pts.push(photos[i].clone().add(new THREE.Vector3(0.03, 0, 0))));
  B.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), red));
  // mattress + sleeping bag, empty cans (Mara lived here)
  B.bed('mara_bed', 95.4, -35.4, Math.PI / 2, false, 0.9, 1.9, M.fabric);
  for (let i = 0; i < 4; i++) B.add(cyl(0.05, 0.05, 0.11, M.metal, 96.5 + i * 0.2, 0.06, -45.4 + (i % 2) * 0.3, 8, false));
  // sealed hatch at the north end — hook for Chapter 2
  const hatch = new THREE.Group(); hatch.position.set(CX, 1.3, -47.88);
  hatch.add(mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.14, 24), M.metal, 0, 0, 0)).rotation.x = Math.PI / 2;
  hatch.add(mesh(new THREE.TorusGeometry(0.85, 0.05, 8, 24), M.rust, 0, 0, 0.08, false));
  for (let i = 0; i < 6; i++) { const b = cyl(0.06, 0.06, 0.12, M.rust, Math.cos(i * 1.047) * 1.0, Math.sin(i * 1.047) * 1.0, 0.1, 8, false); b.rotation.x = Math.PI / 2; hatch.add(b); }
  B.add(hatch);
  B.interactables.push({
    id: 'hatch', pos: new THREE.Vector3(CX, 1.2, -46.9), range: 2.4,
    label: () => 'Sealed hatch',
    use: () => G.event('hatch'),
  });

  // ---------- cellar waypoints ----------
  const C: [string, number, number][] = [
    ['c_entry', CX, 4], ['c_c1', CX, -4], ['c_c2', CX, -11], ['c_c3', CX, -18], ['c_r1', CX, -24], ['c_r1w', 95, -27], ['c_r1e', 105, -24],
    ['c_door', CX, -30], ['c_r2', CX, -38], ['c_r2w', 96, -42], ['c_r2e', 105, -44],
  ];
  for (const [id, x, z] of C) B.wp(id, x, z, 'cellar');
  B.links.push(['stairTop', 'c_entry']);
  void G;
}
