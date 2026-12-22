import * as THREE from 'three';
import { ANIMS, animFrameUrl, type Clip } from '../anim/manifest';
import faceCounts from '../../data/soul-faces.json';
import { EXTRAS } from './extras';

/**
 * Packs the game's own character frames into one texture, so the whole crowd draws in one call.
 * It is built on the phone from the files the app already ships: only the people on duty are
 * loaded, and a clip added to the anim manifest (a staff `walk`, say) is picked up by itself.
 */
/** [x, y, w, h, anchorX, anchorY]; the anchor is the feet, in pixels from the crop's top left. */
export type Frame = [number, number, number, number, number, number];
export interface Atlas { tex: THREE.CanvasTexture; w: number; h: number; f: Map<string, Frame>; clips: Map<string, number> }

const BASE = import.meta.env.BASE_URL;
/** Every character frame is a 192px square with the feet on this line, centred on x 96. */
export const FOOT = 180, CX = 96;
const WIDTH = 2048, MAX_H = 4096, MAX_FRAMES = 24;
const FACE = 74;
const STAFF_CLIPS = ['work', 'happy', 'true', 'walk', 'bark'] as const;
/**
 * Most frames to take of any one clip, so that a full room fits the sheet: a first guess
 * from the count (4096 px holds about 500 slim frames), which buildAtlas lowers if the drawings are wide.
 * A crew with every clip drawn at 24 plays them at 16 or 12 instead of losing the room.
 */
export const frameCap = (arts: string[]): number => [MAX_FRAMES, 16, 12, 8].find((cap) => {
  let n = 0;
  for (const a of new Set(arts)) for (const c of STAFF_CLIPS) n += Math.min(cap, ANIMS[a]?.[c] ?? 0);
  return n <= 440;
}) ?? 6;

/** Bubbles, papers, stars and puffs, packed in art/office3d/props.webp. */
const PROPS: Record<string, Frame> = {
  blob: [2, 2, 96, 96, 48, 48], v_up: [100, 2, 72, 72, 36, 36], v_down: [174, 2, 72, 72, 36, 36], puff: [248, 2, 70, 66, 35, 33], smoke: [320, 2, 70, 66, 35, 33],
  b_coffee: [392, 2, 64, 66, 32, 63], b_coin: [2, 100, 64, 66, 32, 63], b_ok: [68, 100, 64, 66, 32, 63], paper: [134, 100, 52, 56, 26, 28], folder: [188, 100, 64, 54, 32, 27],
  stack: [254, 100, 64, 54, 32, 27], env: [320, 100, 60, 48, 30, 24], star: [382, 100, 48, 48, 24, 24], ember: [432, 100, 48, 48, 24, 24], horns: [2, 168, 64, 32, 32, 30], halo: [68, 168, 64, 24, 32, 12],
};

export const FACE_IDS = Object.entries(faceCounts as Record<string, number>)
  .flatMap(([k, n]) => Array.from({ length: n }, (_, i) => `${k}-${String(i + 1).padStart(2, '0')}`));

export const loadImage = (src: string): Promise<HTMLImageElement | null> => new Promise((ok) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => ok(null);
  i.src = src;
});

interface Item { name: string; img: CanvasImageSource; sx: number; sy: number; sw: number; sh: number; ax: number; ay: number; w: number; h: number }

