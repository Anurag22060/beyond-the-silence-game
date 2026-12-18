import * as THREE from 'three';
import { Builder, Door } from './builder';
import { bx, cyl, mesh, M } from './models';
import type { TexSet } from './textures';
import type { GameAPI } from './types';
import { audio } from './audio';

/** The Hale house, upper floor. Built as its own area (world x offset +200) like the cellar; reached by the kitchen back stairs. */
export const UPPER_X = 150;      // x above this (and below nothing) is the upper floor
export const OX = 200;
const H = 3.2;

export function buildUpper(B: Builder, M: M, G: GameAPI, _T: TexSet) {
  const X0 = OX - 14, X1 = OX + 14, ZF = -40, ZB = -70;
  const x = (v: number) => v + OX;
  // ---------- floors / ceiling / shell ----------
  B.plane(X0, ZB, X1, ZF, 0.02, M.planks, 3);
  B.plane(x(3), -60, X1, -50, 0.03, M.tile, 3);
  B.plane(X0, ZB, X1, ZF, H, M.woodDark, 3, true);
  B.wall('x', ZF, X0, X1, 0.3, H, M.plaster, M.wallpaper);
  B.wall('x', ZB, X0, X1, 0.3, H, M.wallpaper2, M.plaster);
  B.wall('z', X0, ZB, ZF, 0.3, H, M.wallpaper2, M.plaster);
  B.wall('z', X1, ZB, ZF, 0.3, H, M.plaster, M.wallpaper);
  // boarded windows (planks over dark glass) so the void outside is never visible
  for (const z of [-45, -55, -65]) for (const sx of [X0 + 0.2, X1 - 0.2]) {
    B.add(bx(0.06, 1.6, 1.3, M.woodDark, sx, 1.7, z, 1.5, false));
    for (let i = 0; i < 4; i++) B.add(bx(0.09, 0.16, 1.5, M.wood, sx + (sx < OX ? 0.02 : -0.02), 1.15 + i * 0.32, z, 1.5, false)).rotation.x = (i % 2 ? 0.05 : -0.04);
  }
  const dw = (c: number) => ({ c, w: 1.2, y0: 0, y1: 2.3, kind: 'door' as const });
  B.wall('z', x(-3), ZB, ZF, 0.2, H, M.wallpaper, M.wallpaper2, [dw(-45), dw(-55), dw(-65)]);
  B.wall('z', x(3), ZB, ZF, 0.2, H, M.wallpaper, M.wallpaper, [dw(-45), dw(-55), dw(-65)]);
  B.wall('x', -50, X0, x(-3), 0.2, H, M.wallpaper2, M.wallpaper2);
  B.wall('x', -60, X0, x(-3), 0.2, H, M.wallpaper2, M.wallpaper2);
  B.wall('x', -50, x(3), X1, 0.2, H, M.wallpaper, M.wallpaper);
  B.wall('x', -60, x(3), X1, 0.2, H, M.wallpaper, M.wallpaper);
  // ---------- doors ----------
  new Door(B, 'u_lib', x(-3), -45.6, 'z', 1, 1.2, -1);
  new Door(B, 'u_lab', x(-3), -55.6, 'z', 1, 1.2, -1);
  new Door(B, 'u_play', x(-3), -65.6, 'z', 1, 1.2, -1);
  new Door(B, 'u_guest', x(3), -45.6, 'z', 1, 1.2, 1);
  new Door(B, 'u_bath', x(3), -55.6, 'z', 1, 1.2, 1);
  new Door(B, 'u_ines', x(3), -65.6, 'z', 1, 1.2, 1, 'masterKey', M.woodDark);

  // ---------- landing / corridor ----------
  B.lamp('u_hall1', x(0), 2.75, -46, { color: 0xffae66, intensity: 6, distance: 11, on: true, kind: 'hang', flicker: 0.35 });
  B.lamp('u_hall2', x(0), 2.75, -57, { color: 0xffb77a, intensity: 5, distance: 10, on: true, kind: 'hang', flicker: 0.5 });
  B.rug(x(0), -52, 2.2, 14, 0x2a1a22);
  B.painting(x(-2.87), 1.9, -50, Math.PI / 2, 0.8, 1.1, M.painting);
  B.painting(x(2.87), 1.9, -60, -Math.PI / 2, 0.8, 1.1, M.painting);
  B.table(x(-2.4), -48.6, 0.5, 1.0, 0.8, M.woodDark);
  // stairwell down (north end): a black opening with a rail
  B.add(bx(3.4, 0.05, 1.7, M.black, x(0), 0.035, -69.1, 1, false));
  B.add(bx(3.4, 0.08, 0.08, M.woodDark, x(0), 0.95, -68.25, 1, false));
  for (const px of [-1.6, -0.8, 0, 0.8, 1.6]) B.add(bx(0.07, 0.95, 0.07, M.woodDark, x(px), 0.5, -68.25, 1, false));
  B.col.add(x(-1.8), -70, x(1.8), -68.3);
  B.interactables.push({
    id: 'back_stairs_down', pos: new THREE.Vector3(x(0), 1.1, -67.4), range: 1.9,
    label: () => 'Go down the back stairs',
    use: () => G.event('descendUp'),
  });
  B.lamp('u_stair_bulb', x(0), 2.6, -67.6, { color: 0xffa060, intensity: 3, distance: 6, on: true, kind: 'bulb', flicker: 0.6 });

  // ---------- W1 library ----------
  B.bookshelf(X0 + 0.22, -43, Math.PI / 2, 2.2); B.bookshelf(X0 + 0.22, -47, Math.PI / 2, 2.2);
  B.bookshelf(x(-8), -49.78, 0, 2.4);
  B.table(x(-10), -43.5, 2.0, 0.9, 0.78, M.woodDark); B.chair(x(-10), -42.4, Math.PI, M.woodDark);
  B.lamp('u_lib_lamp', x(-9.2), 1.0, -43.4, { color: 0xffc58a, intensity: 4, distance: 8, on: true, kind: 'table', flicker: 0.2 });
  B.readable('hale_notes', 'hale_notes', new THREE.Vector3(x(-10.6), 0.86, -43.5), 'Read notes');
  const ldr = bx(0.7, 0.16, 0.04, M.wood, x(-10), 0.64, -43.07, 1, false); B.add(ldr);
  B.container('u_lib_drawer', new THREE.Vector3(x(-10), 0.7, -43.1), ldr, 'z', -0.3, { item: 'battery', label: 'Open desk drawer' });
  B.wardrobe('u_lib_wardrobe', x(-12), -40.45, Math.PI, 'Hide in wardrobe');
  B.rug(x(-8), -45, 4, 3, 0x2a2018);

  // ---------- W2 laboratory ----------
  B.table(x(-10), -55.5, 3.0, 1.0, 0.82, M.metal);
  for (let i = 0; i < 3; i++) B.add(cyl(0.09, 0.09, 0.28, M.glass, x(-11 + i * 0.9), 1.0, -55.3, 10, false));
  const rec = new THREE.Group(); rec.position.set(x(-9.2), 0.86, -55.8);
  rec.add(bx(0.5, 0.14, 0.3, M.black, 0, 0.07, 0, 1, false)); rec.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10), M.metal, -0.12, 0.15, 0, false)); rec.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.02, 10), M.metal, 0.12, 0.15, 0, false)); B.add(rec);
  B.readable('lab_notes', 'lab', new THREE.Vector3(x(-10.5), 0.9, -55.2), 'Read lab notes');
  B.bookshelf(X0 + 0.22, -57, Math.PI / 2, 2.4); B.bookshelf(X0 + 0.22, -52.2, Math.PI / 2, 1.8);
  const cab = bx(0.6, 0.18, 0.04, M.metal, x(-6.5), 0.55, -59.85, 1, false); B.add(cab);
  B.add(bx(1.4, 1.1, 0.5, M.metal, x(-6.5), 0.55, -59.7, 1.5)); B.col.addCenter(x(-6.5), -59.7, 1.4, 0.5);
  B.container('u_lab_cabinet', new THREE.Vector3(x(-6.5), 0.8, -59.3), cab, 'z', 0.15, { item: 'bandage', label: 'Open cabinet' });
  B.wardrobe('u_lab_locker', X0 + 0.42, -59.0, Math.PI / 2, 'Hide in locker', M.metal);
  B.lamp('u_lab_lamp', x(-6), 2.75, -55, { color: 0xdfe8ff, intensity: 5, distance: 10, on: true, kind: 'hang', flicker: 0.8 });

  // ---------- W3 Lily's playroom ----------
  B.rug(x(-8.5), -65, 3.4, 3.4, 0x2a3140);
  B.bed('u_play_bed', x(-5.4), -62.8, 0, false, 0.9, 1.5, M.fabricBlue);
  for (let i = 0; i < 5; i++) { const b = bx(0.22, 0.22, 0.22, i % 2 ? M.wood : M.fabric, x(-9.5 + i * 0.28), 0.11, -62.2 - (i % 3) * 0.2, 1, false); b.rotation.y = i; B.add(b); }
  // rocking horse
  const horse = new THREE.Group(); horse.position.set(x(-12.2), 0, -63.5);
  horse.add(bx(0.7, 0.35, 0.22, M.wood, 0, 0.55, 0, 1.5)); horse.add(bx(0.18, 0.4, 0.18, M.wood, 0.4, 0.8, 0, 1.5)); horse.add(bx(0.8, 0.05, 0.12, M.woodDark, 0, 0.08, 0.1, 1, false)); horse.add(bx(0.8, 0.05, 0.12, M.woodDark, 0, 0.08, -0.1, 1, false));
  B.add(horse); B.col.addCenter(x(-12.2), -63.5, 0.9, 0.5);
  // dolls' house with a hidden key
  const dh = new THREE.Group(); dh.position.set(x(-11.2), 0, -68.5);
  dh.add(bx(1.3, 0.5, 0.8, M.wood, 0, 0.25, 0, 1.5)); dh.add(bx(1.3, 0.9, 0.8, M.plaster, 0, 0.95, 0, 1.5));
  const dRoof = bx(1.45, 0.12, 0.95, M.roof, 0, 1.46, 0, 1, false); dRoof.userData.keep = true; dh.add(dRoof);
  for (const wx of [-0.35, 0.35]) dh.add(bx(0.22, 0.28, 0.04, M.glass, wx, 0.95, 0.41, 1, false));
  B.add(dh); B.col.addCenter(x(-11.2), -68.5, 1.3, 0.8);
  B.container('u_dollhouse', new THREE.Vector3(x(-11.2), 1.1, -67.6), dRoof, 'z', -0.0, {
    item: 'masterKey', label: 'Look inside the dolls’ house', onOpen: () => { dRoof.rotation.x = -0.7; dRoof.position.y = 1.65; },
  });
  B.readable('lily_page', 'lily2', new THREE.Vector3(x(-6), 0.78, -67.8), 'Read page');
  B.table(x(-6), -68.2, 1.0, 0.6, 0.72, M.wood);
  B.wardrobe('u_play_wardrobe', x(-5.5), -69.55, 0, 'Hide in toy cupboard');
  B.lamp('u_play_light', x(-9), 0.9, -61.5, { color: 0x7ea6ff, intensity: 3, distance: 7, on: true, kind: 'candle', flicker: 0.5 });
  const mb = new THREE.Group(); mb.position.set(x(-6), 0.76, -68.2); mb.add(bx(0.18, 0.1, 0.13, M.wood, 0, 0.05, 0, 1, false)); B.add(mb);
  B.named.upMusicBox = new THREE.Vector3(x(-6), 1.0, -68.2);

  // ---------- E1 guest room ----------
  B.bed('u_guest_bed', x(11.5), -43.2, 0, true, 1.4, 2.0, M.fabric);
  B.table(x(9.4), -41.4, 0.5, 0.5, 0.55, M.woodDark);
  const gdr = bx(0.3, 0.12, 0.04, M.wood, x(9.4), 0.35, -41.64, 1, false); B.add(gdr);
  B.container('u_guest_drawer', new THREE.Vector3(x(9.4), 0.5, -41.9), gdr, 'z', 0.2, { item: 'bandage', label: 'Open drawer' });
  B.lamp('u_guest_lamp', x(9.4), 0.85, -41.4, { color: 0xffb070, intensity: 3.5, distance: 7, on: true, kind: 'table', flicker: 0.2 });
  B.wardrobe('u_guest_wardrobe', x(5.5), -49.55, 0, 'Hide in wardrobe');
  B.painting(x(7.5), 1.9, -40.15, Math.PI, 0.9, 1.1, M.painting);
  B.rug(x(8), -46, 3, 3.4, 0x3a2a1c);

  // ---------- E2 bathroom ----------
  B.add(bx(0.85, 0.6, 2.0, M.white, X1 - 0.8, 0.3, -56, 1.5)); B.col.addCenter(X1 - 0.8, -56, 0.85, 2.0);
  B.add(bx(0.6, 0.06, 1.7, M.white, X1 - 0.8, 0.62, -56, 1, false));
  B.add(bx(0.5, 0.85, 0.4, M.white, x(5), 0.43, -50.4, 1.5)); B.col.addCenter(x(5), -50.4, 0.5, 0.4);
  const bm = new THREE.Group(); bm.position.set(x(5), 1.7, -50.12); bm.rotation.y = 0;
  bm.add(bx(0.8, 1.0, 0.05, M.woodDark, 0, 0, 0, 1, false)); const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.9), M.mirror); bg.position.z = 0.03; bm.add(bg); B.add(bm);
  const bcab = bx(0.6, 0.5, 0.04, M.wood, x(9), 1.5, -59.85, 1, false); B.add(bcab);
  B.container('u_bath_cabinet', new THREE.Vector3(x(9), 1.5, -59.4), bcab, 'z', 0.2, { item: 'battery', label: 'Open medicine cabinet' });
  B.wardrobe('u_bath_closet', x(5.5), -59.55, 0, 'Hide in closet');
  B.lamp('u_bath_lamp', x(8.5), 2.7, -55, { color: 0xe0f0ff, intensity: 4, distance: 9, on: false, kind: 'hang', flicker: 0.9 });

  // ---------- E3 Ines's room (locked) ----------
  B.bed('u_ines_bed', x(10), -67.2, 0, true, 1.7, 2.1, M.fabric);
  B.table(x(6), -68.8, 1.4, 0.6, 0.75, M.woodDark);
  B.lamp('u_ines_lamp', x(6.9), 1.0, -68.7, { color: 0xffb070, intensity: 3.5, distance: 7, on: true, kind: 'table', flicker: 0.2 });
  const jb = new THREE.Group(); jb.position.set(x(5.8), 0.76, -68.8); jb.add(bx(0.36, 0.14, 0.24, M.woodDark, 0, 0.07, 0, 1, false));
  const jlid = bx(0.38, 0.04, 0.26, M.wood, 0, 0.16, 0, 1, false); jlid.userData.keep = true; jb.add(jlid); B.add(jb);
  B.container('u_jewelry', new THREE.Vector3(x(5.8), 0.95, -68.1), jlid, 'z', 0.0, {
    item: 'fuse', doc: 'ines', label: 'Open the jewellery box', onOpen: () => { jlid.rotation.x = -1.0; jlid.position.y = 0.26; G.event('fuseTaken'); },
  });
  B.wardrobe('u_ines_wardrobe', X1 - 0.6, -62.6, -Math.PI / 2, 'Hide in wardrobe');
  B.painting(x(7), 1.9, -60.15, 0, 0.9, 1.1, M.painting); B.rug(x(8.5), -65, 3.4, 3, 0x3a1822);
  B.add(bx(0.5, 0.9, 0.5, M.woodDark, x(12.6), 0.45, -69.4, 1.5)); B.col.addCenter(x(12.6), -69.4, 0.5, 0.5);

  // ---------- navigation ----------
  const W: [string, number, number][] = [
    ['u_c1', 0, -43], ['u_c2', 0, -50], ['u_c3', 0, -57], ['u_land', 0, -65.5],
    ['u_dL', -3, -45], ['u_dS', -3, -55], ['u_dP', -3, -65], ['u_dG', 3, -45], ['u_dB', 3, -55], ['u_dI', 3, -65],
    ['u_lib', -7, -45.5], ['u_lib2', -9.5, -47.5], ['u_lib3', -6, -42],
    ['u_lab', -6, -52.5], ['u_lab2', -6, -57.5], ['u_lab3', -12.3, -53],
    ['u_play', -8, -64.5], ['u_play2', -11, -65.6], ['u_play3', -7.5, -62],
    ['u_guest', 7, -45.5], ['u_guest2', 11, -47.5], ['u_guest3', 7, -42],
    ['u_bath', 8.5, -55], ['u_bath2', 6, -52.5], ['u_bath3', 8, -58],
    ['u_ines', 6.5, -64.2], ['u_ines2', 11.8, -65.5], ['u_ines3', 8, -62],
  ];
  for (const [id, wx, wz] of W) B.wp(id, x(wx), wz, 'upper');
  B.links.push(['kStairIn', 'u_land']);
  B.zone('upLanding', x(-2.5), x(2.5), -69, -62);
  B.zone('upLib', x(-13), x(-4), -49, -41);
  B.zone('upPlay', x(-13), x(-4), -69, -61);
  B.zone('upInes', x(4), x(13), -69, -61);
  void audio;
}
