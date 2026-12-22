import * as THREE from 'three';
import { J, PIT, STAIRS, STEP, Sim, W, type Soul, type Walker } from './sim';
import { buildParts, buildRoom, drawSigns, inkMaterial, roomMaterial, shared, type Builder } from './room';
import { buildAtlas, FACE_IDS, loadImage, type Atlas } from './atlas';
import { FpsGuard, QUALITY } from './quality';
import type { OfficeState } from './office';

const YAW = 0.27, PITCH = 0.7, cosP = Math.cos(PITCH);
const RIGHT = new THREE.Vector3(Math.cos(YAW), 0, -Math.sin(YAW)), FWD = new THREE.Vector3(Math.sin(YAW), 0, Math.cos(YAW)); // FWD points to the viewer
const DIR = new THREE.Vector3(FWD.x * cosP, Math.sin(PITCH), FWD.z * cosP), UP = new THREE.Vector3().crossVectors(DIR, RIGHT);
/** World height per art pixel. */
const STAFF_K = 3.4 / 128, SOUL_K = 2.15 / 163, DOG_K = STAFF_K * 0.78;
const MAX = 420, GMAX = 96, MAX_FX = 150;
const RARITY: Record<string, [number, number, number]> = { fulltime: [0.35, 0.6, 1], senior: [0.62, 0.38, 1], executive: [1, 0.72, 0.2] };
/** A second and a half after the last tap the picture drops to 30 frames a second. */
const BUSY_MS = 1500;

type RGB = readonly [number, number, number];
interface PutOpts { flip?: boolean; sx?: number; sy?: number; rot?: number; tint?: RGB; a?: number; flat?: boolean; bias?: number; dy?: number }
interface Item { d: number; p: number[]; uv: number[]; r: number[]; t: number[]; m: number[] }
interface Fx { f: string; x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; life: number; t: number; s: number; grow: number; rot: number; vr: number; drag: number; from?: { x: number; z: number }; to?: Walker }

export interface ViewOpts {
  state: OfficeState;
  front: string | null;
  reduced: boolean;
  /** The crew judged a soul by themselves: nothing is paid, the next soul steps up. */
  onIdleStamp: () => void;
  /** The WebGL context is gone, or the phone cannot keep up: put the flat office back. */
  onLost: (why: 'context' | 'slow') => void;
}

const artsOf = (s: OfficeState) => [...s.crew, ...s.cards.map((c) => c.art), ...(s.premium ? [s.premium] : []), ...(s.pet ? [s.pet] : [])];

export class OfficeView {
  /** Loads the art and draws the first frame; rejects if anything the scene needs is missing. */
  static async create(canvas: HTMLCanvasElement, opts: ViewOpts): Promise<OfficeView> {
    const [atlas, portrait] = await Promise.all([buildAtlas(artsOf(opts.state)), loadImage(`${import.meta.env.BASE_URL}art/chars/dave.webp`)]);
    return new OfficeView(canvas, opts, atlas, portrait);
  }

  readonly sim: Sim;
  readonly guard = new FpsGuard();
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(17, 1, 10, 120);
  private sun = new THREE.DirectionalLight('#ffe2b0', 1.75);
  private mat = roomMaterial(); private ink = inkMaterial();
  private room: THREE.Group | null = null;
  private parts!: Record<keyof ReturnType<typeof buildParts>, THREE.Mesh>;
  private signs: ReturnType<typeof drawSigns>; private signTex: THREE.CanvasTexture; private signMat: THREE.MeshLambertMaterial;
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

