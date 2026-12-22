/** Small cartoon props drawn in code at load time, in the ink-line style of art/office3d/props.webp. */
type Ctx = CanvasRenderingContext2D;
const INK = '#3b2a22', TAU = Math.PI * 2;
const ink = (x: Ctx, fill: string | null, w = 3.5) => { if (fill) { x.fillStyle = fill; x.fill(); } if (w) { x.lineWidth = w; x.strokeStyle = INK; x.stroke(); } };
const at = (f: (x: Ctx) => void, dx: number, dy: number, s = 1, r = 0) => (x: Ctx) => { x.save(); x.translate(dx, dy); x.rotate(r); x.scale(s, s); f(x); x.restore(); };

// Every glyph is drawn round 0,0 and is about 30 px across.
const G: Record<string, (x: Ctx) => void> = {
  note(x) { x.beginPath(); x.moveTo(-5, 10); x.lineTo(-5, -12); x.lineTo(11, -15); x.lineTo(11, 6); x.lineWidth = 4; x.strokeStyle = INK; x.stroke(); for (const [a, b] of [[-9, 10], [7, 6]]) { x.beginPath(); x.ellipse(a, b, 6, 4.5, -.3, 0, TAU); ink(x, '#4a6fa5', 2.5); } },
  heart(x) { x.beginPath(); x.moveTo(0, 13); x.bezierCurveTo(-24, -2, -12, -19, 0, -7); x.bezierCurveTo(12, -19, 24, -2, 0, 13); ink(x, '#e2526d'); },
  zzz(x) { x.strokeStyle = INK; x.lineWidth = 4; for (const [a, b, s] of [[-7, 6, 1], [6, -8, .7]]) { x.beginPath(); x.moveTo(a - 7 * s, b - 7 * s); x.lineTo(a + 6 * s, b - 7 * s); x.lineTo(a - 7 * s, b + 7 * s); x.lineTo(a + 6 * s, b + 7 * s); x.stroke(); } },
  key(x) { x.beginPath(); x.moveTo(-2, 0); x.lineTo(15, 0); x.moveTo(9, 0); x.lineTo(9, 7); x.moveTo(14, 0); x.lineTo(14, 6); x.lineWidth = 7; x.strokeStyle = INK; x.stroke(); x.lineWidth = 3; x.strokeStyle = '#f0c25e'; x.stroke(); x.beginPath(); x.arc(-8, 0, 7.5, 0, TAU); ink(x, '#f0c25e'); x.beginPath(); x.arc(-8, 0, 2.5, 0, TAU); ink(x, '#fff8e6', 2); },
  paw(x) { x.beginPath(); x.ellipse(0, 6, 9, 7.5, 0, 0, TAU); ink(x, '#a9714a', 2.5); for (const [a, b] of [[-11, -3], [-4, -10], [5, -10], [12, -3]]) { x.beginPath(); x.ellipse(a, b, 3.6, 4.6, 0, 0, TAU); ink(x, '#a9714a', 2.5); } },
  flame(x) { x.beginPath(); x.moveTo(0, -16); x.bezierCurveTo(4, -6, 13, -4, 11, 6); x.bezierCurveTo(9, 16, -9, 16, -11, 6); x.bezierCurveTo(-12, -1, -5, -2, 0, -16); ink(x, '#f2752c'); x.beginPath(); x.ellipse(0, 7, 5, 6, 0, 0, TAU); ink(x, '#ffd35c', 0); },
  gift(x) { x.beginPath(); x.rect(-12, -5, 24, 18); ink(x, '#c8402f'); x.beginPath(); x.rect(-3, -5, 6, 18); ink(x, '#f0c25e', 2); for (const s of [-1, 1]) { x.beginPath(); x.ellipse(s * 6, -10, 6, 4, s * .5, 0, TAU); ink(x, '#f0c25e', 2.5); } },
  flake(x) { x.strokeStyle = '#ffffff'; x.lineWidth = 3; for (let i = 0; i < 3; i++) { const a = i * TAU / 6; x.beginPath(); x.moveTo(-Math.cos(a) * 13, -Math.sin(a) * 13); x.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); x.stroke(); } },
  sock(x) { x.beginPath(); x.moveTo(-8, -15); x.lineTo(4, -15); x.lineTo(4, 2); x.quadraticCurveTo(14, 4, 12, 11); x.quadraticCurveTo(4, 16, -6, 10); x.quadraticCurveTo(-8, 6, -8, -15); ink(x, '#7fb3d0'); x.fillStyle = '#fff'; x.fillRect(-6.5, -8, 9, 3.5); x.fillRect(-6.5, -1, 9, 3.5); },
  horn(x) { x.beginPath(); x.moveTo(-14, -10); x.quadraticCurveTo(-4, 12, 14, 8); x.quadraticCurveTo(2, 2, 0, -12); x.closePath(); ink(x, '#e6cf9f'); x.beginPath(); x.ellipse(-7, -11, 7.5, 3.5, -.1, 0, TAU); ink(x, '#fff6df', 2.5); },
  star(x) { x.beginPath(); for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, r = k % 2 ? 6 : 14; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.closePath(); ink(x, '#ffd04a'); },
  coin(x) { x.beginPath(); x.arc(0, 0, 12, 0, TAU); ink(x, '#f0b93c'); x.beginPath(); x.rect(-2.5, -6, 5, 12); ink(x, '#b9822a', 0); },
  egg(x) { x.beginPath(); x.ellipse(0, 0, 10.5, 14, 0, 0, TAU); ink(x, '#f6c9d9'); x.strokeStyle = '#8e7cc3'; x.lineWidth = 3; x.beginPath(); x.moveTo(-9, 2); x.lineTo(-4, -3); x.lineTo(1, 2); x.lineTo(5, -3); x.lineTo(9, 2); x.stroke(); },
  drop(x) { x.beginPath(); x.moveTo(0, -14); x.bezierCurveTo(5, -4, 10, 0, 10, 5); x.bezierCurveTo(10, 15, -10, 15, -10, 5); x.bezierCurveTo(-10, 0, -5, -4, 0, -14); ink(x, '#7cc4e8'); },
  leaf(x) { x.beginPath(); x.moveTo(-12, 8); x.quadraticCurveTo(-8, -14, 13, -10); x.quadraticCurveTo(12, 10, -12, 8); ink(x, '#6fae5c', 3); },
  petal(x) { x.beginPath(); x.ellipse(0, 0, 8, 5, .5, 0, TAU); ink(x, '#ffc0d9', 2); },
  puffball(x) { x.beginPath(); x.arc(0, 0, 10, 0, TAU); x.fillStyle = 'rgba(214,240,255,.5)'; x.fill(); x.lineWidth = 2; x.strokeStyle = 'rgba(255,255,255,.95)'; x.stroke(); x.beginPath(); x.arc(-3, -4, 2.4, 0, TAU); x.fillStyle = '#fff'; x.fill(); },
  clip(x) { x.beginPath(); x.roundRect(-10, -12, 20, 26, 3); ink(x, '#fff8e6'); x.beginPath(); x.rect(-5, -15, 10, 5); ink(x, '#b98654', 2.5); x.strokeStyle = '#8a7a68'; x.lineWidth = 2.4; for (const y of [-4, 2, 8]) { x.beginPath(); x.moveTo(-6, y); x.lineTo(6, y); x.stroke(); } },
};
export type Extra = [w: number, h: number, ax: number, ay: number, draw: (x: Ctx) => void];
const bubble = (g: string, s = 1): Extra => [64, 66, 32, 63, (x) => {
  x.beginPath(); x.roundRect(5, 4, 54, 44, 12); ink(x, '#fffaf0', 4);
  x.beginPath(); x.moveTo(25, 47); x.lineTo(32, 60); x.lineTo(38, 47); ink(x, '#fffaf0', 4); x.fillStyle = '#fffaf0'; x.fillRect(26, 41, 12, 7);
  at(G[g], 32, 26, s)(x);
}];
const loose = (g: string, s = 1, box = 40): Extra => [box, box, box / 2, box / 2, at(G[g], box / 2, box / 2, s)];
const bit = (c: string): Extra => [24, 24, 12, 12, (x) => { x.fillStyle = c; x.translate(12, 12); x.rotate(.5); x.fillRect(-9, -5, 18, 10); }];

