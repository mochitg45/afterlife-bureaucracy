import * as THREE from 'three';
import { cosP, frameRoom, FWD, RIGHT, STAFF_K } from './camera';
import { Builder, Kit } from './kit';
import { depthFor, Sim } from './sim';
import type { Pt, Recipe } from './recipe';
import type { OfficeLevel } from './office';

/** For the tests only: which staff faces the player cannot see from where the camera is, and what is in the way. */
const FACE: Pt[] = []; // art pixels right of and up from the feet: a grid over the face of a 134 px character
for (let x = -30; x <= 30; x += 10) for (let y = 62; y <= 108; y += 7) FACE.push([x, y]);

export interface Cover { who: string; share: number; by: string }
export function coveredHeads(room: Recipe, level: OfficeLevel): Cover[] {
  const ids = Object.keys(room.plan.posts), cam = new THREE.PerspectiveCamera(17, 1, 10, 120);
  frameRoom(cam, depthFor(false)); cam.updateMatrixWorld();
  const v = new THREE.Vector3(), seen = (x: number, y: number, z: number) => { v.set(x, y, z).project(cam); return [v.x, v.y, v.z] as const; };
  const pts = ids.flatMap((who) => { const [x, z] = room.plan.posts[who].at; return FACE.map(([a, b]) => ({ who, a, b, by: '', p: seen(x + RIGHT.x * a * STAFF_K * cosP, b * STAFF_K, z + RIGHT.z * a * STAFF_K * cosP) })); });
  const test = (g: THREE.BufferGeometry, by: string, m?: THREE.Matrix4) => {
    const pos = g.attributes.position, ix = g.index, n = ix ? ix.count : pos.count, w = new THREE.Vector3();
    const at: string[] = [], s = Array.from({ length: pos.count }, (_, i) => { w.fromBufferAttribute(pos, i); if (m) w.applyMatrix4(m); at.push(w.toArray().map((q) => q.toFixed(1)).join(' ')); return seen(w.x, w.y, w.z); });
    for (let i = 0; i < n; i += 3) {
      const [A, B, C] = [0, 1, 2].map((q) => s[ix ? ix.getX(i + q) : i + q]);
      const x0 = Math.min(A[0], B[0], C[0]), x1 = Math.max(A[0], B[0], C[0]), y0 = Math.min(A[1], B[1], C[1]), y1 = Math.max(A[1], B[1], C[1]);
      const area = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]);
      if (Math.abs(area) < 1e-12) continue;
      for (const q of pts) {
        const [x, y, z] = q.p;
        if (q.by || x < x0 || x > x1 || y < y0 || y > y1) continue;
        const u = ((x - A[0]) * (C[1] - A[1]) - (y - A[1]) * (C[0] - A[0])) / area, t = ((B[0] - A[0]) * (y - A[1]) - (B[1] - A[1]) * (x - A[0])) / area;
        if (u >= 0 && t >= 0 && u + t <= 1 && A[2] + (B[2] - A[2]) * u + (C[2] - A[2]) * t < z - 1e-5) q.by = `${by} at ${at[ix ? ix.getX(i) : i]}`;
      }
    }
  };
  const sim = new Sim(room.plan, { level, crew: ids.map((id) => ({ id, art: id })) }), k = new Kit(level, sim.foot, depthFor(false), () => true);
  room.look.build(k);
  test(k.b.geometry(), 'furniture'); test(k.bare.geometry(), 'furniture');
  const [jx, jz] = room.plan.queue.at(room.plan.queue.len), ram = new Builder(); room.look.ram(ram, level);
  test(ram.geometry(), 'the stamp', new THREE.Matrix4().makeTranslation(jx, 2.75, jz));
  for (const part of room.look.parts?.(level, sim) ?? []) { const b = new Builder(), m = new THREE.Object3D(); part.build(b); m.position.set(...part.at); part.move?.(m, 0, sim); m.updateMatrix(); if (m.visible) test(b.geometry(), 'a moving part', m.matrix); }
  // colleagues: whoever stands nearer, about as wide as they are drawn
  for (const q of pts) for (const o of ids) {
    const [x, z] = room.plan.posts[q.who].at, [X, Z] = room.plan.posts[o].at;
    if (o === q.who || q.by || (X - x) * FWD.x + (Z - z) * FWD.z <= 0) continue;
    const [fx, fy] = seen(X, 0, Z), [, ty] = seen(X, 128 * STAFF_K, Z), h = ty - fy, cx = (q.p[0] - fx) / (h * .36), cy = (q.p[1] - fy) / h;
    if (cy > 0 && cy < 1 && Math.hypot(cx, Math.max(0, cy - .62) / .38) < 1) q.by = o;
  }
  return ids.map((who) => { const mine = pts.filter((q) => q.who === who), hit = mine.filter((q) => q.by); return { who, share: hit.length / mine.length, by: [...new Set(hit.map((q) => q.by))].join(', ') }; });
}
