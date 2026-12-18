import * as THREE from 'three';
import { Builder, Door } from './builder';
import { bx, cyl, mesh, M } from './models';
import type { TexSet } from './textures';
import type { GameAPI } from './types';
import { audio } from './audio';

/** Chapter 2: Sub-level 2, the listening facility. Its own area at world x ≈ 300. */
export const FAC_X = 250;          // x above this is the facility
export const FX = 300;
const CH = 3.0;

export const FACILITY_START = { x: FX, z: -3.5, yaw: 0 };
export const SPEAKERS = {
  dec: { x: 292, z: -21 },
  rec: { x: 280, z: -33 },
  gal: { x: 300, z: -70 },
};

export function buildFacility(B: Builder, M: M, G: GameAPI, _T: TexSet) {
  const wm = M.concrete;
  const room = (x0: number, z0: number, x1: number, z1: number, floor: THREE.Material) => {
    B.plane(x0, z0, x1, z1, 0.02, floor, 3); B.plane(x0, z0, x1, z1, CH, M.concrete, 3, true);
  };
  const arch = (c: number, w = 3) => ({ c, w, y0: 0, y1: 2.6, kind: 'arch' as const });
  const dr = (c: number) => ({ c, w: 1.2, y0: 0, y1: 2.3, kind: 'door' as const });
  const W = (axis: 'x' | 'z', fixed: number, a: number, b: number, ops: any[] = []) => B.wall(axis, fixed, a, b, 0.2, CH, wm, wm, ops);

  // ---------- shells ----------
  room(294, -10, 306, 0, M.tile);                         // lift lobby
  room(298.5, -30, 301.5, -10, M.concrete);               // corridor A
  room(284, -24, 298.5, -12, M.tile);                     // decontamination
  room(290, -44, 310, -30, M.tile);                       // sorting hall
  room(276, -44, 290, -30, M.planks);                     // records
  room(310, -44, 324, -30, M.tile);                       // control
  room(298.5, -58, 301.5, -44, M.concrete);               // corridor B
  room(288, -84, 312, -58, M.concrete);                   // listening gallery
  W('x', 0, 294, 306); W('z', 294, -10, 0); W('z', 306, -10, 0); W('x', -10, 294, 306, [arch(FX)]);
  W('z', 298.5, -30, -10, [dr(-18)]); W('z', 301.5, -30, -10);
  W('x', -12, 284, 298.5); W('x', -24, 284, 298.5); W('z', 284, -24, -12);
  W('x', -30, 290, 310, [arch(FX)]); W('z', 290, -44, -30, [dr(-37)]); W('z', 310, -44, -30, [dr(-37)]); W('x', -44, 290, 310, [arch(FX)]);
  W('x', -30, 276, 290); W('x', -44, 276, 290); W('z', 276, -44, -30);
  W('x', -30, 310, 324); W('x', -44, 310, 324); W('z', 324, -44, -30);
  W('z', 298.5, -58, -44); W('z', 301.5, -58, -44);
  W('x', -58, 288, 312, [arch(FX)]); W('z', 288, -84, -58); W('z', 312, -84, -58); W('x', -84, 288, 312);
  new Door(B, 'f_decon', 298.5, -18.6, 'z', 1, 1.2, 1, null, M.metal);
  new Door(B, 'f_rec', 290, -37.6, 'z', 1, 1.2, 1, null, M.metal);
  new Door(B, 'f_con', 310, -37.6, 'z', 1, 1.2, 1, null, M.metal);

  const tube = (id: string, x: number, z: number, o: { intensity?: number; color?: number; on?: boolean; flicker?: number; distance?: number } = {}) =>
    B.lamp(id, x, 2.75, z, { color: o.color ?? 0xdfeeff, intensity: o.intensity ?? 7, distance: o.distance ?? 12, on: o.on ?? true, kind: 'bulb', flicker: o.flicker ?? 0.35 });
  const sign = (x: number, y: number, z: number, rotY: number, w = 0.7, h = 0.45, color = 0xd8d4bc) => {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color, roughness: 1 })); p.position.set(x, y, z); p.rotation.y = rotY; B.add(p); return p;
  };
  const speaker = (x: number, z: number, rotY: number) => { const g = bx(0.5, 0.4, 0.2, M.black, x, 2.3, z, 1, false); g.rotation.y = rotY; B.add(g); B.add(cyl(0.12, 0.12, 0.05, M.metal, x, 2.3, z, 8, false)).rotation.x = Math.PI / 2; };

  // ================= lift lobby =================
  tube('f_l0', FX, -5, { flicker: 0.5 });
  B.add(bx(2.6, 2.6, 0.15, M.metal, FX, 1.3, -0.12, 1.5)); B.add(bx(0.05, 2.6, 0.05, M.black, FX, 1.3, -0.03, 1, false));
  B.interactables.push({ id: 'f_lift_back', pos: new THREE.Vector3(FX, 1.2, -1.2), range: 2.2, label: () => 'The lift you came down in', use: () => G.say([{ who: 'Elias', text: 'No buttons. No cable. It only goes one way.', dur: 3.4 }]) });
  B.table(295.6, -7, 0.5, 2.4, 0.45, M.woodDark);
  sign(294.12, 1.7, -4.6, Math.PI / 2, 0.8, 0.6);
  B.readable('f_welcome', 'f_welcome', new THREE.Vector3(294.5, 1.7, -4.6), 'Read the sign');
  B.crate(304.4, -3, 0.8);

  // ================= corridor A =================
  tube('f_a1', FX, -14, { flicker: 0.6 }); tube('f_a2', FX, -26, { on: true, flicker: 0.9, intensity: 5 });
  for (let i = 0; i < 3; i++) { const p = cyl(0.06, 0.06, 20, M.metal, 299.0 + i * 0.22, 2.75, -20, 8, false); p.rotation.x = Math.PI / 2; B.add(p); }
  const st = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.0), M.bloodStain); st.rotation.x = -Math.PI / 2; st.position.set(FX + 0.3, 0.03, -21); B.add(st);

  // ================= decontamination =================
  tube('f_d1', 291, -18, { flicker: 0.7 });
  for (let i = 0; i < 3; i++) { B.add(bx(1.1, 2.4, 0.06, M.metal, 286 + i * 1.8, 1.2, -23.4, 1.5)); B.col.addCenter(286 + i * 1.8, -23.4, 1.1, 0.2); }
  B.table(293.5, -13.2, 2.4, 0.5, 0.45, M.woodDark);
  B.wardrobe('f_lock1', 290, -12.45, Math.PI, 'Hide in locker', M.metal);
  speaker(SPEAKERS.dec.x, -23.85, 0);
  sign(298.35, 1.7, -22, -Math.PI / 2, 0.6, 0.4);
  B.readable('f_decon_note', 'f_decon', new THREE.Vector3(297.9, 1.7, -22), 'Read the notice');
  // relay 1
  const relay = (n: 1 | 2 | 3, x: number, z: number, rotY: number, nx: number, nz: number) => {
    const g = new THREE.Group(); g.position.set(x, 1.5, z); g.rotation.y = rotY;
    g.add(bx(0.14, 1.3, 0.9, M.metal, 0, 0, 0, 1, false));
    const ledMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0xff2200, emissiveIntensity: 0.9 });
    g.add(mesh(new THREE.SphereGeometry(0.045, 8, 8), ledMat, 0.1, 0.45, 0, false));
    for (let i = 0; i < 3; i++) g.add(bx(0.06, 0.18, 0.1, M.black, 0.08, 0.1 - i * 0.2, -0.25 + i * 0.25, 1, false));
    B.add(g);
    B.updaters.push(() => { ledMat.emissive.setHex(G.flags['relay' + n] ? 0x22ff55 : 0xff2200); });
    B.interactables.push({
      id: 'f_relay' + n, pos: new THREE.Vector3(nx, 1.4, nz), range: 2.3,
      label: () => (G.flags['relay' + n] ? null : 'Reset relay'),
      use: () => {
        if (G.flags['relay' + n]) return;
        G.flags['relay' + n] = true; audio.click(); audio.electrical([x, 1.5, z]); audio.thump(0.45, 52);
        G.noise(x, z, 26);               // resetting a relay hums loudly
        G.event('relay', n);
      },
    });
  };
  relay(1, 284.15, -18, Math.PI / 2, 285.2, -18);
  B.zone('fDecon', 285, 297, -23, -13);

  // ================= sorting hall =================
  tube('f_h1', 295, -37, { flicker: 0.5 }); tube('f_h2', 305, -37, { flicker: 0.8, intensity: 6 });
  B.crate(297, -34, 0.9); B.crate(303.5, -41, 0.9); B.crate(298, -34.9, 0.6);
  B.wardrobe('f_lock2', 306, -43.55, 0, 'Hide in locker', M.metal);
  B.add(bx(0.6, 0.6, 0.6, M.rust, 292.5, 0.3, -31.2, 1.5)); B.col.addCenter(292.5, -31.2, 0.6, 0.6);
  const hs = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.7), new THREE.MeshStandardMaterial({ color: 0xcfc8a8, roughness: 1 })); hs.position.set(FX, 2.2, -43.88); B.add(hs);
  B.zone('fHub', 291, 309, -43, -31);

  // ================= records =================
  tube('f_r1', 282, -37, { flicker: 0.4 });
  B.bookshelf(280, -43.78, 0, 2.4); B.bookshelf(285, -43.78, 0, 2.4);
  B.bookshelf(276.22, -33.5, Math.PI / 2, 2.0); B.bookshelf(276.22, -40.5, Math.PI / 2, 2.0);
  B.table(283, -34.6, 1.8, 0.9, 0.78, M.woodDark);
  B.readable('f_subject', 'f_subject', new THREE.Vector3(282.6, 0.86, -34.6), 'Read the file');
  B.readable('f_hollow_doc', 'f_hollow', new THREE.Vector3(283.8, 0.86, -34.4), 'Read the memo');
  B.wardrobe('f_lock3', 287, -30.45, Math.PI, 'Hide in locker', M.metal);
  speaker(SPEAKERS.rec.x, -30.15, 0);
  relay(2, 276.15, -37, Math.PI / 2, 277.2, -37);
  B.zone('fRecords', 277, 289, -43, -31);

  // ================= control room =================
  tube('f_c1', 317, -37, { flicker: 0.9, intensity: 6 });
  B.table(317, -43.0, 5.0, 1.0, 0.82, M.metal);
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x1c5a38 });
  for (let i = 0; i < 4; i++) { B.add(bx(0.7, 0.45, 0.05, M.black, 315 + i * 1.1, 1.3, -43.45, 1, false)); B.add(mesh(new THREE.PlaneGeometry(0.6, 0.35), screenMat, 315 + i * 1.1, 1.3, -43.42, false)); }
  B.updaters.push((_dt, t) => { screenMat.color.setRGB(0.08 + Math.sin(t * 7) * 0.02, 0.33 + Math.sin(t * 3.1) * 0.06, 0.2); });
  B.readable('f_mara_note', 'f_mara', new THREE.Vector3(319.5, 0.9, -42.7), 'Read the note');
  const castBtn = (id: 'dec' | 'rec' | 'gal', x: number, label: string) => {
    B.add(bx(0.22, 0.1, 0.22, M.rust, x, 0.87, -42.6, 1, false));
    B.interactables.push({
      id: 'f_cast_' + id, pos: new THREE.Vector3(x, 0.95, -42.4), range: 1.6,
      label: () => ((G.flags['castCool'] ?? 0) > ((G as any).time ?? 0) ? null : label),
      use: () => G.event('cast', id),
    });
  };
  castBtn('dec', 313.4, 'Broadcast tone: Decontamination'); castBtn('rec', 315.1, 'Broadcast tone: Records'); castBtn('gal', 316.8, 'Broadcast tone: Gallery');
  B.wardrobe('f_lock4', 312.5, -43.55, 0, 'Hide in locker', M.metal);
  relay(3, 323.85, -37, -Math.PI / 2, 322.8, -37);
  B.zone('fControl', 311, 323, -43, -31);

  // ================= corridor B =================
  tube('f_b1', FX, -51, { flicker: 1.0, intensity: 5 });
  for (let i = 0; i < 3; i++) { const p = cyl(0.06, 0.06, 14, M.metal, 299.0 + i * 0.22, 2.75, -51, 8, false); p.rotation.x = Math.PI / 2; B.add(p); }

  // ================= listening gallery =================
  B.lamp('f_g_red', FX, 2.8, -62, { color: 0xff2a1e, intensity: 5, distance: 12, on: true, kind: 'bulb', flicker: 0.9 });
  tube('f_g2', FX, -72, { intensity: 4.5, flicker: 1.0, distance: 14, color: 0xc9d8ee });
  B.lamp('f_g_red2', FX, 2.8, -80, { color: 0xff2a1e, intensity: 4.5, distance: 12, on: true, kind: 'bulb', flicker: 0.7 });
  for (const [px, pz] of [[292, -64], [308, -64], [292, -74], [308, -74]]) { B.add(cyl(0.5, 0.5, CH, M.concrete, px, CH / 2, pz, 10)); B.col.addCenter(px, pz, 1.0, 1.0); }
  for (const [bxx, bzz] of [[297, -69.5], [303, -69.5], [297, -74.5], [303, -74.5]]) {
    B.add(bx(2.4, 1.0, 0.3, M.woodDark, bxx, 0.5, bzz, 1.5)); B.col.addCenter(bxx, bzz, 2.4, 0.3);
    B.add(bx(0.7, 0.05, 0.4, M.black, bxx, 1.05, bzz + 0.3, 1, false));
  }
  speaker(SPEAKERS.gal.x, -83.85, 0);
  B.wardrobe('f_lock5', 288.42, -62, Math.PI / 2, 'Hide in locker', M.metal);
  B.wardrobe('f_lock6', 311.58, -80, -Math.PI / 2, 'Hide in locker', M.metal);
  const gr = new THREE.Group(); gr.position.set(FX, 0, -72);       // the 'ear': a lattice floor drain
  gr.add(cyl(1.3, 1.3, 0.05, M.black, 0, 0.03, 0, 24, false)); gr.add(mesh(new THREE.TorusGeometry(1.3, 0.07, 6, 28), M.metal, 0, 0.05, 0, false)).rotation.x = Math.PI / 2; B.add(gr);
  // the lift (north end)
  const liftDoor = bx(2.4, 2.6, 0.18, M.metal, FX, 1.3, -83.5, 1.5); B.add(liftDoor);
  B.add(bx(0.18, 0.3, 0.1, M.black, 302, 1.3, -83.35, 1, false));
  B.interactables.push({
    id: 'f_lift', pos: new THREE.Vector3(FX, 1.2, -82.4), range: 2.4,
    label: () => (G.flags['liftPowered'] ? 'Call the lift' : 'Lift (no power)'),
    use: () => { if (!G.flags['liftPowered']) { audio.rattle([FX, 1.2, -83.5]); G.toast('Dead. Three relays feed it.'); } else G.event('liftCall'); },
  });
  sign(298.4, 1.8, -83.78, 0, 0.7, 0.45);
  B.readable('f_lift_note', 'f_lift', new THREE.Vector3(298.4, 1.8, -83.2), 'Read the plaque');
  B.zone('fGallery', 289, 311, -83, -60);

  // ---------- waypoints (patrol graph) ----------
  const N: [string, number, number][] = [
    ['f_lobby', FX, -4], ['f_a1', FX, -14], ['f_a2', FX, -26], ['f_decC', FX, -18], ['f_decI', 296.5, -18],
    ['f_dec1', 291, -18], ['f_dec2', 288, -14.5], ['f_dec3', 293, -22],
    ['f_h1', FX, -33], ['f_h2', 293, -40], ['f_h3', 307, -40], ['f_h4', FX, -41], ['f_recD', 290, -37], ['f_conD', 310, -37],
    ['f_rec1', 283, -38.5], ['f_rec2', 279, -32.5], ['f_rec3', 283, -42],
    ['f_con1', 317, -37], ['f_con2', 321, -32.5], ['f_con3', 317, -41],
    ['f_b1', FX, -48], ['f_b2', FX, -54],
    ['f_gal1', FX, -62], ['f_gal2', 294, -67], ['f_gal3', 306, -67], ['f_gal4', FX, -72], ['f_gal5', 296, -78], ['f_gal6', 304, -78], ['f_gal7', FX, -80.5],
  ];
  for (const [id, x, z] of N) B.wp(id, x, z, 'facility');
  void G;
}