/** `arts` are art names (dave, gary-break, folio): whoever is in the room. `babies`: the newborns its exits hand out. */
export async function buildAtlas(arts: string[], babies: string[] = [], cap = frameCap(arts)): Promise<Atlas> {
  const clips = new Map<string, number>(), jobs: Promise<{ name: string; img: HTMLImageElement | null; foot: number; cx: number }>[] = [];
  const clip = (art: string, c: Clip, foot = FOOT, cx = CX) => {
    const have = ANIMS[art]?.[c] ?? 0, n = Math.min(have, cap);
    if (!n) return;
    clips.set(`${art}_${c}`, n);
    for (let i = 0; i < n; i++) jobs.push(loadImage(animFrameUrl(art, c, Math.floor(i * have / n))).then((img) => ({ name: `${art}_${c}_${i}`, img, foot, cx })));
  };
  for (const art of new Set(arts)) {
    for (const c of STAFF_CLIPS) clip(art, c);
    if (!ANIMS[art]?.work && !ANIMS[art]?.bark) jobs.push(loadImage(`${BASE}art/chars/${art}.webp`).then((img) => ({ name: `${art}_still`, img, foot: 0, cx: 0 })));
  }
  for (const b of babies) jobs.push(loadImage(`${BASE}art/anim/reborn/${b}.webp`).then((img) => ({ name: `baby_${b}_still`, img, foot: 0, cx: 0 })));
  clip('soul', 'walk', 168);
  clip('fire', 'burn', 120, 90);
  clip('wings', 'flap', 75, 120);
  const [frames, faces, props, shine] = await Promise.all([
    Promise.all(jobs),
    Promise.all(FACE_IDS.map((id) => loadImage(`${BASE}art/souls/${id}.webp`))),
    loadImage(`${BASE}art/office3d/props.webp`),
    loadImage(`${BASE}art/anim/soul/orb-shine.webp`),
  ]);
  if (!props || !frames.some((x) => x.name === 'soul_walk_0' && x.img)) throw new Error('office art missing');

  const items: Item[] = [];
  // Crop every frame to its drawing. All of them go into one small sheet, so there is one read-back, not hundreds.
  const S = 48, COLS = 32, ok = frames.filter((x) => x.img), probe = document.createElement('canvas');
  probe.width = COLS * S; probe.height = Math.ceil(ok.length / COLS) * S;
  const px = probe.getContext('2d', { willReadFrequently: true })!;
  ok.forEach(({ img }, i) => px.drawImage(img!, (i % COLS) * S, Math.floor(i / COLS) * S, S, S));
  const alpha = px.getImageData(0, 0, probe.width, probe.height).data;
  ok.forEach(({ name, img, foot, cx }, i) => {
    let x0 = S, y0 = S, x1 = -1, y1 = -1;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (alpha[((Math.floor(i / COLS) * S + y) * probe.width + (i % COLS) * S + x) * 4 + 3] > 6) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 < 0) return;
    const im = img!, kx = im.naturalWidth / S, ky = im.naturalHeight / S;
    const sx = Math.max(0, (x0 - 1) * kx), sy = Math.max(0, (y0 - 1) * ky), sw = Math.min(im.naturalWidth, (x1 + 2) * kx) - sx, sh = Math.min(im.naturalHeight, (y1 + 2) * ky) - sy;
    if (name.endsWith('_still')) { // a portrait with no clips: as tall as everybody else, standing on the bottom of its drawing
      const H = name.startsWith('baby_') ? 74 : 134, k = Math.min(H / sh, H * 1.05 / sw);
      items.push({ name, img: im, sx, sy, sw, sh, w: Math.round(sw * k), h: Math.round(sh * k), ax: sw * k / 2, ay: sh * k - 4 });
    } else items.push({ name, img: im, sx, sy, sw, sh, w: Math.ceil(sw), h: Math.ceil(sh), ax: cx - sx, ay: foot - sy });
  });
  FACE_IDS.forEach((id, i) => { const im = faces[i]; if (im) items.push({ name: `face_${id}`, img: im, sx: 0, sy: 0, sw: im.naturalWidth, sh: im.naturalHeight, w: FACE, h: FACE, ax: FACE / 2, ay: FACE / 2 }); });
  for (const [name, [x, y, w, h, ax, ay]] of Object.entries(PROPS)) items.push({ name, img: props, sx: x, sy: y, sw: w, sh: h, w, h, ax, ay });
  for (const [name, [w, h, ax, ay, draw]] of Object.entries(EXTRAS)) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d')!; g.lineJoin = g.lineCap = 'round'; draw(g);
    items.push({ name, img: c, sx: 0, sy: 0, sw: w, sh: h, w, h, ax, ay });
  }

  // shelves, tallest first
  items.sort((a, b) => b.h - a.h);
  const f = new Map<string, Frame>();
  let x = 2, y = 2, row = 0;
  for (const it of items) {
    if (x + it.w + 2 > WIDTH) { x = 2; y += row + 3; row = 0; }
    f.set(it.name, [x, y, it.w, it.h, it.ax, it.ay]);
    x += it.w + 3; row = Math.max(row, it.h);
  }
  const h = Math.ceil((y + row + 2) / 128) * 128;
  if (h > MAX_H) { // wide drawings: the count above was too hopeful, so take fewer of each (the files are in the cache by now)
    if (cap <= 4) throw new Error('office art too large');
    return buildAtlas(arts, babies, cap - 4);
  }
  const c = document.createElement('canvas');
  c.width = WIDTH; c.height = h;
  const g = c.getContext('2d')!;
  for (const it of items) {
    const [X, Y] = f.get(it.name)!;
    if (!it.name.startsWith('face_')) { g.drawImage(it.img, it.sx, it.sy, it.sw, it.sh, X, Y, it.w, it.h); continue; }
    // the face, inside its bubble, under the bubble's own shine
    g.save(); g.beginPath(); g.arc(X + FACE / 2, Y + FACE / 2, FACE / 2 - 0.5, 0, Math.PI * 2); g.clip();
    g.fillStyle = '#dff3ff'; g.fillRect(X, Y, FACE, FACE); g.drawImage(it.img, X, Y, FACE, FACE);
    if (shine) g.drawImage(shine, 8, 8, 74, 74, X, Y, FACE, FACE);
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 4;
  tex.onUpdate = () => { c.width = c.height = 0; }; // on the GPU now; the 10 MB canvas copy can go
  return { tex, w: WIDTH, h, f, clips };
}
