// Lightweight 2D (XZ plane) collision: circles vs axis-aligned boxes, spatial grid, segment tests.
export interface Box {
  minX: number; maxX: number; minZ: number; maxZ: number;
  active: boolean;
  door?: boolean;
  stamp?: number;
}

const CELL = 6;
const key = (cx: number, cz: number) => (cx + 512) * 1024 + (cz + 512);

export class Collision {
  boxes: Box[] = [];
  private grid = new Map<number, Box[]>();
  private stamp = 1;

  add(minX: number, minZ: number, maxX: number, maxZ: number, door = false): Box {
    const b: Box = { minX, maxX, minZ, maxZ, active: true, door };
    this.boxes.push(b);
    const x0 = Math.floor(minX / CELL), x1 = Math.floor(maxX / CELL);
    const z0 = Math.floor(minZ / CELL), z1 = Math.floor(maxZ / CELL);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const k = key(x, z);
      let arr = this.grid.get(k);
      if (!arr) { arr = []; this.grid.set(k, arr); }
      arr.push(b);
    }
    return b;
  }

  addCenter(cx: number, cz: number, w: number, d: number, door = false): Box {
    return this.add(cx - w / 2, cz - d / 2, cx + w / 2, cz + d / 2, door);
  }

  private query(minX: number, minZ: number, maxX: number, maxZ: number, out: Box[]) {
    out.length = 0;
    const s = ++this.stamp;
    const x0 = Math.floor(minX / CELL), x1 = Math.floor(maxX / CELL);
    const z0 = Math.floor(minZ / CELL), z1 = Math.floor(maxZ / CELL);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) {
      const arr = this.grid.get(key(x, z));
      if (!arr) continue;
      for (const b of arr) {
        if (b.stamp === s) continue;
        b.stamp = s;
        if (b.active) out.push(b);
      }
    }
  }

  private tmp: Box[] = [];

  /** Resolve a circle position against boxes. Returns corrected position. */
  resolve(x: number, z: number, r: number, ignoreDoors = false): { x: number; z: number } {
    for (let iter = 0; iter < 3; iter++) {
      this.query(x - r, z - r, x + r, z + r, this.tmp);
      let moved = false;
      for (const b of this.tmp) {
        if (ignoreDoors && b.door) continue;
        const cx = Math.max(b.minX, Math.min(x, b.maxX));
        const cz = Math.max(b.minZ, Math.min(z, b.maxZ));
        let dx = x - cx, dz = z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        if (d2 < 1e-8) {
          // centre inside the box: push out along the shallowest axis
          const l = x - b.minX, rr = b.maxX - x, t = z - b.minZ, bt = b.maxZ - z;
          const m = Math.min(l, rr, t, bt);
          if (m === l) x = b.minX - r; else if (m === rr) x = b.maxX + r;
          else if (m === t) z = b.minZ - r; else z = b.maxZ + r;
        } else {
          const d = Math.sqrt(d2);
          const push = r - d;
          x += (dx / d) * push; z += (dz / d) * push;
        }
        moved = true;
      }
      if (!moved) break;
    }
    return { x, z };
  }

  /** True if the segment passes through any active box (optionally ignoring doors). */
  blocked(ax: number, az: number, bx: number, bz: number, ignoreDoors = false): boolean {
    this.query(Math.min(ax, bx) - 0.1, Math.min(az, bz) - 0.1, Math.max(ax, bx) + 0.1, Math.max(az, bz) + 0.1, this.tmp);
    const dx = bx - ax, dz = bz - az;
    for (const b of this.tmp) {
      if (ignoreDoors && b.door) continue;
      let t0 = 0, t1 = 1;
      // slab test X
      if (Math.abs(dx) < 1e-9) { if (ax < b.minX || ax > b.maxX) continue; }
      else {
        let a = (b.minX - ax) / dx, c = (b.maxX - ax) / dx;
        if (a > c) { const t = a; a = c; c = t; }
        t0 = Math.max(t0, a); t1 = Math.min(t1, c);
        if (t0 > t1) continue;
      }
      if (Math.abs(dz) < 1e-9) { if (az < b.minZ || az > b.maxZ) continue; }
      else {
        let a = (b.minZ - az) / dz, c = (b.maxZ - az) / dz;
        if (a > c) { const t = a; a = c; c = t; }
        t0 = Math.max(t0, a); t1 = Math.min(t1, c);
        if (t0 > t1) continue;
      }
      return true;
    }
    return false;
  }
}
