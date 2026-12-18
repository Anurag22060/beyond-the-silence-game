import * as THREE from 'three';
import { Builder, Door } from './builder';
import { bx, cyl, mesh, M } from './models';
import type { TexSet } from './textures';
import type { GameAPI } from './types';
import { audio } from './audio';
import { LINES } from './data';

const H = 3.2, OH = 6.4;
export const SAFE_CODE = '0347';

let silTex: THREE.CanvasTexture | null = null;
function silhouetteTexture(): THREE.CanvasTexture {
  if (silTex) return silTex;
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 256);
  g.fillStyle = '#000'; g.beginPath(); g.ellipse(64, 40, 17, 28, 0, 0, Math.PI * 2); g.fill();
  g.fillRect(58, 60, 12, 24); g.beginPath(); g.moveTo(40, 80); g.lineTo(88, 80); g.lineTo(80, 170); g.lineTo(48, 170); g.closePath(); g.fill();
  g.fillRect(30, 80, 9, 130); g.fillRect(89, 80, 9, 130); g.fillRect(52, 170, 9, 86); g.fillRect(68, 170, 9, 86);
  g.fillStyle = '#e8f0ff'; g.fillRect(52, 34, 9, 3); g.fillRect(68, 34, 9, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; silTex = t; return t;
}

