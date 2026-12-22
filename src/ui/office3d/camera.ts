import * as THREE from 'three';
import { W } from './sim';

/** How the room is looked at. Apart from the renderer, so a test can stand where the player stands. */
export const YAW = 0.27, PITCH = 0.7, cosP = Math.cos(PITCH);
/** FWD points to the viewer. */
export const RIGHT = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW)), FWD = new THREE.Vector3(Math.sin(YAW), 0, Math.cos(YAW));
export const DIR = new THREE.Vector3(FWD.x * cosP, Math.sin(PITCH), FWD.z * cosP), UP = new THREE.Vector3().crossVectors(DIR, RIGHT);
/** World height per art pixel of a member of staff. */
export const STAFF_K = 3.4 / 128;

/** Puts the camera where the room fills the width; `D` is the floor depth. Returns its distance. */
export function frameRoom(cam: THREE.PerspectiveCamera, D: number): number {
  const v = new THREE.Vector3(), tgt = new THREE.Vector3(6, 1.2, 5);
  // what must stay in view: the Arrivals door, the far corner of the pit, the tops of the walls
  const pts: [number, number, number][] = [[0.1, 1.6, D - 1], [0, 4.6, 3], [11.6, 0, 8.7], [W, 0, 4], [10.95, 5.35, 0], [1.2, 5.35, 0]];
  let dist = 50;
  for (let i = 0; i < 10; i++) {
    cam.position.copy(tgt).addScaledVector(DIR, dist); cam.lookAt(tgt); cam.updateMatrixWorld();
    let x0 = 9, x1 = -9, y1 = -9;
    for (const p of pts) { v.set(...p).project(cam); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y1 = Math.max(y1, v.y); }
    const half = Math.tan(cam.fov * Math.PI / 360) * dist;
    tgt.addScaledVector(RIGHT, (x0 + x1) / 2 * half * cam.aspect).addScaledVector(UP, (y1 - 0.99) * half);
    dist *= (x1 - x0) / 2;
  }
  cam.position.copy(tgt).addScaledVector(DIR, dist);
  return dist;
}
