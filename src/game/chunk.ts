import * as THREE from 'three';

/**
 * Splits a big InstancedMesh into spatial cells so the renderer can frustum-cull
 * whole groups of instances instead of always drawing every tree.
 * Returns the replacement meshes (the source mesh is not modified).
 */
export function chunkInstanced(src: THREE.InstancedMesh, cell = 36): THREE.InstancedMesh[] {
  const buckets = new Map<string, number[]>();
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  for (let i = 0; i < src.count; i++) {
    src.getMatrixAt(i, m); p.setFromMatrixPosition(m);
    const k = Math.floor(p.x / cell) + ',' + Math.floor(p.z / cell);
    let a = buckets.get(k); if (!a) buckets.set(k, a = []); a.push(i);
  }
  const out: THREE.InstancedMesh[] = [];
  const col = new THREE.Color();
  for (const idx of buckets.values()) {
    const mesh = new THREE.InstancedMesh(src.geometry, src.material, idx.length);
    idx.forEach((i, j) => {
      src.getMatrixAt(i, m); mesh.setMatrixAt(j, m);
      if (src.instanceColor) { src.getColorAt(i, col); mesh.setColorAt(j, col); }
    });
    mesh.castShadow = src.castShadow; mesh.receiveShadow = src.receiveShadow;
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere(); mesh.frustumCulled = true;
    out.push(mesh);
  }
  src.dispose();
  return out;
}
