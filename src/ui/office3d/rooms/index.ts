import type { Recipe } from '../recipe';

/** Every 3D room and how to fetch it. Each is its own small chunk, downloaded when the room first opens. */
export const ROOMS: Record<string, () => Promise<{ default: Recipe }>> = {
  intake: () => import('./intake'),
  heaven: () => import('./heaven'),
  hell: () => import('./hell'),
  reincarnation: () => import('./reincarnation'),
  limbo: () => import('./limbo'),
  valhalla: () => import('./valhalla'),
};
