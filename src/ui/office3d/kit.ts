// The building kit every room is made from. Every static thing in a room is merged into ONE mesh (plus one ink-outline pass), painted by one shader.
import * as THREE from 'three';
import { W } from './sim';
import type { OfficeLevel } from './office';
import type { P3, Rect } from './recipe';

/** What a surface is made of; the shader paints each its own way. */
export const T = { plain: 0, wood: 1, paper: 2, floor: 3, plaster: 4, glow: 5, metal: 6, panel: 7, cloth: 8, brick: 9, log: 10, stripe: 11, stone: 12 };
export const C = { wood: '#8f5c38', top: '#b98654', dark: '#6b4128', green: '#7aa583', greenCap: '#5d8a69', cab: '#8f9b88', cabFace: '#9eaa96', brass: '#e0a844', paper: '#f7ecd0', red: '#b34a35', rope: '#6f4a80', stone: '#e9dcc0', ink: '#3b2a22' };

type V3 = P3;
export interface Turn { x?: number; y?: number; z?: number; sx?: number; sy?: number; sz?: number }

/** Collects painted shapes into one geometry. */
export class Builder {
  private p: number[] = []; private n: number[] = []; private c: number[] = []; private f: number[] = []; private m: number[] = []; private s: number[] = [];
  add(geo: THREE.BufferGeometry, m: THREE.Matrix4, color: string, type = 0, box: V3 | null = null): this {
    const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    const col = new THREE.Color(color), nm = new THREE.Matrix3().getNormalMatrix(m), v = new THREE.Vector3(), w = new THREE.Vector3(), avg = new Map<string, THREE.Vector3>();
    const key = (i: number) => P.getX(i).toFixed(3) + P.getY(i).toFixed(3) + P.getZ(i).toFixed(3);
    if (!box) for (let i = 0; i < P.count; i++) { const k = key(i); if (!avg.has(k)) avg.set(k, new THREE.Vector3()); avg.get(k)!.add(w.fromBufferAttribute(N, i)); }
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); w.fromBufferAttribute(N, i);
      const o = box ? new THREE.Vector3(Math.sign(v.x), Math.sign(v.y), Math.sign(v.z)) : avg.get(key(i))!.clone().normalize();
      if (box) { const [bw, bh] = Math.abs(w.x) > .5 ? [box[2], box[1]] : Math.abs(w.y) > .5 ? [box[0], box[2]] : [box[0], box[1]]; this.f.push(U.getX(i) * bw, U.getY(i) * bh, bw, bh); }
      else this.f.push(U ? U.getX(i) : 0, U ? U.getY(i) : 0, -1, -1);
      v.applyMatrix4(m); w.applyMatrix3(nm).normalize(); const len = o.length(); o.applyMatrix3(nm).normalize().multiplyScalar(len);
      this.p.push(v.x, v.y, v.z); this.n.push(w.x, w.y, w.z); this.s.push(o.x, o.y, o.z); this.c.push(col.r, col.g, col.b); this.m.push(type);
    }
    if (g !== geo) g.dispose();
    geo.dispose();
    return this;
  }
  mat(x: number, y: number, z: number, r: Turn = {}) { return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(r.x || 0, r.y || 0, r.z || 0)), new THREE.Vector3(r.sx || 1, r.sy || 1, r.sz || 1)); }
  /** x, z are the centre; y is the bottom. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, c: string, t = 0, r?: Turn) { return this.add(new THREE.BoxGeometry(w, h, d), this.mat(x, y + h / 2, z, r), c, t, [w, h, d]); }
  /** From a floor rectangle. */
  rect(o: Rect, y: number, h: number, c: string, t = 0) { return this.box((o[0] + o[2]) / 2, y, (o[1] + o[3]) / 2, o[2] - o[0], h, o[3] - o[1], c, t); }
  cyl(x: number, y: number, z: number, r0: number, r1: number, h: number, c: string, t = 0, seg = 14, r?: Turn) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), this.mat(x, y + h / 2, z, r), c, t); }
  ball(x: number, y: number, z: number, r: number, c: string, t = 0, q: Turn = {}, seg = 12) { return this.add(new THREE.SphereGeometry(r, seg, Math.ceil(seg * .66)), this.mat(x, y, z, q), c, t); }
  lathe(x: number, y: number, z: number, pts: [number, number][], c: string, t = 0, seg = 14, r?: Turn) { return this.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg), this.mat(x, y, z, r), c, t); }
  tube(pts: V3[], r: number, c: string, t = 0, seg = 10, rs = 6) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, rs), new THREE.Matrix4(), c, t); }
  papers(x: number, y: number, z: number, w: number, h: number, d: number, n = 0) { this.box(x, y, z, w, h, d, C.paper, T.paper, { y: ((n * 7) % 5 - 2) * .05 }); return this; }
  scroll(x: number, y: number, z: number, l: number, ry = 0) { this.cyl(x, y - l / 2 + .09, z, .09, .09, l, C.paper, 0, 10, { z: Math.PI / 2, y: ry }); this.cyl(x, y - .05 + .09, z, .1, .1, .1, C.red, 0, 10, { z: Math.PI / 2, y: ry }); return this; }
  geometry() {
    const g = new THREE.BufferGeometry(), a = (n: string, d: number[], s: number) => g.setAttribute(n, new THREE.Float32BufferAttribute(d, s));
    a('position', this.p, 3); a('normal', this.n, 3); a('color', this.c, 3); a('fu', this.f, 4); a('mt', this.m, 1); a('sn', this.s, 3); return g;
  }
}