export const EXTRAS: Record<string, Extra> = {
  ...Object.fromEntries(['note', 'heart', 'zzz', 'key', 'paw', 'flame', 'gift', 'sock', 'horn', 'star', 'egg', 'drop', 'leaf', 'clip'].map((g) => [`b_${g}`, bubble(g)])),
  ...Object.fromEntries(['note', 'heart', 'zzz', 'key', 'flake', 'gift', 'sock', 'horn', 'coin', 'egg', 'drop', 'leaf', 'petal', 'puffball', 'flame'].map((g) => [g, loose(g)])),
  bit_r: bit('#e2526d'), bit_y: bit('#ffd04a'), bit_b: bit('#5fa8e0'), bit_g: bit('#6fc36a'),
  // worn by a soul on its way out; anchored where they touch the bubble
  bow: [64, 40, 32, 34, (x) => { for (const s of [-1, 1]) { x.beginPath(); x.moveTo(32, 22); x.lineTo(32 + s * 27, 5); x.quadraticCurveTo(32 + s * 32, 22, 32 + s * 27, 38); x.closePath(); ink(x, '#d8483a'); } x.beginPath(); x.arc(32, 22, 7, 0, TAU); ink(x, '#f0c25e'); }],
  ring: [96, 40, 48, 18, (x) => { x.beginPath(); x.ellipse(48, 20, 44, 15, 0, 0, TAU); x.moveTo(74, 17); x.ellipse(48, 17, 26, 7, 0, 0, TAU, true); ink(x, '#ff7f6a'); x.fillStyle = '#fff8ee'; for (const a of [-24, 24, 0]) { x.fillRect(48 + a - 5, a ? 25 : 27, 10, 7); } }],
  party: [48, 56, 24, 52, (x) => { x.beginPath(); x.moveTo(24, 6); x.lineTo(42, 52); x.quadraticCurveTo(24, 58, 6, 52); x.closePath(); ink(x, '#5b6fd0'); x.fillStyle = '#ffd04a'; for (const [a, b] of [[24, 24], [17, 42], [31, 40]]) { x.beginPath(); x.arc(a, b, 3.5, 0, TAU); x.fill(); } x.beginPath(); x.arc(24, 7, 5.5, 0, TAU); ink(x, '#ff7aa2', 3); }],
  balloon: [60, 116, 30, 112, (x) => { x.beginPath(); x.moveTo(30, 54); x.quadraticCurveTo(22, 80, 30, 114); x.lineWidth = 2.5; x.strokeStyle = INK; x.stroke(); at(G.heart, 30, 29, 1.75)(x); x.beginPath(); x.ellipse(19, 18, 4, 6, .5, 0, TAU); x.fillStyle = 'rgba(255,255,255,.7)'; x.fill(); }],
  helm: [84, 40, 42, 36, (x) => { for (const s of [-1, 1]) { x.beginPath(); x.moveTo(42 + s * 25, 26); x.quadraticCurveTo(42 + s * 42, 20, 42 + s * 36, 3); x.quadraticCurveTo(42 + s * 26, 12, 42 + s * 20, 15); x.closePath(); ink(x, '#f3e3b8'); } x.beginPath(); x.moveTo(13, 36); x.quadraticCurveTo(14, 8, 42, 8); x.quadraticCurveTo(70, 8, 71, 36); x.closePath(); ink(x, '#8f979c'); x.beginPath(); x.rect(38, 9, 8, 26); ink(x, '#c9a45a', 2.5); }],
};
