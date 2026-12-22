import * as THREE from 'three';
import { STEP, Sim, W, type Soul, type Walker } from './sim';
import { Builder, C, inkMaterial, Kit, Painter, roomMaterial, shared } from './kit';
import type { Glow, Part, Pt, Puff, Put, Recipe, RGB } from './recipe';
import { buildAtlas, FACE_IDS, loadImage, type Atlas } from './atlas';
import { FpsGuard, QUALITY } from './quality';
import type { OfficeState } from './office';

const YAW = 0.27, PITCH = 0.7, cosP = Math.cos(PITCH);
const RIGHT = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW)), FWD = new THREE.Vector3(Math.sin(YAW), 0, Math.cos(YAW)); // FWD points to the viewer
const DIR = new THREE.Vector3(FWD.x * cosP, Math.sin(PITCH), FWD.z * cosP), UP = new THREE.Vector3().crossVectors(DIR, RIGHT);
/** World height per art pixel. */
const STAFF_K = 3.4 / 128, SOUL_K = 2.15 / 163, DOG_K = STAFF_K * 0.78;
const MAX = 420, GMAX = 96, MAX_FX = 150;
/** Floor covered by one loop of a drawn walk (two steps), measured from the art, so planted feet stay put. */
const STRIDE: Record<string, number> = { dave: 1.35, gary: 1.6, auditor: 1.65 };
const RARITY: Record<string, [number, number, number]> = { fulltime: [0.35, 0.6, 1], senior: [0.62, 0.38, 1], executive: [1, 0.72, 0.2] };
/** A second and a half after the last tap the picture drops to 30 frames a second. */
const BUSY_MS = 1500;

interface PutOpts { flip?: boolean; sx?: number; sy?: number; rot?: number; tint?: RGB; a?: number; flat?: boolean; bias?: number; dy?: number }
interface Item { d: number; p: number[]; uv: number[]; r: number[]; t: number[]; m: number[] }
interface Fx { f: string; x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; life: number; t: number; s: number; grow: number; rot: number; vr: number; drag: number; from?: { x: number; z: number }; to?: Walker }

export interface ViewOpts {
  recipe: Recipe;
  state: OfficeState;
  front: string | null;
  reduced: boolean;
  /** The crew judged a soul by themselves: nothing is paid, the next soul steps up. */
  onIdleStamp: () => void;
  /** The WebGL context is gone, or the phone cannot keep up: put the flat office back. */
  onLost: (why: 'context' | 'slow') => void;
}

const artsOf = (s: OfficeState) => [...s.crew.map((c) => c.art), ...s.cards.map((c) => c.art), ...(s.premium ? [s.premium] : []), ...(s.pet ? [s.pet] : [])];

const babiesOf = (p: Recipe['plan']) => p.exits.flatMap((e) => e.baby?.from ?? []);

export class OfficeView {
  /** Loads the art and draws the first frame; rejects if anything the scene needs is missing. */
  static async create(canvas: HTMLCanvasElement, opts: ViewOpts): Promise<OfficeView> {
    const { plan, look } = opts.recipe;
    const [atlas, ...images] = await Promise.all([buildAtlas(artsOf(opts.state), babiesOf(plan)), ...(look.images ?? []).map((u) => loadImage(import.meta.env.BASE_URL + u))]);
    return new OfficeView(canvas, opts, atlas, images);
  }

  readonly sim: Sim;
  readonly guard = new FpsGuard();
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(17, 1, 10, 120);
  private sun = new THREE.DirectionalLight('#ffe2b0', 1.75);
  private mat = roomMaterial(); private ink = inkMaterial();
  private room: THREE.Group | null = null;
  private ram!: THREE.Mesh; private parts: [Part, THREE.Mesh][] = [];
  /** The judging spot, under the big stamp. */
  private j: Pt;
  private signs: Painter; private signTex: THREE.CanvasTexture; private signMat: THREE.MeshLambertMaterial;
  private sprites!: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private glow!: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private map: THREE.IUniform<THREE.Texture>;
  private list: Item[] = []; private n = 0; private gn = 0;
  private fx: Fx[] = []; private time = 0; private acc = 0; private shake = 0;
  private lamps: [number, number, number][] = [];
  private base = new THREE.Vector3(); private px = 1;
  private raf = 0; private last = 0; private busyUntil = 0; private dead = false;
  private stops = new Set<string>();
  private wanted: OfficeState;
  private seen: ResizeObserver;
  private motes = Array.from({ length: 22 }, (_, i) => [((i * 7.3) % 11) + 0.5, ((i * 1.7) % 4) + 0.4, ((i * 3.9) % 9) + 0.5, i * 1.31]);