/** The painted look: ink on every edge, a lit rim beside it, wood grain, paper edges, plaster blotches, pools of lamp light. */
export const shared = { uFloor: { value: 1 }, uFloorC: { value: new THREE.Color('#a2b8a8') }, uWalls: { value: new THREE.Vector2(1, 1) }, uFog: { value: new THREE.Vector4(0, 0, 0, 0) }, uLamps: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Vector4(0, -99, 0, 1)) }, uLampC: { value: [0, 1, 2, 3, 4, 5].map(() => new THREE.Color(0)) }, uThick: { value: .04 } };
export function roomMaterial(): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 fu; attribute float mt; varying vec4 vFu; varying float vMt; varying vec3 vWp; varying vec3 vWn;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vFu = fu; vMt = mt; vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = mat3(modelMatrix) * objectNormal;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec4 vFu; varying float vMt; varying vec3 vWp; varying vec3 vWn; uniform float uFloor; uniform vec3 uFloorC; uniform vec2 uWalls; uniform vec4 uFog; uniform vec4 uLamps[6]; uniform vec3 uLampC[6];
      float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
      float line(float x, float w, float a){ float d = abs(fract(x - .5) - .5); return 1. - smoothstep(w, w + a * 1.4, d); }
      vec3 paint(vec3 c){
        vec3 n = abs(vWn); vec2 g = n.y > .6 ? vWp.xz : n.x > .6 ? vWp.zy : vWp.xy; float px = max(max(fwidth(vWp.x), fwidth(vWp.y)), fwidth(vWp.z)); float t = floor(vMt + .5); bool edged = vFu.z > 0.;
        float wash = ns(g * 1.3) * .6 + ns(g * 4.7) * .4; vec3 ink = c * vec3(.42, .36, .38);
        if (t == 1.) { vec2 q = edged && vFu.z < vFu.w ? vFu.yx : vFu.xy; if (!edged) q = g; float w = ns(vec2(q.x * .8, q.y * 7.) + floor(vWp.x)); c *= .86 + .22 * w; c = mix(c, c * .74, .55 * smoothstep(.86, .98, sin((q.y * 13. + w * 5.)) * .5 + .5)); }
        if (t == 2.) { if (n.y < .6) c = mix(c, c * vec3(.72, .64, .55), .75 * line(vFu.y * 13. + ns(g * 6.) * .5, .1, px * 13.)); }
        if (t == 3.) {
          if (uFloor < .5) { float r = floor(vWp.z / .62); c *= .84 + .22 * h21(vec2(r, floor((vWp.x + r * 1.7) / 3.1))) + .08 * ns(vec2(vWp.x, vWp.z * 9.)); c = mix(c, c * .6, .8 * max(line(vWp.z / .62, .025, px / .62), line((vWp.x + r * 1.7) / 3.1, .007, px / 3.1))); }
          else if (uFloor < 2.5) { vec2 k = floor(vWp.xz); if (uFloor > 1.5) c = mix(c, uFloorC, mod(k.x + k.y, 2.) * .55); c *= .95 + .07 * h21(k); c = mix(c, c * .72, .6 * max(line(vWp.x, .014, px), line(vWp.z, .014, px))); }
          else if (uFloor < 3.5) { float f = ns(vWp.xz * .9) * .6 + ns(vWp.xz * 2.3 + 7.) * .4; c = mix(uFloorC, c, smoothstep(.25, .6, f)); for (int i = 0; i < 2; i++) { float e = abs(f - (i == 0 ? .42 : .6)); c = mix(c, uFloorC * .82, .5 * (1. - smoothstep(.006, .012 + px * .5, e))); } }
          else if (uFloor < 4.5 || (uFloor > 7.5 && uFloor < 8.5)) { vec2 q = vWp.xz / 1.25, k = floor(q); float a1 = 9., a2 = 9.; vec2 id; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = k + vec2(i, j), o = g + .18 + .64 * vec2(h21(g), h21(g + 9.1)); float d = max(abs(o.x - q.x), abs(o.y - q.y)); if (d < a1) { a2 = a1; a1 = d; id = g; } else if (d < a2) a2 = d; }
            float seam = 1. - smoothstep(.03, .05 + px, a2 - a1); c *= .84 + .26 * h21(id) + .1 * (wash - .5); if (uFloor < 4.5) { float hot = smoothstep(.42, .62, ns(vWp.xz * .55 + 3.)); c = mix(c, mix(c * .45, uFloorC, hot), seam); c += uFloorC * .16 * hot * (1. - smoothstep(.0, .35, a2 - a1)); } else c = mix(c, uFloorC, seam * .8); }
          else if (uFloor < 5.5) { vec2 q = vWp.xz / 1.7, k = floor(q); float v = ns(vWp.xz * 1.1 + h21(k) * 30.) + .5 * ns(vWp.xz * 3.1); c *= .96 + .06 * h21(k); c = mix(c, uFloorC, .55 * (1. - smoothstep(.0, .035, abs(v - .78)))); c = mix(c, uFloorC * .8, .7 * max(line(q.x, .011, px / 1.7), line(q.y, .011, px / 1.7))); }
          else if (uFloor < 6.5) { float r = sin(vWp.z * 5. + ns(vWp.xz * .8) * 7.); c *= .95 + .06 * wash; c = mix(c, uFloorC, .3 * smoothstep(.7, .95, r)); c *= .97 + .06 * step(.93, h21(floor(vWp.xz * 14.))); }
          else if (uFloor < 7.5) { float g = ns(vec2(vWp.x * 9., vWp.z * 3.5)); c = mix(uFloorC, c, .35 + .65 * g); c *= .9 + .2 * ns(vWp.xz * .7); }
          else { c *= .93 + .12 * ns(vWp.xz * 26.); vec2 q = vWp.xz * 1.1; float d = abs(fract(q.x + q.y) - .5) + abs(fract(q.x - q.y) - .5); c = mix(c, uFloorC, .4 * (1. - smoothstep(.1, .13 + px, d))); }
          float ao = min(vWp.x + (1. - uWalls.x) * 9., vWp.z + (1. - uWalls.y) * 9.); c *= mix(.72, 1., smoothstep(0., 1.1, ao)); }
        bool wall = t == 4. || t > 8.5;
        if (t == 9.) { float r = floor(vWp.y / .3), u = (n.x > .6 ? vWp.z : vWp.x) / .72 + mod(r, 2.) * .5; c *= .84 + .3 * h21(vec2(floor(u), r)); c = mix(c, c * .5, .85 * max(line(u, .035, px / .72), line(vWp.y / .3, .06, px / .3))); }
        if (t == 10.) { float y = vWp.y / .56, u = n.x > .6 ? vWp.z : vWp.x, r = fract(y); c *= .62 + .5 * sqrt(max(0., sin(r * 3.14159))); c *= .88 + .2 * ns(vec2(u * .7, vWp.y * 11.)); c = mix(c, c * .5, line(y, .05, px / .56)); }
        if (t == 11.) { float u = n.x > .6 ? vWp.z : vWp.x; c *= .9 + .13 * step(.5, fract(u / .9)); }
        if (t == 12.) { float r = floor(vWp.y / .62), u = (n.x > .6 ? vWp.z : vWp.x) / 1.15 + h21(vec2(r, 1.)) * 3.; c *= .84 + .26 * h21(vec2(floor(u), r)) + .1 * (wash - .5); c = mix(c, c * .55, .8 * max(line(u, .02, px / 1.15), line(vWp.y / .62, .03, px / .62))); }
        if (wall) { if (t < 5.) c *= .92 + .12 * wash; c *= mix(.86, 1.02, smoothstep(5.4, 2.2, vWp.y)); float cr = min(vWp.x < .05 ? 9. : vWp.x, vWp.z < .05 ? 9. : vWp.z); c *= mix(.84, 1., smoothstep(0., .9, cr)); }
        if (t == 7.) { float u = n.x > .6 ? vWp.z : vWp.x; c *= .94 + .1 * h21(vec2(floor(u / .46), 3.)); c = mix(c, c * .62, line(u / .46, .03, px / .46)); c = mix(c, c * 1.16, .7 * line(u / .46 - .07, .02, px / .46)); }
        if (t == 8.) { float e = min(min(vFu.x, vFu.z - vFu.x), min(vFu.y, vFu.w - vFu.y)); if (edged && n.y > .6) c = mix(c, vec3(.86, .58, .2), smoothstep(.09, .11, e) - smoothstep(.17, .19, e)); c *= .92 + .14 * ns(g * 22.); }
        if (t == 6.) { float b = smoothstep(.55, .8, sin(vWn.x * 3.1 - vWn.z * 1.6 + vWn.y * 2.4) * .5 + .5); c = mix(c * .8, c * 1.45 + .06, b); }
        if (t != 3. && t != 5. && t != 8.) { c *= .95 + .09 * wash; if (vWp.y > 0.) c *= mix(.76, 1., smoothstep(-.1, 1., vWp.y)); }
        if (edged && !wall && t != 3. && t != 7. && t != 5. && t != 8.) {
          float e = min(min(vFu.x, vFu.z - vFu.x), min(vFu.y, vFu.w - vFu.y)), a = px + .004;
          float small = min(1., min(vFu.z, vFu.w) * 5.);
          c = mix(c, c * 1.2 + .015, small * (smoothstep(.02, .02 + a, e) - smoothstep(.055, .055 + a, e)) * step(vFu.w * .45, vFu.y));
          c = mix(ink, c, mix(1., smoothstep(.018 - a * .5, .018 + a, e), small)); }
        return c; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = paint(diffuseColor.rgb);`)
      .replace('#include <opaque_fragment>', `
      { vec3 L = vec3(0.); for (int i = 0; i < 6; i++) { vec3 d = uLamps[i].xyz - vWp; float k = 1. - clamp(length(d) / uLamps[i].w, 0., 1.); L += uLampC[i] * k * k * (.45 + .55 * max(0., dot(normalize(vWn), normalize(d)))); }
        outgoingLight += diffuseColor.rgb * L; if (abs(vMt - 5.) < .5) outgoingLight = diffuseColor.rgb;
        outgoingLight = mix(outgoingLight, uFog.rgb, uFog.a > 0. ? .92 * (1. - smoothstep(0., uFog.a, vWp.z + max(0., 1.2 - vWp.y) * .5)) : 0.); }
      #include <opaque_fragment>`);
  };
  return m;
}
export function inkMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({ uniforms: { uThick: shared.uThick, uFog: shared.uFog }, side: THREE.BackSide,
    vertexShader: 'attribute vec3 sn; uniform float uThick; varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + sn * uThick * .6, 1.); }',
    fragmentShader: 'varying vec3 vP; uniform vec4 uFog; void main(){ gl_FragColor = vec4(mix(vec3(.185, .125, .105), pow(uFog.rgb, vec3(.4545)), uFog.a > 0. ? .92 * (1. - smoothstep(0., uFog.a, vP.z + max(0., 1.2 - vP.y) * .5)) : 0.), 1.); }' });
}

