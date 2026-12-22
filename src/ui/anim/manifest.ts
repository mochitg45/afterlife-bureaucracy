export type Clip = 'work' | 'happy' | 'true' | 'walk' | 'flap' | 'burn' | 'bark';

/**
 * Which characters have hand-drawn frame clips, and how many frames each has.
 * Files live at public/art/anim/<id>/<clip>_<i>.webp. Adding art = one line here.
 */
export const ANIMS: Record<string, Partial<Record<Clip, number>>> = {
  dave: { work: 8, happy: 4, true: 8, walk: 24 },
  auditor: { work: 8, happy: 4, true: 8, walk: 24 },
  soul: { walk: 8 },
  fire: { burn: 6 },
  wings: { flap: 6 },
  seraphine: { work: 8, happy: 4, true: 8, walk: 24 },
  gary: { work: 8, happy: 4, true: 8, walk: 24 },
  'seraph-board': { work: 8, happy: 4, true: 8 },
  'choir-cherub': { work: 8, happy: 4, true: 8 },
  vassago: { work: 8, happy: 4, true: 8 },
  'qa-imp': { work: 8, happy: 4, true: 8 },
  malphas: { work: 8, happy: 4, true: 8 },
  brynhildr: { work: 8, happy: 4, true: 8 },
  sigrun: { work: 8, happy: 4, true: 8 },
  ottar: { work: 8, happy: 4, true: 8 },
  hjalti: { work: 8, happy: 4, true: 8 },
  bodhisattva: { work: 8, happy: 4, true: 8 },
  'auditor-true': { work: 8, happy: 4, true: 8 },
  keeper: { work: 8, happy: 4, true: 8 },
  // reactions still to come; staff without a reaction clip just keep working
  'dust-archivist': { work: 8, happy: 4, true: 8 },
  ferro: { work: 8, happy: 4, true: 8 },
  forgot: { work: 8, happy: 4, true: 8 },
  obroin: { work: 8, happy: 4, true: 8 },
  petra: { work: 8, happy: 4, true: 8 },
  lilith: { work: 8, happy: 4, true: 8 },
  grax: { work: 8, happy: 4, true: 8 },
  melodia: { work: 8, happy: 4, true: 8 },
  bev: { work: 8, happy: 4 },
  'karma-clerk': { work: 8, happy: 4, true: 8 },
  'gary-break': { work: 8, happy: 4, true: 8 },
  'auditor-fine': { work: 8, happy: 4, true: 8 },
  pemberton: { work: 8, happy: 4, true: 8 },
  nadia: { work: 8, happy: 4, true: 8 },
  'wheel-tech': { work: 8, happy: 4, true: 8 },
  'dave-cooked': { work: 8, happy: 4, true: 8 },
  'grandma-liu': { work: 8, happy: 4, true: 8 },
  'night-temp': { work: 8, happy: 4, true: 8 },
  'temp-stapler': { work: 8, happy: 4, true: 8 },
  'petty-cash': { work: 8, happy: 4, true: 8 },
  // told as one small story each: 24 frames, no walk and no `true` yet
  'v-einherjar': { work: 24, happy: 4 },
  'ny-baby': { work: 24 }, 'ny-resolution': { work: 24 }, 'ny-party': { work: 24 }, 'ny-firework': { work: 24 }, 'ny-time': { work: 24 },
  cerberus: { work: 8, walk: 8, bark: 4 },
  pumpkat: { work: 8, walk: 8, bark: 4 },
  jinglepup: { walk: 24, bark: 24 },
  snowfawn: { walk: 36, bark: 24 },
  sparkler: { walk: 24, bark: 24 },
  folio: { walk: 24, bark: 24 },
};

/** How far round the loop each next person starts (the golden cut), so no two in a crew ever move together. */
export const STAGGER = 0.382;

export const animFrameUrl = (id: string, clip: Clip, i: number) =>
  `${import.meta.env.BASE_URL}art/anim/${id}/${clip}_${i}.webp`;
