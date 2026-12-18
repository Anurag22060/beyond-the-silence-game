import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, Door } from './builder';
import { buildStreetLamp, bx, cyl, mesh, M } from './models';
import type { GameAPI } from './types';

/** Interior footprints [minX, maxX, minZ, maxZ] (indoor lighting, footsteps). */
export const INTERIORS: [number, number, number, number][] = [
  [54, 62, -34, -27],     // farmhouse (Mara's camp)
  [62, 76, -17, 5],       // church
  [-40, -32, -14, -7],    // general store
  [-46, -39, 10, 16],     // Wren's cottage
];
export const RIVER = { x0: 35, x1: 45, bridgeZ: -4 };
export const BRIDGE = { z0: -5.7, z1: -2.3 };

/** True for areas where trees must not grow (paths, river, new buildings). */
export function newClearing(x: number, z: number, pad = 0): boolean {
  if (x > RIVER.x0 - 2 - pad && x < RIVER.x1 + 2 + pad) return true;                      // river + banks
  if (x > 9 - pad && x < 62 + pad && Math.abs(z + 4) < 3.5 + pad) return true;           // east path
  if (x > 50 - pad && x < 66 + pad && z > -36 - pad && z < -24 + pad) return true;       // farmhouse + spur
  if (x > 58 - pad && x < 80 + pad && z > -20 - pad && z < 8 + pad) return true;         // church
  if (x > 54 - pad && x < 94 + pad && z > 6 - pad && z < 32 + pad) return true;          // graveyard
  if (x > -50 - pad && x < -8 + pad && Math.abs(z + 10.5) < 3.5 + pad) return true;      // west path (store)
  if (x > -50 - pad && x < -3 + pad && Math.abs(z - 13) < 3.5 + pad) return true;        // west path (cottage)
  if (x > -45 - pad && x < -30 + pad && z > -16 - pad && z < -5 + pad) return true;      // store
  if (x > -48 - pad && x < -36 + pad && z > 8 - pad && z < 18 + pad) return true;        // Wren's cottage
  if (x > 2 - pad && x < 9 + pad && z > 32 - pad && z < 41 + pad) return true;           // bus shelter
  return false;
}

interface Opening { side: 'x+' | 'x-' | 'z+' | 'z-'; c: number; w: number; kind: 'door' | 'window'; y0: number; y1: number }

/** A walled, roofed single-storey building with a door and windows; interior left to the caller. */
function shell(B: Builder, M: M, o: { id: string; x0: number; x1: number; z0: number; z1: number; H: number; door: { side: Opening['side']; c: number; w?: number }; windows?: Opening[]; ext?: THREE.Material; roof?: boolean; floor?: THREE.Material; locked?: string | null }) {
  const { x0, x1, z0, z1, H } = o;
  const ext = o.ext ?? M.plaster, int = M.wallpaper2;
  const dw = o.door.w ?? 1.1;
  const ops: Opening[] = [{ side: o.door.side, c: o.door.c, w: dw, kind: 'door', y0: 0, y1: 2.2 }, ...(o.windows ?? [])];
  const of = (s: Opening['side']) => ops.filter(p => p.side === s).map(p => ({ c: p.c, w: p.w, y0: p.y0, y1: p.y1, kind: p.kind }));
  const th = 0.22;
  B.wall('z', x1, z0, z1, th, H, ext, int, of('x+'));
  B.wall('z', x0, z0, z1, th, H, int, ext, of('x-'));
  B.wall('x', z1, x0, x1, th, H, ext, int, of('z+'));
  B.wall('x', z0, x0, x1, th, H, int, ext, of('z-'));
  B.plane(x0, z0, x1, z1, 0.02, o.floor ?? M.planks, 2);
  B.plane(x0, z0, x1, z1, H, M.woodDark, 2, true);
  const w = x1 - x0, d = z1 - z0;
  if (o.roof !== false) {
    const alongX = w >= d, span = (alongX ? d : w) + 0.9, len = (alongX ? w : d) + 0.9, rh = Math.max(1.4, span * 0.3);
    const sh = new THREE.Shape(); sh.moveTo(-span / 2, 0); sh.lineTo(span / 2, 0); sh.lineTo(0, rh); sh.closePath();
    const rg = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
    const uv = rg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2);
    const roof = new THREE.Mesh(rg, M.roof); roof.castShadow = true;
    if (alongX) { roof.rotation.y = Math.PI / 2; roof.position.set(x0 - 0.45, H, (z0 + z1) / 2); }
    else roof.position.set((x0 + x1) / 2, H, z0 - 0.45);
    B.add(roof);
  }
  // door
  const hinge = o.door.c - dw / 2;
  const side = o.door.side;
  const doorObj = (side === 'x+' || side === 'x-')
    ? new Door(B, o.id, side === 'x+' ? x1 : x0, hinge, 'z', 1, dw, 1, o.locked ?? null, M.wood)
    : new Door(B, o.id, hinge, side === 'z+' ? z1 : z0, 'x', 1, dw, 1, o.locked ?? null, M.wood);
  return doorObj;
}