export function arch(w: number, h: number, d: number, frame: number): THREE.ExtrudeGeometry { // a round-topped doorway: the frame, or the panel that fills it
  const r = w / 2, s = <P extends THREE.Path>(q: number, p: P): P => { p.moveTo(-r - q, 0); p.lineTo(-r - q, h - r); p.absarc(0, h - r, r + q, Math.PI, 0, true); p.lineTo(r + q, 0); p.closePath(); return p; };
  const shape = s(frame, new THREE.Shape()); if (frame) shape.holes.push(s(0, new THREE.Path()));
  return new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 12 });
}


/** A flat picture on a wall. `x` pictures face right (left wall), `z` ones face the viewer. None of them has words on it. */
export type Sign = [cell: string, x: number, y: number, z: number, w: number, h: number, facing: 'x' | 'z'];

export interface Shell {
  wall?: string; wallT?: number; trim: string; trimT?: number; floor: string;
  /** Skirting panels: colour, cap. */
  wains?: [string, string]; wainsH?: number;
  /** A hole in the floor. */
  hole?: Rect;
  /** Stretches of wall left open (a gate, a view), [from, to]. */
  backGap?: [number, number]; leftGap?: [number, number];
  left?: boolean; back?: boolean; h?: number;
}

/** What a recipe builds with: the merged mesh, and the fittings more than one room uses. */
export class Kit {
  readonly b = new Builder();
  /** No outline: floors, walls, rugs, light. */
  readonly bare = new Builder();
  readonly signs: Sign[] = [];
  readonly lamps: V3[] = [];
  constructor(readonly L: OfficeLevel, readonly foot: Record<string, Rect>, readonly D: number, readonly has: (id: string) => boolean) {}
  /** One of three, by office level. */
  by<X>(...v: [X, X, X]): X { return v[this.L - 1]; }

