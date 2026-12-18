import * as THREE from 'three';
import { Builder } from './builder';
import type { GameAPI } from './types';
import { OX } from './upper';

/** Chapter 4: four 'memory echoes' placed in the Hale house. Only present when flags.chapter === 4. */
export const ECHO_SPOTS: { n: number; x: number; z: number; label: string }[] = [
  { n: 1, x: -8.5, z: -65, label: 'Listen: the nursery' },
  { n: 2, x: -8.5, z: -55, label: 'Listen: the study' },
  { n: 3, x: 8.5, z: -45, label: 'Listen: the dining room' },
  { n: 4, x: OX + 8.5, z: -65, label: 'Listen: Ines’s room' },
];
export const ECHO_POS: Record<number, { x: number; z: number }> = {};

export function buildEchoes(B: Builder, G: GameAPI) {
  if (G.flags['chapter'] !== 4) return;
  const mat = new THREE.MeshBasicMaterial({ color: 0xa8dcff, transparent: true, opacity: 0.9 });
  for (const s of ECHO_SPOTS) {
    // nudge the point to the nearest free floor spot (furniture varies by room)
    let bx = s.x, bz = s.z, found = false;
    for (let r = 0; r <= 4 && !found; r += 0.5) {
      for (let a = 0; a < 12 && !found; a++) {
        const x = s.x + Math.cos(a * 0.5236) * r, z = s.z + Math.sin(a * 0.5236) * r;
        const q = G.collision.resolve(x, z, 0.55, true);
        if (Math.hypot(q.x - x, q.z - z) < 0.01) { bx = x; bz = z; found = true; }
      }
    }
    ECHO_POS[s.n] = { x: bx, z: bz };
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), mat); orb.position.set(bx, 1.25, bz); orb.userData.keep = true; B.add(orb);
    B.lamp('echo' + s.n, bx, 1.5, bz, { color: 0x9fd0ff, intensity: 6, distance: 7, on: true, kind: 'none', flicker: 0.25 });
    B.updaters.push((_dt, t) => { orb.visible = !G.flags['echo' + s.n]; orb.position.y = 1.25 + Math.sin(t * 1.6 + s.n) * 0.07; });
    B.interactables.push({
      id: 'echo' + s.n, pos: new THREE.Vector3(bx, 1.25, bz), range: 2.4,
      label: () => (G.flags['echo' + s.n] ? null : s.label),
      use: () => G.event('echo', s.n),
    });
  }
}