  private constructor(private canvas: HTMLCanvasElement, private opts: ViewOpts, private atlas: Atlas, images: (HTMLImageElement | null)[]) {
    const { plan, look } = opts.recipe;
    this.wanted = opts.state;
    this.j = plan.queue.at(plan.queue.len).slice(0, 2) as Pt;
    this.sim = new Sim(plan, opts.state, { seed: Math.floor(Math.random() * 1e6), still: opts.reduced, faces: FACE_IDS });
    this.sim.setFront(opts.front);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(look.back ?? 0, look.back ? 1 : 0);
    canvas.addEventListener('webglcontextlost', this.lost);
    const sun = this.sun;
    sun.position.set(3.2, 13, 13.5); sun.target.position.set(6, 0, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 });
    sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    if (look.sun) { sun.color.set(look.sun[0]); sun.intensity = look.sun[1]; }
    this.scene.add(new THREE.HemisphereLight(...(look.hemi ?? ['#fff3dc', '#b99a86', 2.15])), sun, sun.target);
    this.signs = new Painter(images); look.signs?.(this.signs);
    this.signTex = new THREE.CanvasTexture(this.signs.canvas);
    this.signTex.colorSpace = THREE.SRGBColorSpace; this.signTex.anisotropy = 4;
    this.signMat = new THREE.MeshLambertMaterial({ map: this.signTex, transparent: true, alphaTest: 0.3 });
    this.map = { value: atlas.tex };
    this.makeSprites(); this.makeGlow(); this.rebuild();
    this.seen = new ResizeObserver(() => { this.resize(); this.render(); });
    this.seen.observe(canvas);
    this.resize(); this.render();
    this.raf = requestAnimationFrame(this.loop);
  }

  // ---------- what the game tells the scene ----------
  /** The save changed: a hire, a card, a pet, a level. New faces load first, then everyone moves at once. */
  async setState(s: OfficeState): Promise<void> {
    this.wanted = s;
    if (artsOf(s).some((a) => !this.atlas.clips.has(`${a}_work`) && !this.atlas.clips.has(`${a}_walk`) && !this.atlas.f.has(`${a}_still`))) {
      const next = await buildAtlas(artsOf(s), babiesOf(this.opts.recipe.plan)).catch(() => null); // without the art the newcomer is simply not drawn
      if (this.dead || this.wanted !== s) { next?.tex.dispose(); return; }
      if (next) { this.atlas.tex.dispose(); this.atlas = next; this.map.value = next.tex; }
    }
    this.sim.set(s);
    this.events();
  }
  setFront(face: string | null) { this.sim.setFront(face); }
  stamp(golden: boolean) { this.sim.tap(golden); this.busyUntil = performance.now() + BUSY_MS; }
  /** Holds the picture (no frames, no battery) while any reason stands. */
  hold(why: string, on: boolean) {
    if (on) this.stops.add(why); else this.stops.delete(why);
    if (this.dead) return;
    if (this.stops.size) { cancelAnimationFrame(this.raf); this.raf = 0; } else if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.loop); }
  }
  get running() { return this.raf !== 0; }

  dispose() {
    if (this.dead) return;
    this.dead = true;
    cancelAnimationFrame(this.raf); this.raf = 0;
    this.seen.disconnect();
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    this.scene.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    for (const x of [this.mat, this.ink, this.signMat, this.signTex, this.atlas.tex, this.sprites.material, this.sprites.customDepthMaterial, this.glow.material]) x?.dispose();
    this.sun.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss(); // hand the context back now, not whenever the canvas is collected
  }

  private lost = (e: Event) => { e.preventDefault(); this.hold('lost', true); this.opts.onLost('context'); };

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const gap = this.last ? now - this.last : 34;
    if (now > this.busyUntil && gap < 30) return; // 30 fps while nobody is tapping
    this.last = now;
    const verdict = this.guard.frame(gap / 1000);
    if (verdict === 'off') { this.hold('slow', true); this.opts.onLost('slow'); return; }
    if (verdict === 'down') { this.sun.castShadow = QUALITY[this.guard.step].shadows; this.resize(); }
    this.advance(Math.min(0.1, gap / 1000));
    this.render();
  };
  /** Moves the scene on by `dt` seconds. */
  advance(dt: number) {
    this.acc += dt;
    while (this.acc >= STEP) { this.acc -= STEP; this.time += STEP; this.sim.update(STEP); this.events(); this.updateFx(STEP); }
  }

  // ---------- one draw for every character, soul, prop and puff ----------
  private quads(attrs: [string, number][], count: number) {
    const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1);
    g.index = q.index; g.setAttribute('position', q.attributes.position);
    for (const [n, s] of attrs) { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); }
    return g;
  }
  private makeSprites() {
    const g = this.quads([['iP', 3], ['iUV', 4], ['iR', 4], ['iT', 4], ['iM', 3]], MAX);
    const vs = `attribute vec3 iP; attribute vec4 iUV, iR, iT; attribute vec3 iM; varying vec2 vU; varying vec4 vT; uniform vec3 uR; uniform float uC;
      vec3 place(){ vec2 l = iR.xy + (position.xy + .5) * iR.zw; float c = cos(iM.x), s = sin(iM.x); l = vec2(l.x*c - l.y*s, l.x*s + l.y*c);
        return iM.y > .5 ? iP + vec3(l.x, 0., -l.y) : iP + uR * l.x + vec3(0., l.y / uC, 0.); }
      void main(){ vU = mix(iUV.xy, iUV.zw, position.xy + .5); vT = iT;`;
    const uniforms = { map: this.map, uR: { value: RIGHT }, uC: { value: cosP } };
    const m = new THREE.ShaderMaterial({
      uniforms, transparent: true, depthWrite: true, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: vs + 'gl_Position = projectionMatrix * viewMatrix * vec4(place(), 1.); gl_Position.z -= iM.z * .004 * gl_Position.w; }',
      fragmentShader: 'uniform sampler2D map; varying vec2 vU; varying vec4 vT; void main(){ vec4 c = texture2D(map, vU, -.6); c.a *= vT.a; if (c.a < .06) discard; gl_FragColor = vec4(c.rgb * vT.rgb, c.a); }',
    });
    const mesh = this.sprites = new THREE.Mesh(g, m);
    mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.castShadow = true;
    // the same cut-outs, seen by the lamp: this is what makes them stand in the room
    mesh.customDepthMaterial = new THREE.ShaderMaterial({
      uniforms, side: THREE.DoubleSide,
      vertexShader: vs + 'vec3 w = place(); if (iM.y > .5 || iT.a < .95) w.y = -50.; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: '#include <packing>\nuniform sampler2D map; varying vec2 vU; void main(){ if (texture2D(map, vU).a < .5) discard; gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }',
    });
    this.scene.add(mesh);
  }
  private makeGlow() {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      uniforms: { uR: { value: RIGHT }, uC: { value: cosP } },
      vertexShader: 'attribute vec3 iP; attribute vec4 iR, iT; varying vec2 u; varying vec4 t; varying float k; uniform vec3 uR; uniform float uC; void main(){ u = position.xy * 2.; t = iT; k = iR.z; vec2 l = position.xy * iR.xy; if (k > .5) l.y += iR.y * .5; vec3 w = iR.w > .5 ? iP + vec3(l.x, 0., -l.y) : iP + uR * l.x + vec3(0., l.y / uC, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
      fragmentShader: 'varying vec2 u; varying vec4 t; varying float k; void main(){ float a = k > .5 ? smoothstep(1., 0., abs(u.x) / (.55 + .45 * (u.y * .5 + .5))) * smoothstep(1., -1., u.y) : pow(max(0., 1. - length(u)), 2.); gl_FragColor = vec4(t.rgb * a * t.a, 1.); }',
    });
    const mesh = this.glow = new THREE.Mesh(this.quads([['iP', 3], ['iR', 4], ['iT', 4]], GMAX), m);
    mesh.frustumCulled = false; mesh.renderOrder = 6;
    this.scene.add(mesh);
  }

  // ---------- room ----------
  private mesh(b: Builder, outline = true) {
    const g = b.geometry(), m = new THREE.Mesh(g, this.mat);
    m.castShadow = m.receiveShadow = true;
    if (outline) { const o = new THREE.Mesh(g, this.ink); o.frustumCulled = false; m.add(o); }
    return m;
  }
  private rebuild() {
    const { level, foot, depth } = this.sim, { look } = this.opts.recipe;
    if (this.room) { this.scene.remove(this.room); this.room.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
    const g = this.room = new THREE.Group(), k = new Kit(level, foot, depth, (id) => this.sim.crewIds.includes(id));
    look.build(k);
    if (this.wanted.season === 'christmas') festive(k);
    shared.uFloor.value = look.floor[level]; shared.uFloorC.value.set(look.floor2 ?? '#a2b8a8');
    const f = look.fog, fc = new THREE.Color(f?.[0] ?? 0); shared.uFog.value.set(fc.r, fc.g, fc.b, f?.[1] ?? 0);
    shared.uWalls.value.set(...(look.walls ?? [1, 1]));
    g.add(this.mesh(k.b), this.mesh(k.bare, false));
    // pictures: one mesh, one texture
    const P: number[] = [], U: number[] = [], N: number[] = [], I: number[] = [];
    k.signs.forEach(([n, x, y, z, w, h, f], i) => {
      const [a, b, c, d] = this.signs.cells[n], X = f === 'x';
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(X ? x : x + s * w / 2, y + t * h / 2, X ? z - s * w / 2 : z); U.push((a + (s + 1) / 2 * c) / 1024, 1 - (b + (1 - t) / 2 * d) / 1024); N.push(X ? 1 : 0, 0, X ? 0 : 1); }
      I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    if (I.length) {
      const sg = new THREE.BufferGeometry();
      sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); sg.setIndex(I);
      g.add(new THREE.Mesh(sg, this.signMat));
    }
    const head = new Builder(); look.ram(head, level);
    this.ram = this.mesh(head); g.add(this.ram);
    this.parts = (look.parts?.(level, this.sim) ?? []).map((part) => {
      const b = new Builder(); part.build(b);
      const m = this.mesh(b, part.ink !== false); m.position.set(...part.at); if (part.ink === false) m.castShadow = false;
      g.add(m);
      return [part, m];
    });
    this.lamps = k.lamps;
    this.scene.add(g);
    const put = (i: number, x: number, y: number, z: number, r: number, c: string, q: number) => { shared.uLamps.value[i].set(x, y, z, r); shared.uLampC.value[i].set(c).multiplyScalar(q); };
    for (let i = 0; i < 3; i++) { const l = k.lamps[i], o = look.lamp; if (l && o) put(i, l[0], l[1] - 0.3, l[2] + 0.3, o.r ?? 6, o.color, o.k); else put(i, 0, -99, 0, 1, '#000', 0); }
    for (let i = 0; i < 3; i++) { const o = look.pools?.[i]; if (o) put(i + 3, ...o); else put(i + 3, 0, -99, 0, 1, '#000', 0); }
  }

  // ---------- framing ----------
  /** The room fills the width; what is left of the height goes under it, where the seal sits. */
  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, QUALITY[this.guard.step].pixelRatio));
    this.renderer.setSize(w, h, false);
    const cam = this.cam, D = this.sim.depth, v = new THREE.Vector3(), tgt = new THREE.Vector3(6, 1.2, 5);
    cam.aspect = w / h; cam.updateProjectionMatrix();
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
    this.base.copy(tgt).addScaledVector(DIR, dist); cam.position.copy(this.base);
    this.px = h / (2 * Math.tan(cam.fov * Math.PI / 360) * dist);
    shared.uThick.value = Math.max(0.03, 1.15 / this.px);
  }
  /** Where a point of the room is on the canvas, in CSS pixels. */
  screen(x: number, y: number, z: number): [number, number] {
    const v = new THREE.Vector3(x, y, z).project(this.cam);
    return [(v.x + 1) / 2 * this.canvas.clientWidth, (1 - v.y) / 2 * this.canvas.clientHeight];
  }
  /** What did the player tap? `stamp` for the soul being judged, an id for somebody, null for the room. */
  pick(px: number, py: number): string | null {
    const near = (x: number, y: number, z: number, r: number) => { const [a, b] = this.screen(x, y, z); return Math.hypot(a - px, b - py) < r * this.px; };
    if (near(this.j[0], 1.4, this.j[1], 1.3)) return 'stamp';
    const hit = this.sim.walkers().filter((w) => near(w.x, w.y + (w.kind === 'pet' ? 0.7 : 1.5), w.z, w.kind === 'pet' ? 0.8 : 1)).sort((a, b) => b.z - a.z)[0];
    return hit?.id ?? null;
  }
  /** Where the i-th incident goes, in percent of the canvas: a place of the room's own that hides nobody. */
  spot(i: number): [number, number] | null {
    const p = this.opts.recipe.plan.spots?.[i];
    if (!p) return null;
    const [x, y] = this.screen(...p);
    return [x / this.canvas.clientWidth * 100, y / this.canvas.clientHeight * 100];
  }
  poke(id: string) { this.sim.poke(id); }

  // ---------- effects ----------
  private puff: Puff = (f, x, y, z, n, o = {}) => {
    if (this.opts.reduced && f !== 'puff') return;
    for (let i = 0; i < n && this.fx.length < MAX_FX; i++) {
      const a = Math.random() * 6.28, s = (o.v ?? 2) * (0.5 + Math.random() * 0.7);
      this.fx.push({ f, x: x + Math.cos(a) * (o.r ?? 0.2), y, z: z + Math.sin(a) * (o.r ?? 0.2), vx: Math.cos(a) * s, vy: (o.vy ?? 2) * (0.6 + Math.random() * 0.6), vz: Math.sin(a) * s * 0.6, g: o.g ?? 0, life: (o.life ?? 0.6) * (0.8 + Math.random() * 0.4), t: 0, s: (o.s ?? 0.012) * (0.75 + Math.random() * 0.5), grow: o.grow ?? 0, rot: Math.random() * 6, vr: (Math.random() - 0.5) * (o.vr ?? 2), drag: o.drag ?? 2 });
    }
  };
  private updateFx(dt: number) {
    for (const p of this.fx) {
      p.t += dt;
      if (p.to && p.from) { const k = Math.min(1, p.t / p.life); p.x = p.from.x + (p.to.x - p.from.x) * k; p.z = p.from.z + (p.to.z - p.from.z) * k; p.y = 1.6 + Math.sin(k * Math.PI) * 1.8; p.rot += dt * 5; continue; }
      const q = Math.max(0, 1 - p.drag * dt);
      p.vx *= q; p.vz *= q; p.vy -= p.g * dt; if (!p.g) p.vy *= Math.max(0, 1 - dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.vr * dt;
      if (p.g && p.y < 0.05) { p.y = 0.05; p.vy = 0; p.vx *= 0.8; p.vz *= 0.8; p.vr = 0; }
    }
    this.fx = this.fx.filter((p) => p.t < p.life);
    this.shake = Math.max(0, this.shake - dt * 3.2);
    this.opts.recipe.look.life?.(dt, this.puff);
  }
  private events() {
    const s = this.sim, J = this.j;
    for (const e of s.ev) {
      if (e.type === 'stamp') {
        const big = e.tapped;
        this.shake = Math.max(this.shake, e.golden ? 0.95 : big ? 0.75 : 0.28);
        this.puff('puff', J[0], 0.25, J[1], big ? 7 : 3, { v: 4.2, vy: 0.7, life: 0.45, s: 0.0085, grow: 0.02, r: 0.45, drag: 5 });
        this.puff('paper', J[0], 1.5, J[1] - 0.5, big ? 6 : 2, { v: 2.6, vy: 5, g: 9, life: 1, s: 0.0085, vr: 10 });
        if (big) this.puff('star', J[0], 1.3, J[1], e.golden ? 24 : 5, { v: e.golden ? 7 : 4.5, vy: e.golden ? 5 : 2, life: e.golden ? 1 : 0.4, s: e.golden ? 0.015 : 0.009 });
        else this.opts.onIdleStamp();
      } else if (e.type === 'gone') {
        this.opts.recipe.look.gone?.(e, this.puff);
      } else if (e.type === 'born') {
        this.puff('puff', e.x, e.y + 0.4, e.z, 7, { v: 2.2, vy: 1.4, life: 0.5, s: 0.011, grow: 0.01 }); this.puff('heart', e.x, e.y + 0.8, e.z, 3, { v: 0.8, vy: 2, life: 1, s: 0.013, vr: 0.5 });
      } else if (e.type === 'poof') this.puff('puff', e.x, e.y, e.z, 7, { v: 2.4, vy: 1, life: 0.6, s: 0.013, grow: 0.01 });
      else if (e.type === 'rustle') this.puff('paper', e.x, e.y, e.z, 2, { v: 1, vy: 3, g: 8, life: 0.7, s: 0.006, vr: 6 });
      else if (e.type === 'drop') this.puff('puff', e.x, e.y, e.z, 2, { v: 1, vy: 0.5, life: 0.35, s: 0.006, grow: 0.01 });
      else if (e.type === 'coin') this.puff('star', e.x, e.y, e.z, 5, { v: 1.6, vy: 1.6, life: 0.5, s: 0.006 });
      else if (e.type === 'kick') { this.puff('paper', e.x, e.y, e.z, 5, { v: 2, vy: 4.5, g: 8, life: 1.1, s: 0.009, vr: 9 }); this.puff('puff', e.x + 0.6, 0.6, e.z, 3, { v: 1.6, vy: 0.6, life: 0.4, s: 0.009, grow: 0.01 }); }
      else if (e.type === 'bribe') this.fx.push({ f: 'env', from: { x: e.from.x, z: e.from.z }, to: e.to, x: e.from.x, y: 1.6, z: e.from.z, vx: 0, vy: 0, vz: 0, g: 0, life: 0.75, t: 0, s: 0.011, grow: 0, rot: 0, vr: 0, drag: 0 });
      else if (e.type === 'relayout') {
        this.rebuild(); this.resize();
        if (e.levelUp) { this.shake = 0.8; for (const [k, o] of Object.entries(s.foot)) if (!/^(rope|pit|card|hole)/.test(k)) this.puff('puff', (o[0] + o[2]) / 2, 0.8, (o[1] + o[3]) / 2, 5, { v: 2.6, vy: 1.4, life: 0.7, s: 0.016, grow: 0.01, r: 0.5 }); }
      }
    }
    s.ev.length = 0;
  }

  // ---------- per frame ----------
  /** Queue one sprite. `k` is world units per art pixel. */
  private put(name: string, x: number, y: number, z: number, k: number, o: PutOpts = {}) {
    const f = this.atlas.f.get(name);
    if (!f || this.n >= MAX) return;
    const kk = k * (o.flat ? 1 : cosP), sx = kk * (o.sx ?? 1), sy = kk * (o.sy ?? 1), { w, h } = this.atlas, L = o.flip ? -(f[2] - f[4]) : -f[4], b = o.bias ?? 0, t = o.tint;
    const u0 = (f[0] + 0.5) / w, u1 = (f[0] + f[2] - 0.5) / w;
    this.list[this.n++] = {
      d: (o.flat ? -1000 : 0) + x * FWD.x + z * FWD.z + b * 0.01, p: [x, y, z],
      uv: [o.flip ? u1 : u0, 1 - (f[1] + f[3] - 0.5) / h, o.flip ? u0 : u1, 1 - (f[1] + 0.5) / h],
      r: [L * sx, -(f[3] - f[5]) * sy + (o.dy ?? 0), f[2] * sx, f[3] * sy], t: [t ? t[0] : 1, t ? t[1] : 1, t ? t[2] : 1, o.a ?? 1], m: [o.rot ?? 0, o.flat ? 1 : 0, b],
    };
  }
  private gput: Glow = (x, y, z, w, h, r, g, b, a, beam = 0, flat = 0) => {
    if (this.gn >= GMAX) return;
    const A = this.glow.geometry.attributes as Record<string, THREE.BufferAttribute>, i = this.gn++;
    A.iP.setXYZ(i, x, y, z); A.iR.setXYZW(i, w, h, beam, flat); A.iT.setXYZW(i, r, g, b, a);
  };
  private shadow(x: number, y: number, z: number, w: number) { this.put('blob', x, y + 0.035, z, w / 68, { flat: true, sy: 0.62, a: 0.5 }); }
  /** Loose sprites a room sets down itself; `scale` 1 is as big as something carried. */
  private place: Put = (name, x, y, z, scale, o) => this.put(name, x, y, z, STAFF_K * 0.78 * scale, o);

  private actor(w: Walker) {
    const tint = this.opts.recipe.look.tint(w.x, w.z), reduced = this.opts.reduced, dog = w.kind === 'pet' || w.kind === 'premium', has = (c: string) => this.atlas.clips.get(`${w.art}_${c}`) ?? 0;
    const k = w.kind === 'premium' ? DOG_K : w.kind === 'pet' ? STAFF_K * 0.92 : STAFF_K, t = reduced ? 0 : w.ct;
    let clip = 'work', i = 0, sx = 1, sy = 1, rot = 0, dy = 0, walks = false;
    if (w.react && has(w.react.clip)) {
      const n = has(w.react.clip); clip = w.react.clip;
      i = Math.min(n - 1, Math.floor(w.react.t / { bark: 1.1, happy: 0.5, true: 0.95 }[w.react.clip] * n));
    } else if (dog) { clip = 'walk'; i = w.moving ? Math.floor(w.dist / 2.2 * has('walk')) % has('walk') : 0; }
    // a drawn walk: one loop is two steps, tied to the ground covered so the feet do not slide
    else if (w.moving && has('walk')) { clip = 'walk'; walks = true; i = Math.floor((w.id === 'seraphine' ? t * 1.1 : w.dist / (STRIDE[w.id] ?? 1.5)) * has('walk')) % has('walk'); }
    else if (w.rise) { i = Math.floor(t * 9) % 4; dy = Math.sin(t * 4) * 0.05; }
    else i = Math.floor(t * 5.5) % Math.max(1, has('work'));
    if (w.id === 'seraphine' && !w.rise) dy += 0.17 + Math.sin(t * 3.2) * 0.05; // she never quite touches the floor
    let name = `${w.art}_${clip}_${i}`;
    if (!this.atlas.f.has(name) && this.atlas.f.has(`${w.art}_work_0`)) name = `${w.art}_work_0`; // a frame that failed to load
    else if (!this.atlas.f.has(name)) { name = `${w.art}_still`; if (!this.atlas.f.has(name)) { this.stand(w, tint); return; } sy *= 1 + Math.sin(t * 2.1) * 0.012; }
    if (w.drop > 0 && !reduced) { const u = 1 - w.drop / 0.5; dy += (1 - u) ** 2 * 2.2; sy *= 0.9 + 0.1 * u; }
    if (w.kick > 0) rot = Math.sin(w.kick / 0.35 * Math.PI) * 0.3;
    const flip = dog || walks || w.kind === 'card' ? w.face < 0 : w.flip;
    this.shadow(w.x, 0, w.z, (w.kind === 'pet' ? 1 : w.kind === 'premium' ? 1.9 : w.id === 'seraphine' ? 1.25 : 1.5) * (1 - Math.min(0.45, (w.y + dy) * 0.3)));
    const glow = w.rarity ? RARITY[w.rarity] : undefined;
    if (glow) { const a = (w.rarity === 'executive' ? 0.75 + Math.sin(t * 3.5) * 0.25 : 0.8); this.gput(w.x, 0.05, w.z, 2.9, 2.5, ...glow, a, 0, 1); this.gput(w.x, 1.4, w.z - 0.2, 3.4, 3.6, ...glow, a * 0.35); }
    this.put(name, w.x, w.y, w.z, k, { flip, sx, sy, rot, dy, tint });
    if (w.carry) this.put(w.carry, w.x, w.y, w.z, k * 0.78, { bias: 1, rot: rot + Math.sin(t * 6) * 0.04, dy: 0.84 + dy, tint });
    if (w.bubble) this.put(w.bubble, w.x + 0.6, w.y, w.z, k * 0.75 * w.pop, { bias: 3, dy: 2.35, a: Math.min(1, w.bt * 5) });
  }

  /** Somebody with no drawing of their own yet is shown as the game shows them elsewhere: a plain soul, here with a helmet on. */
  private stand(w: Walker, tint: RGB) {
    const k = SOUL_K * 1.25, t = this.opts.reduced ? 0 : w.ct, up = 118.5 * k * cosP, dy = (Math.sin(t * 2.6) + 1) * 0.04 + (w.react ? Math.abs(Math.sin(w.react.t * 7)) * 0.25 : 0);
    this.shadow(w.x, 0, w.z, 1.2);
    this.put(`soul_walk_${Math.floor(t * 5) % 8}`, w.x, w.y, w.z, k, { dy, tint });
    this.put('face_m-01', w.x, w.y, w.z, k * 0.95, { bias: 1, dy: up + dy, tint });
    this.put('helm', w.x, w.y, w.z, k * 1.15, { bias: 2, dy: up + dy + 24 * k * cosP, tint });
    if (w.bubble) this.put(w.bubble, w.x + 0.6, w.y, w.z, STAFF_K * 0.75 * w.pop, { bias: 3, dy: 2.35, a: Math.min(1, w.bt * 5) });
  }

  private soul(s: Soul, i: number) {
    const reduced = this.opts.reduced, exit = s.exit, out = !!exit, wear = exit?.wear ?? [], t = this.time + s.id * 1.7;
    const hop = reduced ? 0 : s.moving ? Math.abs(Math.sin(s.walk * 2.6)) * 0.12 : (Math.sin(t * 2.6) + 1) * 0.035, sq = s.sq * s.sq;
    let sy = 1 - 0.42 * sq, sx = 1 + 0.3 * sq, a = out ? 1 : Math.max(0, Math.min(1, (s.s - 0.05) / 0.75)), tint = this.opts.recipe.look.tint(s.x, s.z), x = s.x, kk = 1;
    let rot = reduced ? 0 : s.moving ? -0.05 * s.dir : Math.sin(t * 1.3) * 0.025;
    if (!out && i === 0 && !s.moving && this.sim.ram.st === 'wind') { sy *= 0.93; sx *= 1.04; x += Math.sin(this.time * 50) * 0.025; }
    if (exit) {
      tint = exit.tint?.(s) ?? tint;
      const u = exit.fade ? Math.min(1, s.left / exit.fade) : 1;
      if (exit.fade) a = u;
      if (exit.shrink && s.left < exit.shrink) kk = 0.15 + 0.85 * s.left / exit.shrink;
      if (exit.spin && s.left < exit.spin && !reduced) rot += (1 - s.left / exit.spin) ** 2 * 11;
    }
    const k = SOUL_K * kk;
    if (s.gold) { tint = [1.35, 1.12, 0.5]; const g = 0.8 + (reduced ? 0 : Math.sin(t * 9) * 0.2); this.gput(x, s.y + 1.2, s.z - 0.1, 3.4, 3.4, 1, 0.75, 0.2, g * a); }
    this.shadow(x, s.y, s.z, 0.95 * a);
    const fr = Math.floor(reduced ? 0 : s.moving ? s.walk * 4 : t * 5) % 8, off = (px: number) => px * k * cosP * sy; // the bubble's centre sits 118.5 art px above the tail tip
    this.put(`soul_walk_${fr}`, x, s.y, s.z, k, { sx, sy, rot, dy: hop, tint, a });
    // the face rides inside the bubble; rotate its offset with the body
    const cy = off(118.5) + hop, hx = -Math.sin(rot) * cy, hy = Math.cos(rot) * cy;
    const part = (n: string, kk: number, dy: number, bias: number, o: PutOpts = {}) => this.put(n, x + RIGHT.x * hx, s.y, s.z + RIGHT.z * hx, kk, { sx, sy, a, bias, dy: hy + dy, tint, ...o });
    part(`face_${s.face}`, k * 0.95, 0, 1, s.gold ? { tint: [1.1, 1.05, 0.85] } : {});
    const lit: RGB = [1, 1, 1], pop = Math.min(1, s.mark * 5), sway = reduced ? 0 : Math.sin(t * 5) * 0.03;
    for (const it of wear) {
      if (it === 'wings') part(`wings_flap_${Math.floor(this.time * 11 + s.id) % 6}`, k * 0.95 * pop, 0, -1);
      else if (it === 'halo') part('halo', k, off(56) + sway, 2, { tint: [1.05, 1.05, 1] });
      else if (it === 'horns') part('horns', k, off(34), 2);
      else if (it === 'fire') { if (s.y < -0.05 || s.mark > 0.9) part(`fire_burn_${Math.floor(this.time * 12 + s.id) % 6}`, k * 0.92, 0, 2, { tint: lit, sx: 1, sy: 1 }); }
      else if (it === 'party') part('party', k * 1.1 * pop, off(26), 2, { rot: rot - 0.12 });
      else if (it === 'helm') part('helm', k * 1.15 * pop, off(24), 2);
      else if (it === 'bow') part('bow', k * 1.1 * pop, off(30), 2);
      else if (it === 'ring') part('ring', k * 1.3 * pop, -off(34), 2, { sy: 1 });
      else if (it === 'balloon') part('balloon', k * 1.5 * pop, off(34), -1, { rot: sway * 2 });
      else if (it === 'zzz') part('zzz', k * 1.3 * pop, off(62) + sway, 2, { rot: 0 });
      else if (it === 'coin') part('coin', k * 1.1 * pop, -off(20), 2);
    }
    if (out && s.mark < 1.5) { const p = Math.min(1, s.mark * 7), z = reduced ? 1 : 1 + (1 - p) * 1.1; part(s.v === 'up' ? 'v_up' : 'v_down', k * 0.82 * z, off(112), 4, { a: Math.min(1, (1.5 - s.mark) * 5), rot: -0.15, sx: 1, sy: 1, tint: [1, 1, 1] }); }
  }

  render() {
    const s = this.sim, reduced = this.opts.reduced, t = reduced ? 0 : this.time, { look } = this.opts.recipe, J = this.j, lg = look.lamp?.glow ?? [1, 0.78, 0.42], dust = look.motes ?? [1, 0.85, 0.55];
    this.n = this.gn = 0;
    // the furniture's own light first: if the glow list ever fills up, it is dust that goes missing
    this.lamps.forEach(([x, y, z], i) => { const f = 1 + Math.sin(t * 1.4 + i * 2) * 0.06 + Math.sin(t * 9 + i) * 0.015; this.gput(x, y, z + 0.1, 2.6 * f, 2.6 * f, ...lg, 0.55); this.gput(x, 0.05, z + 0.5, 4.2, 3.4, ...lg, 0.14 * f, 0, 1); });
    look.glow?.(this.gput, t, s);
    for (const w of s.walkers()) this.actor(w);
    s.souls.forEach((q, i) => this.soul(q, i)); s.leaving.forEach((q) => this.soul(q, -1));
    for (const b of s.babies) { const u = Math.min(1, b.t * 5), hop = reduced ? 0 : Math.abs(Math.sin(b.t * 6)) * 0.12 * Math.max(0, 1 - b.t / 1.4); this.shadow(b.x, b.y, b.z, 0.8 * u); this.put(`baby_${b.from}_still`, b.x, b.y, b.z, STAFF_K * 0.78 * u, { dy: hop, a: Math.min(1, (2.4 - b.t) * 4), bias: 2 }); }
    look.props?.(this.place, t, s);
    if (look.window && this.wanted.season === 'christmas') snow(this.place, look.window, t);
    for (const e of this.fx) { const u = e.t / e.life; this.put(e.f, e.x, e.y, e.z, e.s + e.grow * e.t * 0.5, { rot: e.rot, bias: 5, a: Math.min(1, (1 - u) * 2.5) * (e.f === 'smoke' ? 0.85 : 1) }); }
    for (const [x, y, z, q] of this.motes) this.gput(x + Math.sin(t * 0.22 + q) * 0.7, y + Math.sin(t * 0.31 + q * 2) * 0.4, z + Math.cos(t * 0.18 + q) * 0.6, 0.1, 0.1, ...dust, 0.35 + 0.3 * Math.sin(t * 0.8 + q * 3));
    // back to front, straight into the instance buffers
    this.list.length = this.n;
    this.list.sort((a, b) => a.d - b.d);
    const A = this.sprites.geometry.attributes as Record<string, THREE.InstancedBufferAttribute>, G = this.glow.geometry.attributes as Record<string, THREE.InstancedBufferAttribute>;
    this.list.forEach((e, i) => { A.iP.set(e.p, i * 3); A.iUV.set(e.uv, i * 4); A.iR.set(e.r, i * 4); A.iT.set(e.t, i * 4); A.iM.set(e.m, i * 3); });
    const up = (a: THREE.InstancedBufferAttribute, n: number) => { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; };
    for (const n of ['iP', 'iUV', 'iR', 'iT', 'iM']) up(A[n], this.n);
    for (const n of ['iP', 'iR', 'iT']) up(G[n], this.gn);
    this.sprites.geometry.instanceCount = this.n; this.glow.geometry.instanceCount = this.gn;
    // moving parts
    this.ram.position.set(J[0], 1.3 + s.ram.y * 1.45, J[1]);
    for (const [part, m] of this.parts) part.move?.(m, t, s);
    const q = reduced ? 0 : this.shake * this.shake; // the camera flinches with a heavy stamp
    this.cam.position.copy(this.base).addScaledVector(RIGHT, Math.sin(t * 51) * q * 0.1).addScaledVector(UP, -q * 0.28 + Math.sin(t * 69) * q * 0.06);
    this.cam.updateMatrixWorld();
    this.renderer.render(this.scene, this.cam);
  }
}