export function buildVillage2(B: Builder, M: M, G: GameAPI) {
  const pathMat = M.ground.clone(); pathMat.color.setHex(0xb59f86);
  const bankMat = new THREE.MeshStandardMaterial({ color: 0x2a2a22, roughness: 1 });
  const rnd = (() => { let s = 4417; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; })();

  // ================= paths =================
  B.plane(9, -5.4, 35, -2.6, 0.022, pathMat, 3);                 // to the bridge
  B.plane(45, -5.4, 62, -2.6, 0.022, pathMat, 3);                // bridge to church
  B.plane(58.2, -29, 60.2, -5.4, 0.022, pathMat, 3);             // spur to the farmhouse
  B.plane(62, 5, 68, 9, 0.022, pathMat, 3);                      // church to graveyard
  B.plane(-33, -12.2, -9, -9.2, 0.022, pathMat, 3);              // west to the store
  B.plane(-40, 11.7, -3, 14.5, 0.022, pathMat, 3);               // west to Wren's cottage

  // ================= river + bridge =================
  const { x0, x1 } = RIVER;
  B.plane(x0 - 1.6, -84, x1 + 1.6, 72, 0.012, bankMat, 4);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x0c1a24, roughness: 0.18, metalness: 0.25, transparent: true, opacity: 0.93, emissive: 0x0a1e2c, emissiveIntensity: 0.4 });
  B.plane(x0, -84, x1, 72, 0.045, waterMat, 6);
  B.updaters.push((_dt, t) => { waterMat.emissiveIntensity = 0.35 + Math.sin(t * 0.7) * 0.12; });
  // the river is impassable except over the bridge
  B.col.add(x0 + 1, -84, x1 - 1, BRIDGE.z0);
  B.col.add(x0 + 1, BRIDGE.z1, x1 - 1, 72);
  // banks: rocks
  for (let i = 0; i < 34; i++) {
    const z = -80 + rnd() * 150, side = rnd() < 0.5 ? x0 - 0.8 : x1 + 0.8; if (Math.abs(z - RIVER.bridgeZ) < 4) continue;
    const r = 0.3 + rnd() * 0.5; const rock = mesh(new THREE.DodecahedronGeometry(r, 0), M.concrete, side + (rnd() - 0.5) * 1.5, r * 0.35, z); rock.scale.y = 0.6; B.add(rock);
  }
  // bridge: deck, rails, posts, a lantern
  const deckLen = x1 - x0 + 3.2;
  B.add(bx(deckLen, 0.14, BRIDGE.z1 - BRIDGE.z0, M.planks, (x0 + x1) / 2, 0.1, RIVER.bridgeZ, 1.5, false));
  for (const rz of [BRIDGE.z0 + 0.06, BRIDGE.z1 - 0.06]) {
    B.add(bx(deckLen, 0.08, 0.1, M.woodDark, (x0 + x1) / 2, 1.0, rz, 1.5, false));
    B.add(bx(deckLen, 0.06, 0.08, M.woodDark, (x0 + x1) / 2, 0.55, rz, 1.5, false));
    for (let i = 0; i <= 6; i++) B.add(bx(0.12, 1.05, 0.12, M.woodDark, x0 - 1.6 + i * (deckLen / 6), 0.52, rz, 1.5, false));
    B.col.add(x0 - 1.6, rz - 0.1, x1 + 1.6, rz + 0.1);
  }
  const bl = buildStreetLamp(M); bl.group.position.set(x0 - 1.3, 0, BRIDGE.z0 - 0.6); B.add(bl.group); B.col.addCenter(x0 - 1.3, BRIDGE.z0 - 0.6, 0.3, 0.3);
  B.lamp('bridge_lamp', x0 - 0.3, 4.3, BRIDGE.z0 - 0.6, { color: 0xa8c8ff, intensity: 16, distance: 15, on: true, kind: 'none', outdoor: true, flicker: 0.8 });
  B.zone('bridge', x0 + 1, x1 - 1, BRIDGE.z0, BRIDGE.z1);

  // ================= bus shelter on the main road =================
  { const sx = 5.4, sz = 36;
    for (const [px, pz] of [[-1.2, -1.4], [1.2, -1.4], [-1.2, 1.4], [1.2, 1.4]]) B.add(cyl(0.05, 0.05, 2.4, M.metal, sx + px, 1.2, sz + pz, 6, false));
    B.add(bx(2.8, 0.08, 3.2, M.metal, sx, 2.45, sz, 1.5, false));
    B.add(bx(0.05, 1.8, 3.0, M.glass, sx + 1.2, 1.2, sz, 1, false));
    B.add(bx(0.6, 0.06, 2.2, M.woodDark, sx + 0.7, 0.5, sz, 1.5, false)); B.add(bx(0.06, 0.5, 2.2, M.woodDark, sx + 1.0, 0.75, sz, 1.5, false));
    B.col.addCenter(sx + 1.0, sz, 0.9, 2.3);
    const tt = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshStandardMaterial({ color: 0xcfc8b0, roughness: 1 })); tt.position.set(sx + 1.14, 1.35, sz - 0.9); tt.rotation.y = -Math.PI / 2; B.add(tt);
    B.readable('bus_timetable', 'bus_timetable', new THREE.Vector3(sx + 1.0, 1.35, sz - 0.9), 'Read timetable');
    if (!G.flags['picked:mara_ring']) {
      const ring = mesh(new THREE.TorusGeometry(0.018, 0.005, 6, 12), M.metal, sx + 0.8, 0.54, sz + 0.5, false); ring.rotation.x = Math.PI / 2; B.add(ring);
      B.pickup('mara_ring', 'maraRing', new THREE.Vector3(sx + 0.8, 0.6, sz + 0.5), ring, 1);
    }
    B.lamp('bus_lamp', sx, 2.3, sz, { color: 0xbfd6ff, intensity: 6, distance: 8, on: true, kind: 'none', outdoor: true, flicker: 0.9 });
    B.zone('busShelter', sx - 2, sx + 2, sz - 2, sz + 2);
  }

  // ================= general store (west) =================
  { const st = shell(B, M, { id: 'store', x0: -40, x1: -32, z0: -14, z1: -7, H: 2.9, door: { side: 'x+', c: -10.5 }, ext: M.brick,
      windows: [{ side: 'x+', c: -8.2, w: 1.1, kind: 'window', y0: 0.9, y1: 2.0 }, { side: 'z+', c: -36, w: 1.2, kind: 'window', y0: 0.9, y1: 2.0 }, { side: 'x-', c: -10.5, w: 1.2, kind: 'window', y0: 0.9, y1: 2.0 }] });
    void st;
    B.lamp('store_lamp', -36, 2.7, -10.5, { color: 0xffd9a0, intensity: 5, distance: 9, on: true, kind: 'hang', flicker: 0.8 });
    B.table(-34.2, -10.5, 0.9, 3.2, 1.0, M.wood);                                // counter
    B.bookshelf(-39.78, -9.0, Math.PI / 2, 2.2); B.bookshelf(-39.78, -12.0, Math.PI / 2, 2.2);
    B.bookshelf(-36, -13.78, 0, 2.2); B.bookshelf(-36, -7.22, Math.PI, 2.0);
    B.crate(-38.3, -8.2, 0.7); B.crate(-38.3, -13.0, 0.6);
    B.readable('store_ledger', 'store_ledger', new THREE.Vector3(-34.2, 1.05, -9.7), 'Read ledger');
    const till = bx(0.4, 0.2, 0.3, M.metal, -34.2, 1.1, -11.3, 1, false); B.add(till);
    B.container('store_till', new THREE.Vector3(-34.2, 1.1, -11.0), null, 'x', 0, { item: 'battery', label: 'Open the till' });
    const shelfBox = bx(0.9, 0.12, 0.4, M.woodDark, -36, 0.6, -13.4, 1, false); B.add(shelfBox);
    B.container('store_stock', new THREE.Vector3(-36, 0.7, -13.0), shelfBox, 'z', 0.25, { item: 'bandage', label: 'Search the lower shelf' });
    B.zone('storeIn', -39.5, -32.5, -13.5, -7.5);
  }

  // ================= Tobias Wren's cottage (west) =================
  { shell(B, M, { id: 'wren', x0: -46, x1: -39, z0: 10, z1: 16, H: 2.7, door: { side: 'x+', c: 13 },
      windows: [{ side: 'z+', c: -42.5, w: 1.0, kind: 'window', y0: 0.9, y1: 1.9 }, { side: 'x-', c: 13, w: 1.0, kind: 'window', y0: 0.9, y1: 1.9 }] });
    B.lamp('wren_lamp', -43, 1.0, 11.2, { color: 0xffa860, intensity: 5, distance: 8, on: true, kind: 'table', flicker: 0.35 });
    B.table(-43, 11.2, 1.3, 0.7, 0.76, M.woodDark); B.chair(-43, 12.1, Math.PI, M.woodDark);
    B.bed('wren_cot', -44.6, 14.6, 0, false, 0.9, 1.9, M.fabric);
    B.readable('wren_diary', 'wren_diary', new THREE.Vector3(-43.4, 0.86, 11.2), 'Read diary');
    B.add(bx(0.6, 0.5, 0.4, M.woodDark, -40.2, 0.25, 11.0, 1.5)); B.col.addCenter(-40.2, 11.0, 0.6, 0.4);
    const tb = bx(0.5, 0.12, 0.04, M.metal, -40.2, 0.4, 11.22, 1, false); B.add(tb);
    B.container('wren_toolbox', new THREE.Vector3(-40.2, 0.5, 11.6), tb, 'z', 0.2, { item: 'battery', label: 'Open the toolbox' });
    B.add(bx(0.05, 0.5, 0.9, M.woodDark, -45.85, 1.6, 12.6, 1, false));
    B.zone('wrenIn', -45.5, -39.5, 10.5, 15.5);
  }

  // ================= Mara's camp: the farmhouse (east bank) =================
  { shell(B, M, { id: 'farm', x0: 54, x1: 62, z0: -34, z1: -27, H: 2.8, door: { side: 'z+', c: 59.2 }, ext: M.plaster,
      windows: [{ side: 'x-', c: -30.5, w: 1.2, kind: 'window', y0: 0.9, y1: 2.0 }, { side: 'x+', c: -30.5, w: 1.2, kind: 'window', y0: 0.9, y1: 2.0 }] });
    B.lamp('camp_lamp', 58, 0.95, -32.4, { color: 0xffb070, intensity: 4.5, distance: 8, on: true, kind: 'candle', flicker: 0.5 });
    B.table(58, -32.6, 1.6, 0.8, 0.76, M.woodDark);
    B.bed('camp_bed', 55.2, -30.4, 0, false, 0.8, 1.9, M.fabric);
    B.readable('camp_notes', 'camp_notes', new THREE.Vector3(57.2, 0.86, -32.6), 'Read Mara’s notes');
    // pinned map with red thread
    const map = bx(2.2, 1.2, 0.05, M.woodDark, 58, 1.6, -33.85, 1, false); B.add(map);
    const pts = [[-0.8, 0.3], [0.2, -0.3], [-0.3, 0.1], [0.8, 0.35], [0.1, 0.4], [-0.6, -0.3]].map(([a, b]) => new THREE.Vector3(58 + a, 1.6 + b, -33.8));
    B.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xaa2222 })));
    for (const p of pts) B.add(mesh(new THREE.SphereGeometry(0.03, 6, 6), new THREE.MeshStandardMaterial({ color: 0xaa2222 }), p.x, p.y, p.z + 0.04, false));
    B.readable('camp_map', 'camp_map', new THREE.Vector3(58, 1.5, -33.1), 'Study the map');
    const cb = bx(0.7, 0.4, 0.4, M.woodDark, 61.2, 0.2, -28.3, 1.5); B.add(cb); B.col.addCenter(61.2, -28.3, 0.7, 0.4);
    const lid = bx(0.7, 0.06, 0.4, M.wood, 61.2, 0.43, -28.3, 1, false); lid.userData.keep = true; B.add(lid);
    B.container('camp_box', new THREE.Vector3(61.2, 0.5, -28.9), lid, 'z', 0.0, { item: 'bandage', label: 'Open the supply box', onOpen: () => { lid.rotation.x = -0.8; lid.position.y = 0.55; } });
    for (let i = 0; i < 5; i++) B.add(cyl(0.05, 0.05, 0.11, M.metal, 56.3 + i * 0.22, 0.06, -28.2 - (i % 2) * 0.2, 8, false));
    B.zone('campIn', 54.5, 61.5, -33.5, -27.5);
  }

  // ================= the church (east bank) =================
  { const cx0 = 62, cx1 = 76, cz0 = -17, cz1 = 5, CH = 5.0;
    const cwin = (side: 'z+' | 'z-', c: number): Opening => ({ side, c, w: 1.1, kind: 'window', y0: 1.5, y1: 3.8 });
    shell(B, M, { id: 'church', x0: cx0, x1: cx1, z0: cz0, z1: cz1, H: CH, door: { side: 'x-', c: -6, w: 1.6 }, ext: M.brick,
      windows: [cwin('z+', 66), cwin('z+', 70), cwin('z+', 74), cwin('z-', 66), cwin('z-', 70), cwin('z-', 74)] });
    B.lamp('church_altar', 74.4, 1.6, -6, { color: 0xffb060, intensity: 7, distance: 13, on: true, kind: 'candle', flicker: 0.8 });
    B.lamp('church_nave', 68, 4.4, -6, { color: 0xffc890, intensity: 3.5, distance: 14, on: true, kind: 'hang', flicker: 0.9 });
    // pews + aisle
    for (let i = 0; i < 5; i++) {
      const px = 65 + i * 1.7;
      B.add(bx(0.5, 0.9, 5.2, M.woodDark, px, 0.45, -11.5, 1.5)); B.col.addCenter(px, -11.5, 0.5, 5.2);
      B.add(bx(0.5, 0.9, 5.2, M.woodDark, px, 0.45, 0.2, 1.5)); B.col.addCenter(px, 0.2, 0.5, 5.2);
    }
    B.rug(69, -6, 12, 1.8, 0x4a1218);
    // altar, cross, lectern
    B.add(bx(1.0, 1.0, 2.6, M.woodDark, 74.6, 0.5, -6, 1.5)); B.col.addCenter(74.6, -6, 1.0, 2.6);
    B.add(bx(1.04, 0.05, 2.7, M.paper, 74.6, 1.03, -6, 1, false));
    B.add(bx(0.1, 1.9, 0.1, M.woodDark, 75.7, 2.3, -6, 1, false)); B.add(bx(0.1, 0.1, 0.8, M.woodDark, 75.7, 2.7, -6, 1, false));
    B.add(bx(0.5, 1.2, 0.5, M.woodDark, 72.4, 0.6, -2.0, 1.5)); B.col.addCenter(72.4, -2.0, 0.5, 0.5);
    B.readable('church_book', 'church_notice', new THREE.Vector3(74.4, 1.12, -6), 'Read the parish book');
    // offering box + vestry cupboard
    const ob = bx(0.35, 0.5, 0.35, M.woodDark, 62.7, 0.25, -1.6, 1.5); B.add(ob); B.col.addCenter(62.7, -1.6, 0.4, 0.4);
    B.container('church_offering', new THREE.Vector3(63.1, 0.5, -1.6), null, 'x', 0, { item: 'battery', label: 'Open the offering box' });
    const vc = bx(0.5, 0.6, 0.04, M.woodDark, 75.5, 1.0, 4.65, 1, false); B.add(vc);
    B.add(bx(1.2, 2.0, 0.5, M.woodDark, 75.4, 1.0, 4.7, 1.5)); B.col.addCenter(75.4, 4.7, 1.2, 0.5);
    B.container('church_vestry', new THREE.Vector3(75.4, 1.0, 4.2), vc, 'z', -0.15, { item: 'bandage', label: 'Search the vestry cupboard' });
    // candle stands
    for (const z of [-9.5, -2.5]) { B.add(cyl(0.05, 0.08, 1.1, M.metal, 73.2, 0.55, z, 6, false)); B.lamp('church_c' + z, 73.2, 1.2, z, { color: 0xffa860, intensity: 3, distance: 7, on: true, kind: 'candle', flicker: 0.9 }); }
    // bell tower (outside, south-west corner) with its roof
    B.add(bx(3.2, 10, 3.2, M.brick, 60.2, 5, -14.6, 2.5)); B.col.addCenter(60.2, -14.6, 3.2, 3.2);
    const spire = mesh(new THREE.ConeGeometry(2.5, 3.2, 4), M.roof, 60.2, 11.6, -14.6); spire.rotation.y = Math.PI / 4; B.add(spire);
    B.zone('churchIn', 63, 75, -16, 4);
  }

  // ================= graveyard =================
  { const gx0 = 56, gx1 = 92, gz0 = 8, gz1 = 30;
    const wallM = M.concrete;
    // low wall with a gate gap on the north side (x 64..70)
    B.add(bx(64 - gx0, 0.9, 0.3, wallM, (gx0 + 64) / 2, 0.45, gz0, 2, false)); B.col.add(gx0, gz0 - 0.15, 64, gz0 + 0.15);
    B.add(bx(gx1 - 70, 0.9, 0.3, wallM, (70 + gx1) / 2, 0.45, gz0, 2, false)); B.col.add(70, gz0 - 0.15, gx1, gz0 + 0.15);
    B.add(bx(gx1 - gx0, 0.9, 0.3, wallM, (gx0 + gx1) / 2, 0.45, gz1, 2, false)); B.col.add(gx0, gz1 - 0.15, gx1, gz1 + 0.15);
    B.add(bx(0.3, 0.9, gz1 - gz0, wallM, gx0, 0.45, (gz0 + gz1) / 2, 2, false)); B.col.add(gx0 - 0.15, gz0, gx0 + 0.15, gz1);
    B.add(bx(0.3, 0.9, gz1 - gz0, wallM, gx1, 0.45, (gz0 + gz1) / 2, 2, false)); B.col.add(gx1 - 0.15, gz0, gx1 + 0.15, gz1);
    for (const px of [64, 70]) { B.add(bx(0.5, 1.8, 0.5, M.brick, px, 0.9, gz0, 1.5)); B.col.addCenter(px, gz0, 0.5, 0.5); }
    B.lamp('grave_lantern', 67, 2.0, gz0 + 0.4, { color: 0xffa860, intensity: 6, distance: 9, on: true, kind: 'candle', outdoor: true, flicker: 0.9 });
    // headstones on a loose grid
    for (let r = 0; r < 4; r++) for (let c = 0; c < 9; c++) {
      const x = 59.5 + c * 3.6 + (rnd() - 0.5) * 0.8, z = 12.5 + r * 4.2 + (rnd() - 0.5) * 0.8;
      if (x > 74 && z > 16 && x < 86 && z < 24) continue;            // the Hale plot is placed separately
      if (x > 82 && z > 24) continue;                                  // mausoleum
      const h = 0.7 + rnd() * 0.7; const s = bx(0.6, h, 0.14, M.concrete, x, h / 2, z, 1, false); s.rotation.set((rnd() - 0.5) * 0.14, (rnd() - 0.5) * 0.4, (rnd() - 0.5) * 0.14); B.add(s);
      B.add(bx(0.8, 0.04, 1.6, bankMat, x, 0.02, z + 0.9, 1, false)); B.col.addCenter(x, z, 0.6, 0.25);
    }
    // the Hale plot
    for (const [x, z, n] of [[76, 20, 'a'], [78.4, 20, 'b'], [80.8, 20, 'lily']] as [number, number, string][]) {
      const big = n === 'lily';
      B.add(bx(big ? 0.9 : 0.8, big ? 1.2 : 1.0, 0.18, M.concrete, x, big ? 0.6 : 0.5, z, 1, false)); B.col.addCenter(x, z, 0.9, 0.3);
      B.add(bx(0.9, 0.05, 1.8, bankMat, x, 0.03, z + 1.0, 1, false));
    }
    B.add(cyl(0.12, 0.18, 0.5, M.concrete, 80.8, 1.5, 20.0, 8, false)); // small angel pedestal
    B.readable('grave_lily', 'grave_lily', new THREE.Vector3(80.8, 0.8, 20.9), 'Read headstone');
    B.readable('grave_hale', 'grave_hale', new THREE.Vector3(76.0, 0.7, 20.9), 'Read headstone');
    // mausoleum
    B.add(bx(5, 3.4, 4, M.brick, 86.6, 1.7, 26.2, 2.5)); B.col.addCenter(86.6, 26.2, 5, 4);
    B.add(bx(5.6, 0.3, 4.6, M.concrete, 86.6, 3.55, 26.2, 2, false));
    B.add(bx(1.4, 2.4, 0.12, M.rust, 86.6, 1.2, 24.14, 1, false));
    B.readable('mausoleum', 'mausoleum', new THREE.Vector3(86.6, 1.4, 23.7), 'Inspect the iron door');
    B.lamp('grave_glow', 80.8, 0.4, 21.2, { color: 0x6c9cff, intensity: 3.2, distance: 7, on: true, kind: 'candle', outdoor: true, flicker: 0.6 });
    B.zone('graveyard', 62, 90, 10, 28);
  }

  // ================= decor: lamps along the new paths =================
  for (const [lx, lz, id] of [[22, -6.4, 'path_l1'], [54, -1.2, 'path_l2'], [-24, -12.6, 'path_l3'], [-22, 15.4, 'path_l4']] as [number, number, string][]) {
    const l = buildStreetLamp(M); l.group.position.set(lx, 0, lz); l.group.rotation.y = lz < -4 && lx > 0 ? 0 : Math.PI; B.add(l.group); B.col.addCenter(lx, lz, 0.3, 0.3);
    B.lamp(id, lx, 4.3, lz + (lz < -4 && lx > 0 ? 1 : -1), { color: 0xa8c8ff, intensity: 15, distance: 15, on: id !== 'path_l3', kind: 'none', outdoor: true, flicker: 0.6 });
  }
  B.named.village2 = true;
}

/** Distant mountain ring. Pure backdrop (not fogged, never reachable). */
export function buildMountains(B: Builder) {
  const mats = [new THREE.MeshBasicMaterial({ color: 0x0b1117, fog: false }), new THREE.MeshBasicMaterial({ color: 0x0f1820, fog: false })];
  const parts: THREE.BufferGeometry[][] = [[], []];
  const N = 22;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + Math.sin(i * 12.9) * 0.12, r = 320 + (i % 3) * 25;
    const h = 70 + ((i * 37) % 50), w = 70 + ((i * 53) % 40);
    const g = new THREE.ConeGeometry(w, h, 5 + (i % 3)).toNonIndexed();
    g.rotateY(i); g.translate(Math.cos(a) * r, h / 2 - 6, Math.sin(a) * r);
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    parts[i % 2].push(g);
  }
  parts.forEach((p, k) => { const m = new THREE.Mesh(mergeGeometries(p)!, mats[k]); m.userData.keep = true; m.frustumCulled = false; B.group.add(m); });
}