  private constructor(private canvas: HTMLCanvasElement, private opts: ViewOpts, private atlas: Atlas, portrait: HTMLImageElement | null) {
    this.wanted = opts.state;
    this.sim = new Sim(opts.state, { seed: Math.floor(Math.random() * 1e6), still: opts.reduced, faces: FACE_IDS });
    this.sim.setFront(opts.front);
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setClearColor(0, 0);
    canvas.addEventListener('webglcontextlost', this.lost);
    const sun = this.sun;
    sun.position.set(3.2, 13, 13.5); sun.target.position.set(6, 0, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 });
    sun.shadow.bias = -0.0012; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    this.scene.add(new THREE.HemisphereLight('#fff3dc', '#b99a86', 2.15), sun, sun.target);
    this.signs = drawSigns(portrait);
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
      const next = await buildAtlas(artsOf(s)).catch(() => null); // without the art the newcomer is simply not drawn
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
    const { level, foot, depth } = this.sim;
    if (this.room) { this.scene.remove(this.room); this.room.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); }
    const g = this.room = new THREE.Group(), R = buildRoom(level, foot, depth);
    shared.uStyle.value = level;
    g.add(this.mesh(R.b), this.mesh(R.bare, false));
    // pictures: one mesh, one texture
    const P: number[] = [], U: number[] = [], N: number[] = [], I: number[] = [];
    R.signs.forEach(([n, x, y, z, w, h, f], i) => {
      const [a, b, c, d] = this.signs.cells[n], X = f === 'x';
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(X ? x : x + s * w / 2, y + t * h / 2, X ? z - s * w / 2 : z); U.push((a + (s + 1) / 2 * c) / 1024, 1 - (b + (1 - t) / 2 * d) / 1024); N.push(X ? 1 : 0, 0, X ? 0 : 1); }
      I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
    });
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); sg.setIndex(I);
    g.add(new THREE.Mesh(sg, this.signMat));
    const b = buildParts(level), p = this.parts = { ram: this.mesh(b.ram), drawer: this.mesh(b.drawer), printer: this.mesh(b.printer), hour: this.mesh(b.hour, false), minute: this.mesh(b.minute, false), pend: this.mesh(b.pend, false) };
    for (const m of [p.hour, p.minute, p.pend]) m.castShadow = false;
    g.add(...Object.values(p));
    p.printer.position.set(0.76, 0, 3.5); p.hour.position.set(6.75, 3.95, 0.36); p.minute.position.set(6.75, 3.95, 0.38); p.pend.position.set(6.75, 3.2, 0.27); p.drawer.visible = false;
    this.lamps = R.lamps;
    this.scene.add(g);
    const put = (i: number, x: number, y: number, z: number, r: number, c: string, k: number) => { shared.uLamps.value[i].set(x, y, z, r); shared.uLampC.value[i].set(c).multiplyScalar(k); };
    for (let i = 0; i < 3; i++) { const l = R.lamps[i]; if (l) put(i, l[0], l[1] - 0.3, l[2] + 0.3, 6, '#ffc873', level === 1 ? 0.8 : 0.72); else put(i, 0, -99, 0, 1, '#000', 0); }
    put(3, 9.8, 3.0, 1.4, 4.4, '#ffd98a', 0.95); put(4, 11.0, -0.3, 7.9, 2.6, '#ff6a2a', 0.6); put(5, 0.9, 1.6, 9.55, 2.6, '#7fb0ff', 0.5);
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
    if (near(J[0], 1.4, J[1], 1.3)) return 'stamp';
    const hit = this.sim.walkers().filter((w) => near(w.x, w.y + (w.kind === 'pet' ? 0.7 : 1.5), w.z, w.kind === 'pet' ? 0.8 : 1)).sort((a, b) => b.z - a.z)[0];
    return hit?.id ?? null;
  }
  poke(id: string) { this.sim.poke(id); }

  // ---------- effects ----------
  private puff(f: string, x: number, y: number, z: number, n: number, o: Partial<Record<'v' | 'vy' | 'g' | 'life' | 's' | 'grow' | 'vr' | 'r' | 'drag', number>> = {}) {
    if (this.opts.reduced && f !== 'puff') return;
    for (let i = 0; i < n && this.fx.length < MAX_FX; i++) {
      const a = Math.random() * 6.28, s = (o.v ?? 2) * (0.5 + Math.random() * 0.7);
      this.fx.push({ f, x: x + Math.cos(a) * (o.r ?? 0.2), y, z: z + Math.sin(a) * (o.r ?? 0.2), vx: Math.cos(a) * s, vy: (o.vy ?? 2) * (0.6 + Math.random() * 0.6), vz: Math.sin(a) * s * 0.6, g: o.g ?? 0, life: (o.life ?? 0.6) * (0.8 + Math.random() * 0.4), t: 0, s: (o.s ?? 0.012) * (0.75 + Math.random() * 0.5), grow: o.grow ?? 0, rot: Math.random() * 6, vr: (Math.random() - 0.5) * (o.vr ?? 2), drag: o.drag ?? 2 });
    }
  }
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
    if (Math.random() < dt * 3) this.puff('ember', PIT.x0 + 0.4 + Math.random() * 1.2, -0.8, 7.4 + Math.random(), 1, { v: 0.15, vy: 1.1, life: 1.5, s: 0.0045, vr: 3, drag: 0.2 });
    if (Math.random() < dt * 2) this.puff('star', 9.1 + Math.random() * 1.4, 2 + Math.random(), 0.7 + Math.random(), 1, { v: 0.1, vy: 0.7, life: 1.4, s: 0.005, vr: 2, drag: 0.2 });
  }
  private events() {
    const s = this.sim;
    for (const e of s.ev) {
      if (e.type === 'stamp') {
        const big = e.tapped;
        this.shake = Math.max(this.shake, e.golden ? 0.95 : big ? 0.75 : 0.28);
        this.puff('puff', J[0], 0.25, J[1], big ? 7 : 3, { v: 4.2, vy: 0.7, life: 0.45, s: 0.0085, grow: 0.02, r: 0.45, drag: 5 });
        this.puff('paper', J[0], 1.5, J[1] - 0.5, big ? 6 : 2, { v: 2.6, vy: 5, g: 9, life: 1, s: 0.0085, vr: 10 });
        if (big) this.puff('star', J[0], 1.3, J[1], e.golden ? 24 : 5, { v: e.golden ? 7 : 4.5, vy: e.golden ? 5 : 2, life: e.golden ? 1 : 0.4, s: e.golden ? 0.015 : 0.009 });
        else this.opts.onIdleStamp();
      } else if (e.type === 'gone') {
        if (e.v === 'up') this.puff('star', e.x, 3.2, 0.5, 9, { v: 2.4, vy: 1.4, life: 0.8, s: 0.01 });
        else { this.puff('ember', e.x - 0.4, -0.6, e.z, 9, { v: 1.8, vy: 3.4, life: 0.8, s: 0.01 }); this.puff('smoke', e.x - 0.4, -0.4, e.z, 3, { v: 0.6, vy: 1.6, life: 0.8, s: 0.009, grow: 0.01 }); }
      } else if (e.type === 'poof') this.puff('puff', e.x, e.y, e.z, 7, { v: 2.4, vy: 1, life: 0.6, s: 0.013, grow: 0.01 });
      else if (e.type === 'rustle') this.puff('paper', e.x, e.y, e.z, 2, { v: 1, vy: 3, g: 8, life: 0.7, s: 0.006, vr: 6 });
      else if (e.type === 'drop') this.puff('puff', e.x, e.y, e.z, 2, { v: 1, vy: 0.5, life: 0.35, s: 0.006, grow: 0.01 });
      else if (e.type === 'coin') this.puff('star', e.x, e.y, e.z, 5, { v: 1.6, vy: 1.6, life: 0.5, s: 0.006 });
      else if (e.type === 'kick') { this.puff('paper', e.x, e.y, e.z, 5, { v: 2, vy: 4.5, g: 8, life: 1.1, s: 0.009, vr: 9 }); this.puff('puff', e.x + 0.6, 0.6, e.z, 3, { v: 1.6, vy: 0.6, life: 0.4, s: 0.009, grow: 0.01 }); }
      else if (e.type === 'bribe') this.fx.push({ f: 'env', from: { x: e.from.x, z: e.from.z }, to: e.to, x: e.from.x, y: 1.6, z: e.from.z, vx: 0, vy: 0, vz: 0, g: 0, life: 0.75, t: 0, s: 0.011, grow: 0, rot: 0, vr: 0, drag: 0 });
      else if (e.type === 'relayout') {
        this.rebuild(); this.resize();
        if (e.levelUp) { this.shake = 0.8; for (const [k, o] of Object.entries(s.foot)) if (!/rope|pit|card/.test(k)) this.puff('puff', (o[0] + o[2]) / 2, 0.8, (o[1] + o[3]) / 2, 5, { v: 2.6, vy: 1.4, life: 0.7, s: 0.016, grow: 0.01, r: 0.5 }); }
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
  private gput(x: number, y: number, z: number, w: number, h: number, r: number, g: number, b: number, a: number, beam = 0, flat = 0) {
    if (this.gn >= GMAX) return;
    const A = this.glow.geometry.attributes as Record<string, THREE.BufferAttribute>, i = this.gn++;
    A.iP.setXYZ(i, x, y, z); A.iR.setXYZW(i, w, h, beam, flat); A.iT.setXYZW(i, r, g, b, a);
  }
  private shadow(x: number, y: number, z: number, w: number) { this.put('blob', x, y + 0.035, z, w / 68, { flat: true, sy: 0.62, a: 0.5 }); }
  /** Sprites pick up the light they stand in, so they sit in the same room as the furniture. */
  private lit(x: number, z: number): RGB {
    const h = Math.max(0, 1 - Math.hypot(x - 9.8, z - 1.6) / 4), f = Math.max(0, 1 - Math.hypot(x - 10.8, z - 7.9) / 2.6), b = Math.max(0, 1 - Math.hypot(x, z - 9.55) / 2.2);
    return [1 + h * 0.08 - b * 0.14, 0.975 + h * 0.05 - f * 0.2 - b * 0.06, 0.93 - h * 0.06 - f * 0.36 + b * 0.08];
  }

  private actor(w: Walker) {
    const reduced = this.opts.reduced, dog = w.kind === 'pet' || w.kind === 'premium', has = (c: string) => this.atlas.clips.get(`${w.art}_${c}`) ?? 0;
    const k = w.kind === 'premium' ? DOG_K : w.kind === 'pet' ? STAFF_K * 0.92 : STAFF_K, t = reduced ? 0 : w.ct;
    let clip = 'work', i = 0, sx = 1, sy = 1, rot = 0, dy = 0, walks = false;
    if (w.react && has(w.react.clip)) {
      const n = has(w.react.clip); clip = w.react.clip;
      i = Math.min(n - 1, Math.floor(w.react.t / { bark: 1.1, happy: 0.5, true: 0.95 }[w.react.clip] * n));
    } else if (dog) { clip = 'walk'; i = w.moving ? Math.floor(w.dist / 2.2 * has('walk')) % has('walk') : 0; }
    // a drawn walk, when the manifest has one: one loop is two steps, tied to the ground covered so the feet do not slide
    else if (w.moving && has('walk')) { clip = 'walk'; walks = true; i = Math.floor(w.dist / 1.3 * has('walk')) % has('walk'); }
    else if (w.moving && w.id === 'seraphine') { i = Math.floor(t * 9) % 4; rot = -0.09 * w.face; dy = Math.sin(t * 5) * 0.06; }
    else if (w.moving) { // no walk frames yet: a paper-doll waddle, one hop per step, landing squash
      const s = w.dist * 1.55, u = s % 1, side = Math.floor(s) % 2 ? 1 : -1, h = Math.sin(u * Math.PI), q = Math.max(0, 1 - Math.min(u, 1 - u) * 7);
      dy = h * 0.15; rot = side * h * 0.1 - 0.03 * w.face; sy = 1 - q * 0.07; sx = 1 + q * 0.06;
    } else if (w.rise) { i = Math.floor(t * 9) % 4; dy = Math.sin(t * 4) * 0.05; }
    else i = Math.floor(t * 5.5) % Math.max(1, has('work'));
    let name = `${w.art}_${clip}_${i}`;
    if (!this.atlas.f.has(name)) { name = `${w.art}_still`; sy *= 1 + Math.sin(t * 2.1) * 0.012; }
    if (w.drop > 0 && !reduced) { const u = 1 - w.drop / 0.5; dy += (1 - u) ** 2 * 2.2; sy *= 0.9 + 0.1 * u; }
    if (w.kick > 0) rot = Math.sin(w.kick / 0.35 * Math.PI) * 0.3;
    const flip = dog || walks || w.kind === 'card' ? w.face < 0
      : w.id === 'seraphine' || w.id === 'auditor' ? w.moving && w.face > 0
      : w.id === 'dave' ? (w.moving ? w.face < 0 : true) : w.moving && w.face < 0;
    const tint = this.lit(w.x, w.z);
    this.shadow(w.x, 0, w.z, (w.kind === 'pet' ? 1 : w.kind === 'premium' ? 1.9 : 1.5) * (1 - Math.min(0.45, (w.y + dy) * 0.3)));
    const glow = w.rarity ? RARITY[w.rarity] : undefined;
    if (glow) { const a = (w.rarity === 'executive' ? 0.75 + Math.sin(t * 3.5) * 0.25 : 0.8); this.gput(w.x, 0.05, w.z, 3.6, 2.8, ...glow, a, 0, 1); this.gput(w.x, 1.4, w.z - 0.2, 3.4, 3.6, ...glow, a * 0.35); }
    this.put(name, w.x, w.y, w.z, k, { flip, sx, sy, rot, dy, tint });
    if (w.carry) this.put(w.carry, w.x, w.y, w.z, k * 0.78, { bias: 1, rot: rot + Math.sin(t * 6) * 0.04, dy: 0.84 + dy, tint });
    if (w.bubble) this.put(w.bubble, w.x + 0.6, w.y, w.z, k * 0.75 * w.pop, { bias: 3, dy: 2.35, a: Math.min(1, w.bt * 5) });
  }

  private soul(s: Soul, i: number) {
    const reduced = this.opts.reduced, out = s.v !== undefined, k = SOUL_K, t = this.time + s.id * 1.7;
    const hop = reduced ? 0 : s.moving ? Math.abs(Math.sin(s.walk * 2.6)) * 0.12 : (Math.sin(t * 2.6) + 1) * 0.035, sq = s.sq * s.sq;
    let sy = 1 - 0.42 * sq, sx = 1 + 0.3 * sq, a = out ? 1 : Math.max(0, Math.min(1, (s.x - 0.15) / 0.75)), tint = this.lit(s.x, s.z), x = s.x;
    const rot = reduced ? 0 : s.moving ? -0.05 * s.dir : Math.sin(t * 1.3) * 0.025;
    if (!out && i === 0 && !s.moving && this.sim.ram.st === 'wind') { sy *= 0.93; sx *= 1.04; x += Math.sin(this.time * 50) * 0.025; }
    if (s.v === 'up' && s.z < 1) { a = Math.max(0, (s.z + 0.3) / 1.3); tint = [1.25, 1.2, 1.05]; }
    if (s.v === 'down' && s.y < -0.2) { const d = Math.min(1, -s.y / 1.6); tint = [1, 0.82 - d * 0.3, 0.7 - d * 0.4]; }
    if (s.gold) { tint = [1.35, 1.12, 0.5]; const g = 0.8 + (reduced ? 0 : Math.sin(t * 9) * 0.2); this.gput(x, s.y + 1.2, s.z - 0.1, 3.4, 3.4, 1, 0.75, 0.2, g * a); }
    this.shadow(x, s.y, s.z, 0.95 * a);
    const fr = Math.floor(reduced ? 0 : s.moving ? s.walk * 4 : t * 5) % 8, off = (px: number) => px * k * cosP * sy; // the bubble's centre sits 118.5 art px above the tail tip
    this.put(`soul_walk_${fr}`, x, s.y, s.z, k, { sx, sy, rot, dy: hop, tint, a });
    // the face rides inside the bubble; rotate its offset with the body
    const cy = off(118.5) + hop, hx = -Math.sin(rot) * cy, hy = Math.cos(rot) * cy;
    const part = (n: string, kk: number, dy: number, bias: number, o: PutOpts = {}) => this.put(n, x + RIGHT.x * hx, s.y, s.z + RIGHT.z * hx, kk, { sx, sy, a, bias, dy: hy + dy, tint, ...o });
    part(`face_${s.face}`, k * 0.95, 0, 1, s.gold ? { tint: [1.1, 1.05, 0.85] } : {});
    if (s.v === 'up') { part(`wings_flap_${Math.floor(this.time * 11 + s.id) % 6}`, k * 0.95 * Math.min(1, s.mark * 5), 0, -1); part('halo', k, off(56) + (reduced ? 0 : Math.sin(t * 5) * 0.03), 2, { tint: [1.05, 1.05, 1] }); }
    if (s.v === 'down') { part('horns', k, off(34), 2); if (s.y < -0.05 || s.mark > 0.9) part(`fire_burn_${Math.floor(this.time * 12 + s.id) % 6}`, k * 0.92, 0, 2, { tint: [1, 1, 1], sx: 1, sy: 1 }); }
    if (out && s.mark < 1.5) { const p = Math.min(1, s.mark * 7), z = reduced ? 1 : 1 + (1 - p) * 1.1; part(s.v === 'up' ? 'v_up' : 'v_down', k * 0.82 * z, off(112), 4, { a: Math.min(1, (1.5 - s.mark) * 5), rot: -0.15, sx: 1, sy: 1, tint: [1, 1, 1] }); }
  }

  render() {
    const s = this.sim, reduced = this.opts.reduced, t = reduced ? 0 : this.time, p = this.parts;
    this.n = this.gn = 0;
    // the furniture's own light first: if the glow list ever fills up, it is dust that goes missing
    this.lamps.forEach(([x, y, z], i) => { const f = 1 + Math.sin(t * 1.4 + i * 2) * 0.06 + Math.sin(t * 9 + i) * 0.015; this.gput(x, y, z + 0.1, 2.6 * f, 2.6 * f, 1, 0.78, 0.42, 0.55); this.gput(x, 0.05, z + 0.5, 4.2, 3.4, 1, 0.75, 0.4, 0.14 * f, 0, 1); });
    const hx = (STAIRS.x0 + STAIRS.x1) / 2, br = 1 + Math.sin(t * 1.7) * 0.08;
    this.gput(hx, 3.2, 0.35, 4.6 * br, 4 * br, 1, 0.86, 0.5, 0.6); this.gput(hx - 0.4, 1.85, 0.9, 1, 3.4, 1, 0.9, 0.6, 0.16 * br, 1); this.gput(hx + 0.35, 1.85, 1.1, 0.8, 3, 1, 0.9, 0.6, 0.14 / br, 1); this.gput(hx, 0.06, 3.5, 3.2, 2, 1, 0.8, 0.4, 0.22, 0, 1);
    this.gput(11.1, -1.2, 7.9, 2.2 * br, 1.8, 1, 0.4, 0.08, 0.5); this.gput(10.8, -0.7, 8, 1.9, 2.7, 1, 0.32, 0.08, 0.2 * br, 1); this.gput(0.25, 1.6, 9.6, 2.4, 3.6, 0.4, 0.6, 1, 0.4);
    for (const w of s.walkers()) this.actor(w);
    s.souls.forEach((q, i) => this.soul(q, i)); s.leaving.forEach((q) => this.soul(q, -1));
    for (const e of this.fx) { const u = e.t / e.life; this.put(e.f, e.x, e.y, e.z, e.s + e.grow * e.t * 0.5, { rot: e.rot, bias: 5, a: Math.min(1, (1 - u) * 2.5) * (e.f === 'smoke' ? 0.85 : 1) }); }
    for (const [x, y, z, q] of this.motes) this.gput(x + Math.sin(t * 0.22 + q) * 0.7, y + Math.sin(t * 0.31 + q * 2) * 0.4, z + Math.cos(t * 0.18 + q) * 0.6, 0.1, 0.1, 1, 0.85, 0.55, 0.35 + 0.3 * Math.sin(t * 0.8 + q * 3));
    if (s.level === 3 && !reduced) { const u = (t * 0.45) % 3; if (u < 1) { const c = u < 0.75 ? [0.5 + u / 0.75 * 3.6, 4.85] : [4.25, 4.85 - (u - 0.75) * 7]; this.gput(c[0], c[1], 0.45, 0.8, 0.5, 1, 0.8, 0.3, 1); } }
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
    p.ram.position.set(J[0], 1.3 + s.ram.y * 1.45, J[1]);
    const m = t * 0.35; p.minute.rotation.z = -m; p.hour.rotation.z = -m / 12 - 2.1; p.pend.rotation.z = Math.sin(t * 2.6) * 0.3;
    const d = s.drawer; p.drawer.visible = !!d;
    if (d) { const c = s.foot.cabinets, cw = (c[2] - c[0]) / d.cols; p.drawer.position.set(c[0] + cw * (d.col + 0.5), d.row * 0.92 + 0.08, 0.82 + d.t * 0.55); }
    p.printer.rotation.z = s.jolt ? Math.sin(t * 40) * 0.04 * s.jolt : 0; p.printer.position.y = s.jolt ? Math.abs(Math.sin(t * 23)) * 0.08 * s.jolt : 0;
    const q = reduced ? 0 : this.shake * this.shake; // the camera flinches with a heavy stamp
    this.cam.position.copy(this.base).addScaledVector(RIGHT, Math.sin(t * 51) * q * 0.1).addScaledVector(UP, -q * 0.28 + Math.sin(t * 69) * q * 0.06);
    this.cam.updateMatrixWorld();
    this.renderer.render(this.scene, this.cam);
  }
}