  shell(o: Shell) {
    const { b, bare, D } = this, tt = o.trimT ?? T.wood, h = o.h ?? 5.4, wt = o.wallT ?? T.plaster, q = o.hole;
    for (const r of (q ? [[0, 0, W, q[1]], [0, q[1], q[0], q[3]], [q[2], q[1], W, q[3]], [0, q[3], W, D]] : [[0, 0, W, D]]) as Rect[]) if (r[2] - r[0] > .01) bare.rect(r, -.12, .12, o.floor, T.floor);
    b.box(W / 2 - .1, -2.3, D + .1, W + .6, 2.16, .2, o.trim, tt); b.box(W + .1, -2.3, D / 2, .2, 2.16, D + .4, o.trim, tt);
    b.box(W / 2 - .1, -.16, D + .12, W + .64, .2, .26, o.trim, tt); b.box(W + .12, -.16, D / 2, .26, .2, D + .3, o.trim, tt);
    const run = (from: number, to: number, gap: [number, number] | undefined, f: (a: number, c: number) => void) => { if (!gap) f(from, to); else { if (gap[0] > from) f(from, gap[0]); if (gap[1] < to) f(gap[1], to); } };
    const wall = o.wall ?? '#ffffff', wh = o.wainsH ?? 1.75;
    if (o.back !== false) run(-.35, W + .05, o.backGap, (a, c) => {
      bare.box((a + c) / 2, -.1, -.18, c - a, h + .1, .34, wall, wt); b.box((a + c) / 2, h - .04, -.18, c - a + .1, .18, .5, o.trim, tt);
      const l = Math.max(0, a), r = Math.min(W, c);
      if (o.wains) { bare.box((l + r) / 2, 0, .03, r - l, wh, .07, o.wains[0], T.panel); b.box((l + r) / 2, wh - .03, .07, r - l, .14, .14, o.wains[1], 0); }
      b.box((l + r) / 2, 0, .06, r - l, .2, .12, o.wains?.[1] ?? o.trim, 0);
    });
    if (o.left !== false) run(0, D, o.leftGap, (a, c) => {
      bare.box(-.18, -.1, (a + c) / 2, .34, h + .1, c - a, wall, wt); b.box(-.18, h - .04, (a + c) / 2, .5, .18, c - a + .1, o.trim, tt);
      if (o.wains) { bare.box(.03, 0, (a + c) / 2, .07, wh, c - a, o.wains[0], T.panel); b.box(.07, wh - .03, (a + c) / 2, .14, .14, c - a, o.wains[1], 0); }
      b.box(.06, 0, (a + c) / 2, .12, .2, c - a, o.wains?.[1] ?? o.trim, 0);
    });
    if (o.left !== false) b.box(-.18, -.12, D + .04, .36, h + .12, .1, o.trim, tt);
    if (o.back !== false) b.box(W + .04, -.12, -.18, .1, h + .12, .36, o.trim, tt);
  }
  /** A round-topped doorway on the left wall, lit from beyond. */
  door(z: number, frame: string, ft: number, beyond: string, w = 1.75, h = 3.3) { const m = (x: number) => this.b.mat(x, 0, z, { y: Math.PI / 2 }); this.bare.add(arch(w, h, .04, 0), m(.09), beyond, T.glow); this.b.add(arch(w, h, .2, .2), m(0), frame, ft); }
  /** The same on the back wall, `y` up from the floor. */
  gate(x: number, y: number, frame: string, ft: number, beyond: string, w = 1.6, h = 2.65) { this.bare.add(arch(w, h, .05, 0), this.b.mat(x, y, .06), beyond, T.glow); this.b.add(arch(w, h, .24, .2), this.b.mat(x, y, 0), frame, ft); }
  /** A framed picture on a wall. */
  picture(cell: string, x: number, y: number, z: number, w: number, h: number, facing: 'x' | 'z', frame: string, ft = T.wood) {
    if (facing === 'z') { this.b.box(x, y - h / 2 - .09, z + .06, w + .18, h + .18, .1, frame, ft); this.signs.push([cell, x, y, z + .13, w, h, 'z']); }
    else { this.b.box(x + .06, y - h / 2 - .09, z, .1, h + .18, w + .18, frame, ft); this.signs.push([cell, x + .13, y, z, w, h, 'x']); }
  }
  /** A counter from its floor rectangle: panelled front, slab on top. Returns the height of the top. */
  counter(o: Rect, c: { body: string; bt?: number; top: string; tt?: number; panel?: string; trim?: string; n?: number }, h = 1.1) {
    const { b } = this, x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2, w = o[2] - o[0], d = o[3] - o[1], bt = c.bt ?? T.wood;
    if (this.L === 1) { // trestles and a board
      for (const u of [o[0] + .16, o[2] - .16]) for (const v of [o[1] + .14, o[3] - .14]) b.box(u, 0, v, .18, h, .18, c.body, bt);
      b.box(x, h * .5, o[3] - .1, w - .1, h * .42, .08, c.body, bt);
    } else {
      b.box(x, 0, z, w - .16, h, d - .16, c.body, bt); b.box(x, 0, z, w, .16, d, c.trim ?? c.body, c.trim ? T.metal : bt);
      const n = c.n ?? Math.max(1, Math.round(w / 1.2)), p = (w - .4) / n;
      for (let i = 0; i < n; i++) { b.box(o[0] + .2 + p * (i + .5), .28, o[3] - .07, p - .2, h * .6, .06, c.panel ?? c.top, 0); if (this.L === 3 && c.trim) b.box(o[0] + .2 + p * (i + .5), .28 + h * .3 - .03, o[3] - .03, p - .36, .06, .04, c.trim, T.metal); }
      if (d > 1.6) b.box(o[2] - .07, .28, z, .06, h * .6, d - .5, c.panel ?? c.top, 0);
    }
    b.box(x, h, z, w + .14, .14, d + .14, c.top, c.tt ?? 0);
    if (this.L === 3 && c.trim) b.box(x, h - .05, z, w + .08, .06, d + .08, c.trim, T.metal);
    return h + .14;
  }
  table(o: Rect, h: number, top: string, leg: string, t = T.wood) { const { b } = this, x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2; b.box(x, h - .1, z, o[2] - o[0], .12, o[3] - o[1], top, t); for (const u of [o[0] + .13, o[2] - .13]) for (const v of [o[1] + .12, o[3] - .12]) b.box(u, 0, v, .14, h - .1, .14, leg, t); return h + .02; }
  /** Posts and rope along every footprint whose name starts with `rope`. */
  ropes(post: (x: number, z: number) => void, rope: string, r = .06, top = 1.0, gap = 1.7) {
    const done = new Set<string>();
    for (const [n, o] of Object.entries(this.foot)) { if (!n.startsWith('rope')) continue;
      const hz = o[2] - o[0] > o[3] - o[1], a = hz ? [o[0], (o[1] + o[3]) / 2] : [(o[0] + o[2]) / 2, o[1]], e = hz ? [o[2], a[1]] : [a[0], o[3]], len = Math.hypot(e[0] - a[0], e[1] - a[1]), c = Math.max(1, Math.round(len / gap));
      for (let i = 0; i <= c; i++) { const x = a[0] + (e[0] - a[0]) * i / c, z = a[1] + (e[1] - a[1]) * i / c, id = Math.round(x * 2.5) + '_' + Math.round(z * 2.5); if (!done.has(id)) { done.add(id); post(x, z); }
        if (i < c) { const dx = (e[0] - a[0]) / c, dz = (e[1] - a[1]) / c, p = (t: number): V3 => [x + dx * t, top - Math.sin(Math.PI * t) * .3, z + dz * t]; this.b.tube([p(0), p(.25), p(.5), p(.75), p(1)], r, rope, T.cloth, 8); } } }
  }
  /** A turned metal post with a ball on it. */
  post(x: number, z: number, c: string, t = T.metal) { this.b.lathe(x, 0, z, [[0, 0], [.27, 0], [.27, .06], [.1, .13], [.055, .2], [.055, 1.0], [.1, 1.03], [.1, 1.09], [0, 1.09]], c, t, 12); this.b.ball(x, 1.17, z, .12, c, t); }
  /** The plain level-1 kind. */
  stake(x: number, z: number, c: string) { this.b.cyl(x, 0, z, .22, .18, .1, c, T.wood, 10); this.b.cyl(x, .1, z, .06, .06, 1.0, c, T.wood, 8); this.b.ball(x, 1.14, z, .1, c, T.wood); }
  rug(x: number, z: number, w: number, d: number, c: string, y = .005) { this.bare.box(x, y, z, w, .02, d, c, T.cloth); }
  plant(x: number, z: number, s = 1, pot = '#b8694a', pt = 0, leaf: [string, string] = ['#5f9a63', '#4c8257'], y = 0) {
    const { b } = this, q = .6 + s * .4;
    b.lathe(x, y, z, [[0, 0], [.2 * q, 0], [.3 * q, .5 * q], [.34 * q, .5 * q], [.34 * q, .6 * q], [0, .6 * q]], pot, pt, 12);
    for (let i = 0; i < 9; i++) { const a = i * 2.4, l = (.8 + (i % 3) * .28) * s; b.add(new THREE.SphereGeometry(.5, 7, 5), b.mat(x + Math.cos(a) * .24 * s, y + .62 * q + l * .6, z + Math.sin(a) * .24 * s, { z: -Math.cos(a) * .5, x: Math.sin(a) * .5, sx: .26 * s, sy: l * 1.25, sz: .16 * s }), leaf[i % 2], 0); }
  }
  /** A hanging lamp: `shade` at levels 2 and 3, a bare bulb at 1. */
  lamp(x: number, y: number, z: number, c = C.brass, bulb = '#ffe9a8', shade: 'cone' | 'ring' | 'lantern' = 'cone') {
    const { b, bare } = this; b.cyl(x, y + .55, z, .025, .025, 2.6, '#4b3426', 0, 6);
    if (this.L === 1) b.cyl(x, y + .28, z, .08, .06, .24, '#4b3426', 0, 8);
    else if (shade === 'cone') b.lathe(x, y, z, [[.52, .1], [.5, .16], [.3, .34], [.12, .44], [.1, .58], [0, .6]], c, T.metal, 18);
    else if (shade === 'ring') { b.add(new THREE.TorusGeometry(.42, .05, 6, 20), b.mat(x, y + .2, z, { x: Math.PI / 2 }), c, T.metal); for (const a of [0, 2.1, 4.2]) b.tube([[x + Math.cos(a) * .42, y + .2, z + Math.sin(a) * .42], [x, y + .62, z]], .018, c, T.metal, 1, 4); }
    else { b.box(x, y - .3, z, .46, .07, .46, c, T.metal); b.box(x, y + .32, z, .46, .07, .46, c, T.metal); for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.box(x + u * .2, y - .3, z + v * .2, .05, .66, .05, c, T.metal); b.add(new THREE.ConeGeometry(.3, .2, 4), b.mat(x, y + .48, z, { y: Math.PI / 4 }), c, T.metal); }
    bare.ball(x, y + .06, z, .19, bulb, T.glow); this.lamps.push([x, y, z]);
  }
  /** A tall open unit from its floor rectangle; `fill` stocks each shelf (x0, y, z, width, n). */
  shelves(o: Rect, h: number, n: number, c: string, back: string, fill: (x: number, y: number, z: number, w: number, i: number) => void, t = T.wood) {
    const { b } = this, x = (o[0] + o[2]) / 2, z = (o[1] + o[3]) / 2, w = o[2] - o[0], d = o[3] - o[1];
    b.box(x, 0, o[1] + .05, w, h, .08, back, t); for (const u of [o[0] + .06, o[2] - .06]) b.box(u, 0, z, .12, h, d, c, t);
    for (let i = 0; i <= n; i++) { const y = i * (h - .1) / n; b.box(x, y, z, w, .1, d, c, t); if (i < n) fill(o[0] + .14, y + .1, z + .04, w - .28, i); }
  }
  /** A row of standing books or binders; colours repeat. */
  books(x: number, y: number, z: number, w: number, cols: string[], h = .55, d = .38, s = 0) { let u = 0, i = s; while (u < w - .1) { const bw = .1 + ((i * 7) % 4) * .025, bh = h * (.78 + ((i * 5) % 4) * .075); if ((i * 11) % 13 !== 5) this.b.box(x + u + bw / 2, y, z, bw, bh, d, cols[i % cols.length], 0, (i * 3) % 11 === 4 ? { z: -.14 } : undefined); u += bw + .015; i++; } }
  /** Archive boxes. */
  boxes(x: number, y: number, z: number, w: number, c: string, h = .5, d = .5) { const n = Math.max(1, Math.round(w / .62)), q = w / n; for (let i = 0; i < n; i++) { const bh = h * (i % 3 === 1 ? .8 : 1); this.b.box(x + q * (i + .5), y, z, q - .06, bh, d, c, 0); this.b.box(x + q * (i + .5), y + bh * .8, z + .01, q - .02, .09, d + .04, c, 0); this.b.box(x + q * (i + .5), y + bh * .28, z + d / 2 + .01, .22, .14, .03, C.paper, 0); } }
  crate(x: number, y: number, z: number, s: number, c = '#b98a56', ry = 0) { const { b } = this; b.box(x, y, z, s, s * .8, s, c, T.wood, { y: ry }); for (const v of [.04, .58]) b.box(x, y + s * v, z, s + .06, s * .16, s + .06, c, T.wood, { y: ry }); }
  barrel(x: number, y: number, z: number, r: number, h: number, c = '#96653c', hoop = '#6d6a66', lie = false) { const { b } = this, pts: [number, number][] = [[0, 0], [r * .82, 0], [r, h * .3], [r, h * .7], [r * .82, h], [0, h]]; if (!lie) { b.lathe(x, y, z, pts, c, T.wood, 14); for (const v of [.18, .74]) b.cyl(x, y + h * v, z, r * 1.0, r * 1.0, .09, hoop, T.metal, 14); } else { const m = b.mat(x, y + r, z - h / 2, { x: Math.PI / 2 }); b.add(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 14), m, c, T.wood); for (const v of [.2, .8]) b.cyl(x, y + r - .045, z - h / 2 + h * v, r * 1.0, r * 1.0, .09, hoop, T.metal, 14, { x: Math.PI / 2 }); } }
  sack(x: number, z: number, s = 1, c = '#c9a878', tie = '#a5493a') { const { b } = this; b.lathe(x, 0, z, [[0, 0], [.4 * s, .02], [.52 * s, .3 * s], [.42 * s, .72 * s], [.14 * s, .92 * s], [.26 * s, 1.1 * s], [0, 1.04 * s]], c, 0, 12); b.cyl(x, .86 * s, z, .17 * s, .17 * s, .09 * s, tie, 0, 10); }
  gift(x: number, y: number, z: number, s: number, c: string, r: string, ry = 0, h = .8) { const { b } = this; b.box(x, y, z, s, s * h, s, c, 0, { y: ry }); b.box(x, y, z, s * 1.03, s * h * 1.01, s * .2, r, 0, { y: ry }); b.box(x, y, z, s * .2, s * h * 1.01, s * 1.03, r, 0, { y: ry }); for (const q of [-1, 1]) b.ball(x + q * s * .14, y + s * (h + .1), z, s * .15, r, 0, { sz: .5, z: q * .6 }); }
  candle(x: number, y: number, z: number, h = .4, c = '#f3e6c4') { this.b.cyl(x, y, z, .07, .06, h, c, 0, 8); this.bare.ball(x, y + h + .1, z, .07, '#ffc24a', T.glow, { sy: 1.9 }); this.bare.ball(x, y + h + .07, z, .04, '#fff3c0', T.glow, { sy: 1.6 }); }
  /** A run of little lights that sags between its ends. */
  bulbs(a: V3, e: V3, n: number, cols: string[], sag = .4, r = .075, wire = '#4b3426') { const p = (t: number): V3 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (e[2] - a[2]) * t]; this.b.tube([0, .2, .4, .6, .8, 1].map(p), .018, wire, 0, 10, 4); for (let i = 0; i < n; i++) { const q = p((i + .5) / n); this.bare.ball(q[0], q[1] - .08, q[2], r, cols[i % cols.length], T.glow, {}, 6); } }
  /** A swag of greenery with berries. */
  garland(a: V3, e: V3, sag = .45, c = '#3f7a48', berry = ['#d8483a', '#f0c25e'], r = .13) { const p = (t: number): V3 => [a[0] + (e[0] - a[0]) * t, a[1] + (e[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (e[2] - a[2]) * t], n = Math.max(6, Math.round(Math.hypot(e[0] - a[0], e[2] - a[2]) / .2)); for (let i = 0; i <= n; i++) { const q = p(i / n); this.b.ball(q[0], q[1], q[2], r * (.9 + (i % 3) * .14), i % 2 ? c : '#4f9158', 0, { z: i }, 6); if (berry.length && i % 3 === 1) this.bare.ball(q[0], q[1] - .04, q[2] + r * .9, .06, berry[(i / 3 | 0) % berry.length], T.glow, {}, 6); } }
  column(x: number, z: number, h: number, r: number, c: string, cap: string, t = 0, ct = T.metal) { const { b } = this; b.box(x, 0, z, r * 3, .2, r * 3, cap, ct); b.cyl(x, .2, z, r * 1.1, r * .92, h - .45, c, t, 14); b.box(x, h - .25, z, r * 3, .25, r * 3, cap, ct); }
  /** The frame the big stamp hangs from: a post behind the judging spot and an arm over it. */
  gantry(j: [number, number], z: number, y: number, c: string, t = T.metal, h = 4.45) { const { b } = this; b.box(j[0], y, z, .8, .16, .6, c, t); b.cyl(j[0], y + .16, z, .13, .11, h - y - .1, c, t, 12); b.ball(j[0], h + .03, z, .2, c, t); b.box(j[0], h - .13, (z + j[1]) / 2 + .15, .2, .2, j[1] - z + .3, c, t); b.cyl(j[0], h - .25, j[1], .2, .2, .44, c, t, 12); }
  fir(x: number, y: number, z: number, h: number, r: number, n = 5, c: [string, string] = ['#3f7d4c', '#356b41']) { const { b } = this; b.cyl(x, y, z, .16, .13, h * .2, '#7a5030', T.wood, 8); for (let i = 0; i < n; i++) { const q = 1 - i / n; b.add(new THREE.ConeGeometry(r * (.25 + q * .75), h * .36, 14), b.mat(x, y + h * .16 + (i + .8) * h * .84 / n * .92, z), c[i % 2], 0); } }
  palm(x: number, z: number, h = 3.4, y = 0) { const { b } = this; b.tube([[x, y, z], [x + .12, y + h * .4, z], [x + .02, y + h * .75, z + .05], [x + .2, y + h, z + .1]], .14, '#a87b4c', T.wood, 8, 8); for (let i = 0; i < 8; i++) { const a = i * .785, l = 1.1 + (i % 2) * .25; b.add(new THREE.SphereGeometry(.5, 8, 5), b.mat(x + .2 + Math.cos(a) * l * .5, y + h + .05 - (i % 2) * .12, z + .1 + Math.sin(a) * l * .5, { y: -a, z: -.42, sx: l * 1.25, sy: .1, sz: .34 }), i % 2 ? '#5fae62' : '#4a9355', 0); } }
}

const TAU = Math.PI * 2, INK = C.ink;
/** Paints a room's pictures into one 1024 canvas: name -> [x, y, w, h]. */
export class Painter {
  readonly canvas = document.createElement('canvas');
  readonly cells: Record<string, [number, number, number, number]> = {};
  readonly x: CanvasRenderingContext2D;
  constructor(readonly images: (HTMLImageElement | null)[]) { this.canvas.width = this.canvas.height = 1024; this.x = this.canvas.getContext('2d')!; }
  cell(n: string, X: number, Y: number, w: number, h: number, fn: (w: number, h: number) => void) {
    const { x } = this; this.cells[n] = [X, Y, w, h];
    x.save(); x.translate(X, Y); x.beginPath(); x.rect(0, 0, w, h); x.clip(); x.lineJoin = x.lineCap = 'round'; fn(w, h); x.restore();
  }
  shape(fill: string | CanvasGradient, line: number, path: () => void) { const { x } = this; x.beginPath(); path(); x.fillStyle = fill; x.fill(); if (line) { x.lineWidth = line; x.strokeStyle = INK; x.stroke(); } }
  plate(w: number, h: number, bg: string, rim: string) { const { x } = this; this.shape(INK, 0, () => x.roundRect(0, 0, w, h, 26)); this.shape(rim, 0, () => x.roundRect(8, 8, w - 16, h - 16, 20)); this.shape(bg, 0, () => x.roundRect(22, 22, w - 44, h - 44, 12)); }
  arrow(cx: number, cy: number, s: number, turn: number, col: string) { const { x } = this; x.save(); x.translate(cx, cy); x.rotate(turn); this.shape(col, 7, () => { x.moveTo(0, -s); x.lineTo(s * .85, 0); x.lineTo(s * .35, 0); x.lineTo(s * .35, s); x.lineTo(-s * .35, s); x.lineTo(-s * .35, 0); x.lineTo(-s * .85, 0); x.closePath(); }); x.restore(); }
  fade(w: number, h: number, ...stops: string[]) { const g = this.x.createLinearGradient(0, 0, 0, h); stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c)); this.x.fillStyle = g; this.x.fillRect(0, 0, w, h); }
  dot(cx: number, cy: number, r: number, c: string, line = 0) { this.shape(c, line, () => this.x.arc(cx, cy, r, 0, TAU)); }
  heart(cx: number, cy: number, s: number, c: string, line = 6) { const { x } = this; this.shape(c, line, () => { x.moveTo(cx, cy + s * .9); x.bezierCurveTo(cx - s * 1.5, cy - s * .1, cx - s * .8, cy - s * 1.1, cx, cy - s * .35); x.bezierCurveTo(cx + s * .8, cy - s * 1.1, cx + s * 1.5, cy - s * .1, cx, cy + s * .9); }); }
  star(cx: number, cy: number, r: number, c: string, n = 5, line = 0) { const { x } = this; this.shape(c, line, () => { for (let k = 0; k < n * 2; k++) { const a = k * Math.PI / n - Math.PI / 2, q = k % 2 ? r * .45 : r; x.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } x.closePath(); }); }
  clouds(w: number, y: number, c: string, s = 1) { for (let i = 0; i < 9; i++) this.dot(w * i / 8, y + ((i * 37) % 17) * s, (26 + (i * 23) % 22) * s, c); this.x.fillStyle = c; this.x.fillRect(0, y + 6, w, 400); }
  /** Window bars over whatever is painted already. */
  bars(w: number, h: number, nx: number, ny: number, c: string, t = 12) { const { x } = this; x.fillStyle = c; for (let i = 0; i <= nx; i++) x.fillRect(w * i / nx - t / 2, 0, t, h); for (let i = 0; i <= ny; i++) x.fillRect(0, h * i / ny - t / 2, w, t); }
  photo(i: number, x: number, y: number, w: number, h: number) { const im = this.images[i]; if (im) this.x.drawImage(im, x, y, w, h); }
}
