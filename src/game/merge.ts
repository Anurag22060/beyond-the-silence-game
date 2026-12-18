import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const CHUNK = 34;

function hasKeep(o: THREE.Object3D, root: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p && p !== root.parent; p = p.parent) if (p.userData.keep) return true;
  return false;
}

/**
 * Merge all static meshes under `root` into a few big meshes, bucketed by material and spatial chunk.
 * Anything flagged `userData.keep` (doors, drawers, animated props…) is left untouched.
 * This cuts draw calls by roughly an order of magnitude, which matters on phones and tablets.
 */
export function mergeStatic(root: THREE.Group): { before: number; after: number } {
  root.updateMatrixWorld(true);
  const buckets = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  const remove: THREE.Mesh[] = [];
  let before = 0;
  root.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as any).isInstancedMesh || !m.visible) return;
    if (hasKeep(m, root)) return;
    before++;
    const wp = new THREE.Vector3(); m.getWorldPosition(wp);
    const chunk = `${Math.floor(wp.x / CHUNK)}_${Math.floor(wp.z / CHUNK)}`;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const geo = m.geometry as THREE.BufferGeometry;
    const pieces: [THREE.BufferGeometry, THREE.Material][] = [];
    if (Array.isArray(m.material)) {
      const src = geo.index ? geo : geo;
      for (const g of src.groups) {
        const sub = src.clone();
        if (src.index) { const idx = Array.from(src.index.array.slice(g.start, g.start + g.count)); sub.setIndex(idx); }
        sub.clearGroups();
        pieces.push([sub, mats[g.materialIndex ?? 0]]);
      }
    } else pieces.push([geo.clone(), mats[0]]);
    for (const [pg, mat] of pieces) {
      let g2 = pg.index ? pg.toNonIndexed() : pg;
      g2.applyMatrix4(m.matrixWorld);
      // only keep the attributes every geometry shares
      for (const k of Object.keys(g2.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g2.deleteAttribute(k);
      if (!g2.attributes.uv) g2.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g2.attributes.position.count * 2), 2));
      if (!g2.attributes.normal) g2.computeVertexNormals();
      g2.clearGroups();
      const key = `${mat.uuid}|${chunk}|${m.castShadow ? 1 : 0}`;
      let b = buckets.get(key);
      if (!b) { b = { mat, geos: [] }; buckets.set(key, b); }
      b.geos.push(g2);
    }
    remove.push(m);
  });
  for (const m of remove) m.parent?.remove(m);
  let after = 0;
  for (const [key, b] of buckets) {
    const merged = mergeGeometries(b.geos, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, b.mat);
    mesh.castShadow = key.endsWith('|1'); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
    root.add(mesh); after++;
    for (const g of b.geos) g.dispose();
  }
  // drop now-empty groups
  const empties: THREE.Object3D[] = [];
  root.traverse(o => { if (o !== root && o.children.length === 0 && !(o as THREE.Mesh).isMesh && !(o as any).isLight && !o.userData.keep) empties.push(o); });
  for (const e of empties) e.parent?.remove(e);
  return { before, after };
}