export function buildHouse(B: Builder, M: M, G: GameAPI, T: TexSet) {
  const X0 = -14, X1 = 14, ZF = -40, ZB = -70;
  const door = (kind: 'door') => ({ y0: 0, y1: 2.3, kind });
  void door;
  // ---------- floors / ceiling ----------
  B.plane(X0, ZB, X1, ZF, 0.02, M.planks, 3);
  B.plane(3, -60, X1, -50, 0.03, M.tile, 3);
  B.plane(X0, ZB, X1, ZF, H, M.woodDark, 3, true);
  // ---------- exterior walls ----------
  const wins = (cs: number[]) => cs.map(c => ({ c, w: 1.4, y0: 0.9, y1: 2.5, kind: 'window' as const }));
  B.wall('x', ZF, X0, X1, 0.3, OH, M.plaster, M.wallpaper, [{ c: 0, w: 1.8, y0: 0, y1: 2.35, kind: 'door' }, ...wins([-8.5, 8.5])]);
  B.wall('x', ZB, X0, X1, 0.3, OH, M.wallpaper2, M.plaster, [{ c: 0, w: 1.2, y0: 0, y1: 2.3, kind: 'door' }, ...wins([-8.5, 8.5])]);
  B.wall('z', X0, ZB, ZF, 0.3, OH, M.wallpaper2, M.plaster, wins([-45, -55, -65]));
  B.wall('z', X1, ZB, ZF, 0.3, OH, M.plaster, M.wallpaper, wins([-45, -55, -65]));
  // upper-floor decorative windows (glow when something moves upstairs)
  const upMat = M.windowGlow.clone();
  const upPanes: [number, number, number, number][] = [];
  for (const x of [-10.5, -4.5, 4.5, 10.5]) upPanes.push([x, 4.8, ZF + 0.17, 0]);
  for (const x of [-9, 9]) upPanes.push([x, 4.8, ZB - 0.17, Math.PI]);
  for (const z of [-46, -55, -64]) { upPanes.push([X0 - 0.17, 4.8, z, -Math.PI / 2]); upPanes.push([X1 + 0.17, 4.8, z, Math.PI / 2]); }
  for (const [x, y, z, r] of upPanes) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.5), upMat); p.position.set(x, y, z); p.rotation.y = r; B.add(p);
    const fr = bx(1.3, 1.7, 0.05, M.woodDark, x, y, z + (r === 0 ? -0.03 : r === Math.PI ? 0.03 : 0), 1, false); fr.rotation.y = r; B.add(fr);
  }
  const upLamp = B.lamp('upper_front', 0, 4.8, ZF + 1.0, { color: 0xffc070, intensity: 5, distance: 9, on: false, kind: 'none', outdoor: true, flicker: 0.1 });
  upLamp.mats = [upMat];
  // roof & chimney
  const sh = new THREE.Shape(); sh.moveTo(-16, 0); sh.lineTo(16, 0); sh.lineTo(0, 3.4); sh.closePath();
  const rg = new THREE.ExtrudeGeometry(sh, { depth: 30.8, bevelEnabled: false });
  const uv = rg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
  const roof = new THREE.Mesh(rg, M.roof); roof.rotation.y = Math.PI / 2; roof.position.set(-15.4, OH, -55); roof.castShadow = true; B.add(roof);
  B.add(bx(1.4, 4.5, 1.4, M.brick, -10, OH + 1.8, -52, 1.5)); B.add(bx(1.7, 0.25, 1.7, M.concrete, -10, OH + 4.1, -52, 1.5));
  // ---------- interior walls ----------
  const dw = (c: number) => ({ c, w: 1.2, y0: 0, y1: 2.3, kind: 'door' as const });
  B.wall('z', -3, ZB, ZF, 0.2, H, M.wallpaper, M.wallpaper2, [dw(-45), dw(-55), dw(-65)]);
  B.wall('z', 3, ZB, ZF, 0.2, H, M.wallpaper, M.wallpaper, [dw(-45), dw(-55), dw(-65)]);
  B.wall('x', -50, X0, -3, 0.2, H, M.wallpaper2, M.wallpaper2, [dw(-8.5)]);
  B.wall('x', -60, X0, -3, 0.2, H, M.wallpaper2, M.wallpaper2, [dw(-8.5)]);
  B.wall('x', -50, 3, X1, 0.2, H, M.wallpaper, M.wallpaper, [dw(8.5)]);
  B.wall('x', -60, 3, X1, 0.2, H, M.wallpaper, M.wallpaper, [dw(8.5)]);
  // ---------- doors ----------
  const front = new Door(B, 'front', -0.9, ZF, 'x', 1, 1.8, 1, null, M.woodDark);
  B.named.frontDoor = front;
  new Door(B, 'living', -3, -45.6, 'z', 1, 1.2, -1);
  new Door(B, 'dining', 3, -45.6, 'z', 1, 1.2, 1);
  new Door(B, 'study', -3, -55.6, 'z', 1, 1.2, -1);
  new Door(B, 'kitchen', 3, -55.6, 'z', 1, 1.2, 1);
  new Door(B, 'nursery', -3, -65.6, 'z', 1, 1.2, -1, 'studyKey');
  new Door(B, 'bedroom', 3, -65.6, 'z', 1, 1.2, 1);
  new Door(B, 'loopA', -9.1, -50, 'x', 1, 1.2, 1);
  new Door(B, 'loopB', -9.1, -60, 'x', 1, 1.2, 1);
  new Door(B, 'loopC', 7.9, -50, 'x', 1, 1.2, 1);
  new Door(B, 'loopD', 7.9, -60, 'x', 1, 1.2, 1);
  // cellar door + stair shed on the back wall
  const cellarDoor = new Door(B, 'cellar', -0.6, ZB, 'x', 1, 1.2, 1, 'cellarKey', M.woodDark);
  B.named.cellarDoor = cellarDoor;
  B.wall('z', -1.2, -73.4, -70, 0.2, 2.9, M.concrete, M.concrete);
  B.wall('z', 1.2, -73.4, -70, 0.2, 2.9, M.concrete, M.concrete);
  B.wall('x', -73.4, -1.2, 1.2, 0.2, 2.9, M.concrete, M.concrete);
  B.plane(-1.2, -73.4, 1.2, -70, 0.02, M.concrete, 2); B.plane(-1.2, -73.4, 1.2, -70, 2.9, M.woodDark, 2, true);
  for (let i = 0; i < 5; i++) B.add(bx(2.0, 0.2, 0.5, M.concrete, 0, -0.1 * i - 0.05, -70.6 - i * 0.55, 2)); // steps descending
  B.lamp('stair_bulb', 0, 2.5, -72, { color: 0xffa060, intensity: 3, distance: 5, on: false, kind: 'bulb' });
  B.interactables.push({
    id: 'stairs_down', pos: new THREE.Vector3(0, 1.0, -72.2), range: 1.6,
    label: () => (cellarDoor.open ? 'Descend into the cellar' : null),
    use: () => G.event('descend'),
  });

  // =============== FRONT HALL / CORRIDOR / VESTIBULE ===============
  B.lamp('hall_lamp', 0, 2.75, -45, { color: 0xffae66, intensity: 7, distance: 11, on: true, kind: 'hang', flicker: 0.2 });
  B.lamp('corridor_lamp', 0, 2.75, -55, { color: 0xffb77a, intensity: 5, distance: 10, on: false, kind: 'hang', flicker: 0.2 });
  B.lamp('vest_lamp', 0, 2.75, -65, { color: 0xffb77a, intensity: 4.5, distance: 9, on: true, kind: 'hang', flicker: 0.3 });
  B.table(2.5, -42.2, 0.5, 1.4, 0.8, M.woodDark);
  const card = bx(0.25, 0.01, 0.18, M.paper, 2.5, 0.85, -42.2, 1, false); card.rotation.y = 0.3; B.add(card);
  B.readable('welcomecard', 'hall', new THREE.Vector3(2.5, 0.9, -42.2), 'Read card');
  // coat stand
  B.add(cyl(0.03, 0.06, 1.8, M.woodDark, -2.5, 0.9, -48.8, 6)); for (let i = 0; i < 4; i++) { const h = bx(0.3, 0.02, 0.02, M.woodDark, -2.5, 1.7, -48.8, 1, false); h.rotation.y = i * Math.PI / 4; B.add(h); }
  const coat = mesh(new THREE.ConeGeometry(0.22, 0.9, 8), new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 1 }), -2.35, 1.35, -48.8, false); B.add(coat);
  B.col.addCenter(-2.5, -48.8, 0.4, 0.4);
  B.painting(-2.87, 1.9, -48.3, Math.PI / 2, 0.8, 1.1, M.painting);
  B.painting(2.87, 1.9, -48.3, -Math.PI / 2, 0.8, 1.1, M.painting);
  B.painting(2.87, 1.9, -58.5, -Math.PI / 2, 0.8, 1.1, M.painting);
  B.rug(0, -45, 2.4, 6, 0x3a1a20); B.rug(0, -55, 2.2, 6, 0x1a2a38);
  // mirror on hall west wall
  const mir = new THREE.Group(); mir.position.set(-2.87, 1.55, -42.0); mir.rotation.y = Math.PI / 2;
  mir.add(bx(1.1, 1.9, 0.06, M.woodDark, 0, 0, 0, 1, false));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.72), M.mirror); glass.position.z = 0.035; mir.add(glass);
  const figMat = new THREE.MeshBasicMaterial({ map: silhouetteTexture(), transparent: true, opacity: 0, depthWrite: false });
  const fig = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.5), figMat); fig.position.set(0.0, -0.05, 0.04); fig.userData.keep = true; mir.add(fig);
  B.add(mir);
  B.named.mirror = { pos: new THREE.Vector3(-2.87, 1.55, -42.0), fig, mat: figMat, group: mir };
  // vestibule furniture + hiding
  B.wardrobe('vest_wardrobe', -2.58, -62.5, Math.PI / 2, 'Hide in wardrobe');
  B.add(bx(1.4, 0.12, 0.4, M.wood, 2.5, 0.45, -62.5, 1.5)); B.col.addCenter(2.5, -62.5, 1.4, 0.4);
  // waypoints (patrol graph)
  const WPS: [string, number, number][] = [
    ['hall', 0, -43], ['hallN', 0, -48], ['corr', 0, -55], ['vest', 0, -65], ['corrN', 0, -60.5],
    ['dLiving', -3, -45], ['dDining', 3, -45], ['dStudy', -3, -55], ['dKitchen', 3, -55], ['dNursery', -3, -65], ['dBedroom', 3, -65],
    ['dA', -8.5, -50], ['dB', -8.5, -60], ['dC', 8.5, -50], ['dD', 8.5, -60],
    ['living', -6.4, -45.8], ['dining', 5.2, -45], ['study', -9, -57.8], ['kitchen', 10, -55.2], ['nursery', -8, -64.5], ['bedroom', 7.5, -64.3],
    ['living2', -9.5, -41.9], ['living3', -6.4, -48.4], ['living4', -9.5, -47.7], ['living5', -6.4, -42.6], ['dining2', 12.3, -42], ['dining3', 6.2, -48.3], ['diningE', 12.3, -48.3], ['study2', -12, -52.5], ['kitchen2', 11.5, -58],
    ['kitchen3', 6, -52], ['nursery2', -8, -68.5], ['bedroom2', 12.3, -68.5], ['bedroom4', 12.3, -64.5], ['bedroom3', 6, -62.6], ['vest2', 0, -68.5], ['stairTop', 0, -71.4],
  ];
  for (const [id, x, z] of WPS) B.wp(id, x, z, 'house');

  // =============== LIVING ROOM ===============
  B.lamp('fireplace', -12.78, 0.45, -45, { color: 0xff7a30, intensity: 9, distance: 10, on: true, kind: 'fire', flicker: 0.7 });
  B.add(bx(1.0, 1.1, 2.4, M.brick, -13.4, 0.55, -45, 1.5)); B.add(bx(1.2, 0.12, 2.8, M.woodDark, -13.4, 1.15, -45, 1.5));
  B.col.addCenter(-13.4, -45, 1.0, 2.4);
  B.sofa(-8.2, -44.6, -Math.PI / 2);
  B.table(-10.8, -45, 0.6, 1.2, 0.42, M.woodDark);
  B.rug(-10, -45, 4.2, 3.4, 0x3a1822);
  B.bookshelf(-5.2, -49.78, 0, 1.6);
  B.wardrobe('living_wardrobe', -5.7, -40.45, Math.PI, 'Hide in wardrobe');
  B.lamp('living_lamp', -4.4, 1.0, -42, { color: 0xffaa66, intensity: 4, distance: 8, on: false, kind: 'table' });
  B.table(-4.3, -42, 0.5, 0.5, 0.7, M.woodDark);
  // painting (moves aside) hides the safe
  const painting = B.painting(-13.78, 2.05, -42.9, Math.PI / 2, 1.0, 0.8, M.painting);
  const safeG = new THREE.Group(); safeG.position.set(-13.85, 1.7, -45.0);
  safeG.add(bx(0.28, 0.5, 0.5, M.metal, 0, 0, 0, 1)); safeG.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 12), M.black, 0.15, 0.05, 0, false)).rotation.z = Math.PI / 2;
  safeG.add(bx(0.03, 0.08, 0.14, M.black, 0.15, -0.1, 0, 1, false));
  B.add(safeG);
  // nudge painting so it covers the safe initially: it lives at z=-45 (covers) and slides to -46.6 when moved
  painting.userData.keep = true;
  painting.position.set(-13.74, 1.9, -45.0);
  let pTarget = G.flags['painting_moved'] ? -46.6 : -45.0;
  if (G.flags['painting_moved']) painting.position.z = pTarget;
  B.updaters.push((dt) => { painting.position.z += (pTarget - painting.position.z) * Math.min(1, dt * 3); });
  B.interactables.push({
    id: 'painting', pos: new THREE.Vector3(-13.4, 1.9, -45), range: 2.4,
    label: () => (G.flags['painting_moved'] ? null : 'Look closer at painting'),
    use: () => { G.flags['painting_moved'] = true; pTarget = -46.6; audio.doorCreak([-13.4, 1.9, -45], false); G.say(LINES.safeHint); G.event('painting'); },
  });
  B.interactables.push({
    id: 'safe', pos: new THREE.Vector3(-13.4, 1.7, -45), range: 2.4,
    label: () => (!G.flags['painting_moved'] ? null : G.flags['safeOpen'] ? 'Safe (empty)' : 'Open wall safe'),
    use: () => { if (!G.flags['safeOpen']) G.openSafe(); else G.toast('The safe is empty.'); },
  });
  { const bd = new THREE.Group(); bd.add(bx(0.1, 0.2, 0.3, M.paper, 0, 0, 0, 1, false)); }
  if (!G.flags['picked:living_bandage']) {
    const bnd = bx(0.2, 0.06, 0.12, M.white, -13.3, 1.24, -44.2, 1, false); B.add(bnd);
    B.pickup('living_bandage', 'bandage', new THREE.Vector3(-13.3, 1.25, -44.2), bnd);
  }

  // =============== STUDY ===============
  B.table(-11, -55.5, 2.0, 0.9, 0.78, M.woodDark);
  B.chair(-11, -56.7, 0, M.woodDark);
  B.bookshelf(-13.78, -53.2, Math.PI / 2, 2.2); B.bookshelf(-13.78, -57.6, Math.PI / 2, 2.2);
  B.lamp('study_lamp', -11.8, 1.22, -55.3, { color: 0xffc58a, intensity: 4, distance: 7, on: false, kind: 'table' });
  // phone
  const phone = new THREE.Group(); phone.position.set(-10.2, 0.84, -55.4);
  phone.add(bx(0.22, 0.1, 0.2, M.black, 0, 0.05, 0, 1, false)); phone.add(bx(0.24, 0.04, 0.06, M.black, 0, 0.14, 0, 1, false));
  B.add(phone);
  B.named.phonePos = new THREE.Vector3(-10.2, 1.0, -55.4);
  B.interactables.push({
    id: 'phone', pos: B.named.phonePos, range: 2.2,
    label: () => (G.flags['phoneRinging'] ? 'Answer phone' : G.flags['phoneAnswered'] ? null : 'Old rotary phone'),
    use: () => { if (G.flags['phoneRinging']) G.event('answerPhone'); else G.toast('The line is dead.'); },
  });
  B.readable('study_letter', 'study2', new THREE.Vector3(-11.8, 0.85, -55.9), 'Read letter');
  const dr = bx(0.7, 0.18, 0.04, M.wood, -11, 0.66, -55.0, 1, false); B.add(dr);
  B.container('desk_drawer', new THREE.Vector3(-11, 0.7, -54.9), dr, 'z', 0.35, { item: 'studyKey', doc: 'study1', label: 'Open desk drawer' });

  // =============== NURSERY ===============
  B.bed('nursery_bed', -11.5, -66.8, 0, true, 1.0, 1.9, M.fabricBlue);
  B.rug(-8.5, -65, 3, 3, 0x20303f);
  const chestG = new THREE.Group(); chestG.position.set(-5.2, 0, -68.6);
  chestG.add(bx(1.0, 0.5, 0.55, M.wood, 0, 0.25, 0, 1.5)); const lid = bx(1.0, 0.1, 0.55, M.woodDark, 0, 0.55, 0, 1.5); lid.userData.keep = true; chestG.add(lid); B.add(chestG);
  B.col.addCenter(-5.2, -68.6, 1.0, 0.55);
  B.container('toychest', new THREE.Vector3(-5.2, 0.6, -67.8), lid, 'z', 0.0, { item: 'photoB', label: 'Open toy chest', onOpen: () => { lid.rotation.x = -0.9; lid.position.y = 0.75; G.event('toychest'); } });
  // rocking chair (rocks by itself)
  const rock = new THREE.Group(); rock.position.set(-12.2, 0, -62.5);
  rock.add(bx(0.5, 0.05, 0.5, M.wood, 0, 0.45, 0, 1)); rock.add(bx(0.5, 0.6, 0.05, M.wood, 0, 0.75, -0.22, 1));
  rock.add(bx(0.05, 0.05, 0.7, M.woodDark, -0.25, 0.05, 0, 1, false)); rock.add(bx(0.05, 0.05, 0.7, M.woodDark, 0.25, 0.05, 0, 1, false));
  for (const sx of [-0.22, 0.22]) rock.add(bx(0.03, 0.4, 0.03, M.wood, sx, 0.25, 0, 1, false));
  rock.userData.keep = true; B.add(rock); B.col.addCenter(-12.2, -62.5, 0.6, 0.6); B.named.rocker = rock;
  // drawing + music box + night light
  const dwg = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.5), new THREE.MeshStandardMaterial({ color: 0xcfc4a6, roughness: 1 }));
  dwg.position.set(-13.84, 1.4, -64.3); dwg.rotation.y = Math.PI / 2; B.add(dwg);
  B.readable('lily_drawing', 'nursery', new THREE.Vector3(-13.4, 1.4, -64.3), 'Look at drawing');
  const shelf = bx(0.35, 0.05, 1.2, M.wood, -13.6, 1.0, -61.8, 1.5); B.add(shelf);
  const mbox = new THREE.Group(); mbox.position.set(-13.6, 1.1, -61.8); mbox.add(bx(0.18, 0.1, 0.13, M.wood, 0, 0.05, 0, 1, false)); mbox.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.1, 6), M.metal, 0, 0.14, 0, false)); B.add(mbox);
  B.named.musicBoxPos = new THREE.Vector3(-13.6, 1.2, -61.8);
  B.lamp('nursery_light', -12.9, 0.95, -61.6, { color: 0x6c9cff, intensity: 3.2, distance: 7, on: true, kind: 'candle', flicker: 0.4 });

  // =============== DINING ROOM ===============
  B.table(9, -45, 1.5, 4.2, 0.78, M.woodDark);
  for (let i = 0; i < 3; i++) { B.chair(7.3, -46.5 + i * 1.5, Math.PI / 2, M.woodDark); B.chair(10.7, -46.5 + i * 1.5, -Math.PI / 2, M.woodDark); }
  B.lamp('dining_candles', 9, 0.98, -45, { color: 0xffa860, intensity: 5, distance: 9, on: true, kind: 'candle', flicker: 0.6 });
  // sideboard with plates (can fall) and drawer
  const sb = new THREE.Group(); sb.position.set(5.6, 0, -49.7); sb.add(bx(1.8, 0.9, 0.5, M.wood, 0, 0.45, 0, 1.5)); B.add(sb); B.col.addCenter(5.6, -49.7, 1.8, 0.5);
  const sdr = bx(0.7, 0.2, 0.04, M.woodDark, 5.6, 0.6, -49.43, 1, false); B.add(sdr);
  B.container('sideboard', new THREE.Vector3(5.6, 0.7, -49.2), sdr, 'z', 0.3, { item: 'battery', label: 'Open sideboard drawer' });
  const plates = new THREE.Group(); plates.position.set(5.0, 0.9, -49.7);
  for (let i = 0; i < 4; i++) plates.add(cyl(0.16, 0.16, 0.02, M.white, 0, i * 0.025, 0, 12, false));
  plates.userData.keep = true; B.add(plates); B.named.plates = plates;
  // stopped clock
  const clockG = new THREE.Group(); clockG.position.set(13.84, 2.1, -45); clockG.rotation.y = -Math.PI / 2;
  clockG.add(mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 20), M.woodDark, 0, 0, 0, false)).rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.34, 24), M.clock); face.position.z = 0.05; clockG.add(face);
  B.add(clockG);
  B.interactables.push({ id: 'clock', pos: new THREE.Vector3(13.3, 1.8, -45), range: 2.8, label: () => 'Examine clock', use: () => { G.readDoc('clock', true); G.flags['clockSeen'] = true; G.event('clock'); } });
  B.painting(8, 2.0, -49.88, 0, 1.2, 0.9, M.painting);

  // =============== KITCHEN ===============
  B.add(bx(0.7, 0.9, 8.0, M.concrete, 13.55, 0.45, -55, 2)); B.col.addCenter(13.55, -55, 0.7, 8);
  B.add(bx(0.74, 0.05, 8.0, M.woodDark, 13.55, 0.92, -55, 2, false));
  const stove = bx(0.7, 0.05, 0.7, M.black, 13.5, 0.96, -56.2, 1, false); B.add(stove);
  B.table(7.8, -55.8, 1.3, 1.1, 0.76, M.wood);
  B.lamp('kitchen_lamp', 8, 2.75, -55, { color: 0xffe0b0, intensity: 5, distance: 10, on: true, kind: 'hang', flicker: 0.5 });
  const cup = new THREE.Group(); cup.position.set(5.0, 0, -59.5); cup.add(bx(1.2, 2.0, 0.5, M.woodDark, 0, 1.0, 0, 1.5)); B.add(cup); B.col.addCenter(5.0, -59.5, 1.2, 0.5);
  const cdoor = bx(0.5, 0.9, 0.04, M.wood, 4.8, 1.3, -59.2, 1, false); B.add(cdoor);
  B.container('kitchen_cupboard', new THREE.Vector3(5, 1.3, -58.9), cdoor, 'x', -0.55, { item: 'upperKey', label: 'Search cupboard' });
  const kd = bx(0.6, 0.15, 0.04, M.wood, 13.3, 0.7, -53.6, 1, false); kd.rotation.y = Math.PI / 2; B.add(kd);
  B.container('kitchen_drawer', new THREE.Vector3(13.0, 0.8, -53.6), kd, 'x', -0.25, { item: 'bandage', label: 'Open drawer' });
  const slate = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.45), new THREE.MeshStandardMaterial({ color: 0x1a1d1e, roughness: 1 }));
  slate.position.set(8.4, 1.6, -59.88); B.add(slate);
  B.readable('kitchen_slate', 'kitchen', new THREE.Vector3(8.4, 1.5, -59.2), 'Read slate');
  B.wardrobe('kitchen_pantry', 12.2, -50.42, Math.PI, 'Hide in pantry', M.wood);

  // back-stair alcove (locked): kitchen north wall, leads to the upper floor
  B.wall('x', -58.6, 9.5, 13.0, 0.2, H, M.wallpaper, M.wallpaper, [{ c: 10.2, w: 1.2, y0: 0, y1: 2.3, kind: 'door' }]);
  B.wall('z', 9.5, -59.9, -58.5, 0.2, H, M.wallpaper, M.wallpaper);
  B.wall('z', 13.0, -59.9, -58.5, 0.2, H, M.wallpaper, M.wallpaper);
  const bsDoor = new Door(B, 'backstair', 9.6, -58.6, 'x', 1, 1.2, 1, 'upperKey', M.woodDark);
  B.named.backDoor = bsDoor;
  for (let i = 0; i < 8; i++) { const hh = 0.3 * (i + 1); B.add(bx(0.25, hh, 1.2, M.woodDark, 11.025 + i * 0.25, hh / 2, -59.3, 1.5)); }
  B.add(bx(0.06, 3.2, 1.2, M.black, 12.9, 1.6, -59.3, 1, false));
  B.col.add(10.9, -59.9, 12.9, -58.7);
  B.lamp('backstair_bulb', 10.2, 2.6, -59.3, { color: 0xffa060, intensity: 2.6, distance: 5, on: true, kind: 'bulb', flicker: 0.5 });
  B.interactables.push({
    id: 'back_stairs', pos: new THREE.Vector3(10.2, 1.1, -59.3), range: 1.7,
    label: () => (bsDoor.open ? 'Climb the back stairs' : null),
    use: () => G.event('ascendUp'),
  });
  B.wp('kStairIn', 10.2, -59.3, 'house');

  // =============== BEDROOM ===============
  B.bed('master_bed', 10.0, -67.0, 0, true, 1.7, 2.1, M.fabric);
  B.wardrobe('bedroom_wardrobe', 13.4, -63.2, -Math.PI / 2, 'Hide in wardrobe');
  B.table(5.2, -68.8, 0.5, 0.5, 0.55, M.woodDark);
  B.lamp('bed_lamp', 5.2, 0.85, -68.8, { color: 0xffb070, intensity: 3.5, distance: 7, on: true, kind: 'table', flicker: 0.15 });
  const ndr = bx(0.3, 0.12, 0.04, M.wood, 5.2, 0.4, -68.54, 1, false); B.add(ndr);
  B.container('night_drawer', new THREE.Vector3(5.2, 0.5, -68.3), ndr, 'z', 0.2, { item: 'bandage', label: 'Open drawer' });
  B.add(bx(1.4, 0.9, 0.5, M.wood, 6.0, 0.45, -61.0, 1.5)); B.col.addCenter(6.0, -61.0, 1.4, 0.5);
  B.painting(7, 1.9, -69.85, 0, 0.8, 1.1, M.painting);

  // ---------- window figures (Watcher) ----------
  B.named.windowSpots = [
    { out: new THREE.Vector3(-8.5, 0, -38.9), in: new THREE.Vector3(-8.5, 0, -41.2), yaw: Math.PI, name: 'front_living' },
    { out: new THREE.Vector3(8.5, 0, -38.9), in: new THREE.Vector3(8.5, 0, -41.2), yaw: Math.PI, name: 'front_dining' },
    { out: new THREE.Vector3(-15.3, 0, -55), in: new THREE.Vector3(-12.8, 0, -55), yaw: Math.PI / 2, name: 'west_study' },
    { out: new THREE.Vector3(15.3, 0, -65), in: new THREE.Vector3(12.8, 0, -65), yaw: -Math.PI / 2, name: 'east_bedroom' },
  ];
  B.named.houseUpper = upLamp;
  B.named.fallers = [{ obj: plates, at: new THREE.Vector3(5.0, 0.9, -49.7) }];
}
