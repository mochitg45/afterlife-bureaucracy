import * as THREE from 'three';
import { C, T, type Builder, type Kit } from '../kit';
import type { OfficeLevel } from '../office';
import type { P3, Post, Pt, PuffKind, RGB, Step } from '../recipe';

/** Fittings and habits more than one recipe uses. */
export const TAU = Math.PI * 2;

/**
 * A working day: at the post something happens every few seconds (`jolt` names the machine that
 * reacts); with a drawn walk they also fetch `carry` from `to` and bring it home.
 */
export function work(at: Pt, to: Pt, o: { say?: string; carry?: string; puff?: P3; kind?: PuffKind; jolt?: string; for?: number; every?: number; flip?: boolean }): Post {
  const act: Step = { ...(o.say ? { say: o.say } : {}), ...(o.jolt ? { jolt: o.jolt, for: o.for } : {}), ...(o.puff ? { puff: [o.kind ?? 'rustle', ...o.puff] as [PuffKind, ...P3] } : {}) };
  const every = o.every ?? 5;
  return { at, flip: o.flip, idle: [every, act, 2], errand: [every, act, 2, to, 0.8, { carry: o.carry ?? 'folder', puff: ['rustle', to[0], 1.4, to[1]] }, 0.7, at, { carry: null }, 1] };
}

/** The head of the big stamp: pad, collar, turned handle, rod. */
export const head = (pad: string, collar: string, knob: string, rod: string, kt = T.wood) => (b: Builder, L: OfficeLevel) => {
  b.cyl(0, 0, 0, .64, .64, .2, pad, 0, 22); b.cyl(0, .2, 0, .6, .5, .12, collar, L === 1 ? 0 : T.metal, 22);
  b.lathe(0, .32, 0, [[.2, 0], [.16, .16], [.26, .42], [.24, .62], [.1, .74], [0, .76]], knob, kt, 14); b.cyl(0, 1.0, 0, .075, .075, 1.9, rod, T.metal, 8);
};
/** Holds the stamp from a post that stands anywhere, so nobody has to walk through it. */
export function crane({ b }: Kit, j: Pt, [x, z]: Pt, y: number, c: string, t = T.metal, h = 4.45) {
  b.box(x, y, z, .7, .16, .6, c, t); b.cyl(x, y + .16, z, .13, .11, h - y - .1, c, t, 12); b.ball(x, h + .03, z, .2, c, t);
  b.tube([[x, h - .05, z], [(x + j[0]) / 2, h + .12, (z + j[1]) / 2], [j[0], h - .05, j[1]]], .1, c, t, 8); b.cyl(j[0], h - .25, j[1], .2, .2, .3, c, t, 12);
}
export function harp(b: Builder, x: number, y: number, z: number, s: number, c: string) {
  b.box(x + .3 * s, y, z, 1.0 * s, .12 * s, .34 * s, c, T.metal);
  b.tube([[x - .1 * s, y + .1 * s, z], [x - .22 * s, y + 1.2 * s, z], [x - .1 * s, y + 2.0 * s, z], [x + .3 * s, y + 1.75 * s, z], [x + .75 * s, y + 1.95 * s, z]], .06 * s, c, T.metal, 14); b.tube([[x + .75 * s, y + 1.95 * s, z], [x + .45 * s, y + .9 * s, z], [x + .05 * s, y + .12 * s, z]], .09 * s, c, T.metal, 8);
  for (let i = 0; i < 5; i++) { const u = i / 5; b.cyl(x + (.0 + u * .55) * s, y + (.25 + u * 1.15) * s, z, .012, .012, (1.65 - u * 1.15) * s, '#fff6d8', T.glow, 4); }
}
/** A stand or lectern with a sloped top. */
export function lectern(b: Builder, x: number, z: number, c: string, t = T.wood, page = C.paper) { b.box(x, 0, z, .7, .12, .5, c, t); b.box(x, .12, z, .2, .9, .2, c, t); b.box(x, 1.0, z, .95, .1, .6, c, t, { x: .3 }); b.box(x, 1.1, z + .02, .72, .04, .44, page, 0, { x: .3 }); }
export function jar(b: Builder, x: number, y: number, z: number, c: string, lid = C.brass, s = 1) { b.lathe(x, y, z, [[0, 0], [.16 * s, 0], [.19 * s, .08 * s], [.19 * s, .3 * s], [.13 * s, .4 * s]], c, T.glow, 10); b.cyl(x, y + .4 * s, z, .15 * s, .15 * s, .08 * s, lid, T.metal, 10); }
export function mug(b: Builder, x: number, y: number, z: number, c: string, s = 1) { b.cyl(x, y, z, .1 * s, .11 * s, .22 * s, c, 0, 10); b.add(new THREE.TorusGeometry(.07 * s, .022 * s, 5, 8), b.mat(x + .13 * s, y + .11 * s, z), c, 0); }
export function chest(b: Builder, x: number, y: number, z: number, w: number, c = '#8a5a34', band = '#6d6a66') { b.box(x, y, z, w, w * .42, w * .6, c, T.wood); b.add(new THREE.CylinderGeometry(w * .3, w * .3, w, 12, 1, false, 0, Math.PI), b.mat(x, y + w * .42, z, { z: Math.PI / 2, y: 0 }), c, T.wood); for (const u of [-.3, .3]) b.box(x + u * w, y, z, w * .1, w * .5, w * .63, band, T.metal); b.box(x, y + w * .3, z + w * .31, w * .14, w * .16, .05, C.brass, T.metal); }
/** Light from a warm spot, faded over `r`. */
export const near = (x: number, z: number, X: number, Z: number, r: number) => Math.max(0, 1 - Math.hypot(x - X, z - Z) / r);
export const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** A strip of floor walked by the last pair of feet, 0..1 along z from `a` to `b`. */
export const ease = (v: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Shakes a part while its machine is being seen to. */
export const shake = (j: number, t: number) => (j ? Math.sin(t * 38) * 0.05 * Math.min(1, j) : 0);