/** A little Christmas for a department: greenery and lights along the walls, snow on top of them. */
function festive(k: Kit) {
  const { b, D } = k, bulbs = ['#ffd35c', '#ff6a5a', '#7fd6ff', '#8fe07a'];
  for (let i = 0; i < 4; i++) { const x = 0.25 + i * 2.9; k.garland([x, 5.2, 0.32], [x + 2.9, 5.2, 0.32], 0.42); k.bulbs([x, 5.05, 0.42], [x + 2.9, 5.05, 0.42], 7, bulbs, 0.5, 0.085); b.ball(x, 5.15, 0.42, 0.16, C.red, 0); }
  for (let i = 0; i < 2; i++) { const z = 0.4 + i * 3.4; k.garland([0.32, 5.2, z], [0.32, 5.2, z + 3.4], 0.42); k.bulbs([0.42, 5.05, z], [0.42, 5.05, z + 3.4], 8, bulbs, 0.5, 0.085); }
  for (let i = 0; i < 16; i++) b.ball(i * 0.8, 5.52, -0.16, 0.4 + (i % 3) * 0.07, '#e9f0fb', 0, { sx: 1.45, sy: 0.24, sz: 0.62 }, 8);
  for (let i = 0; i < Math.floor(D / 0.8); i++) b.ball(-0.18, 5.52, 0.5 + i * 0.8, 0.4 + (i % 3) * 0.07, '#e9f0fb', 0, { sz: 1.45, sy: 0.24, sx: 0.62 }, 8);
}
function snow(put: Put, [x, y, z, w, h, f]: NonNullable<Recipe['look']['window']>, t: number) {
  for (let i = 0; i < 9; i++) { const u = ((i * 0.37 + t * (0.11 + (i % 3) * 0.03)) % 1), v = ((i * 0.618) % 1 - 0.5) * w * 0.92 + Math.sin(t + i) * 0.05; put('flake', f === 'x' ? x : x + v, y + h * (0.46 - u * 0.92), f === 'x' ? z + v : z, 0.16 + (i % 3) * 0.05, { a: Math.min(1, u * 6, (1 - u) * 6) * 0.95 }); }
}
