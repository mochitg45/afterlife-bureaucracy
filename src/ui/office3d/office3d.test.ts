import { existsSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { content } from '../../data';
import { SPOTS } from '../../engine/incidents';
import { ANIMS } from '../anim/manifest';
import { deptOffice, eventOffice, EVENT_LEVEL_AT, LEVEL_AT, officeLevel, type OfficeLevel } from './office';
import { FpsGuard, QUALITY } from './quality';
import { frameCap } from './atlas';
import { coveredHeads } from './headCover';
import { workFrame } from './view';
import { DEPTH, depthFor, reactTime, Sim, STEP, W, type SimState } from './sim';
import { Builder, Kit, Painter } from './kit';
import type { Plan, Pt, Recipe } from './recipe';
import { ROOMS } from './rooms';
import intake from './rooms/intake';

const STAFF = ['dave', 'seraphine', 'gary', 'auditor'];
const CARDS = [{ id: 'c-a', art: 'ferro', rarity: 'senior' }, { id: 'c-b', art: 'bev', rarity: 'executive' }];
const people = (ids: string[]) => ids.map((id) => ({ id, art: id }));
const plan = intake.plan;

describe('office level', () => {
  it('grows at the hiring thresholds and starts at 1 with nobody hired', () => {
    expect([0, 1, LEVEL_AT[2] - 1].map((n) => officeLevel(n))).toEqual([1, 1, 1]);
    expect([LEVEL_AT[2], LEVEL_AT[3] - 1].map((n) => officeLevel(n))).toEqual([2, 2]);
    expect([LEVEL_AT[3], 9999].map((n) => officeLevel(n))).toEqual([3, 3]);
  });
  it('counts only the department\'s own hires, and draws them by their art', () => {
    const staff = { dave: 20, gary: 4, 'h-cherub': 500, seraphine: 0 };
    expect(deptOffice({ staff, event: null }, 'intake')).toEqual({ level: 1, crew: [{ id: 'dave', art: 'dave' }, { id: 'gary', art: 'gary' }] });
    expect(deptOffice({ staff, event: null }, 'heaven')).toEqual({ level: 3, crew: [{ id: 'h-cherub', art: 'choir-cherub' }] });
  });
  it('puts up the trimmings only while Christmas runs', () => {
    const event = (key: string) => ({ staff: {}, event: { key } as never });
    expect(deptOffice(event('christmas-2026'), 'hell').season).toBe('christmas');
    expect(deptOffice(event('newyear-2026'), 'hell').season).toBeUndefined();
  });
  it('grows an event desk sooner, from that event\'s hires', () => {
    const xmas = content.events.specials.find((e) => e.id === 'christmas')!.staff;
    expect(eventOffice(xmas, { 'xm-elf': EVENT_LEVEL_AT[2], dave: 900 })).toEqual({ level: 2, crew: [{ id: 'xm-elf', art: 'xm-elf' }], cards: [] });
  });
});

describe('FpsGuard', () => {
  const run = (g: FpsGuard, fps: number, seconds: number) => {
    const seen: string[] = [];
    for (let i = 0; i < fps * seconds; i++) { const r = g.frame(1 / fps); if (r !== 'ok') seen.push(r); }
    return seen;
  };
  it('leaves a phone alone at the 30 fps idle cap', () => {
    expect(run(new FpsGuard(), 30, 30)).toEqual([]);
  });
  it('steps down once per quality, then hands over to the flat office', () => {
    const seen = run(new FpsGuard(), 12, 20);
    expect(seen.slice(0, QUALITY.length)).toEqual([...Array(QUALITY.length - 1).fill('down'), 'off']);
  });
  it('ignores pauses', () => {
    const g = new FpsGuard();
    for (let i = 0; i < 50; i++) expect(g.frame(5)).toBe('ok');
  });
});

/** Plays one office and fails on anybody overlapping or walking through furniture. */
function audit(plan: Plan, state: SimState, tapping: boolean, seconds: number, walks?: (art: string) => boolean) {
  const sim = new Sim(plan, state, { seed: state.level * 100 + state.crew.length, walks });
  const bad = new Set<string>(), over = new Set(plan.exits.flatMap((e) => e.over)), strolled = new Set<string>();
  for (let i = 0; i < seconds / STEP; i++) {
    if (tapping && sim.t % 20 < 10 && i % 10 === 0) sim.tap(i % 200 === 0); // six taps a second, ten seconds on, ten off
    sim.update();
    sim.ev.length = 0;
    if (i % 4) continue;
    const q = sim.souls;
    for (let a = 1; a < q.length; a++) for (let b = 0; b < a; b++) if (Math.hypot(q[a].x - q[b].x, q[a].z - q[b].z) < 0.9) bad.add('souls overlap');
    for (const w of sim.walkers()) {
      if (!Number.isFinite(w.x + w.z)) bad.add(`${w.id} lost`);
      if (w.moving && w.kind === 'staff') strolled.add(w.id);
      for (const [k, o] of Object.entries(sim.foot)) {
        if (w.kind === 'card' && k.startsWith('card')) continue;
        if (Math.hypot(Math.max(o[0] - w.x, 0, w.x - o[2]), Math.max(o[1] - w.z, 0, w.z - o[3])) < 0.2) bad.add(`${w.id} in ${k}`);
      }
      if (w.kind !== 'premium' && w.kind !== 'pet') for (const s of [...q, ...sim.leaving]) if (s.y < 1 && Math.hypot(s.x - w.x, s.z - w.z) < 0.55) bad.add(`soul through ${w.id}`);
    }
    const crowd = [...sim.crew, ...sim.cards];
    for (let a = 1; a < crowd.length; a++) for (let b = 0; b < a; b++) if (Math.hypot(crowd[a].x - crowd[b].x, crowd[a].z - crowd[b].z) < 0.9) bad.add(`${crowd[a].id} on ${crowd[b].id}`);
    for (const s of [...q, ...sim.leaving]) for (const [k, o] of Object.entries(sim.foot)) if (!over.has(k) && s.x > o[0] && s.x < o[2] && s.z > o[1] && s.z < o[3]) bad.add(`soul in ${k}`);
  }
  return { sim, bad: [...bad], strolled };
}

/** Where a floor spot lands on the screen, in room units: right, and up. */
const onScreen = ([x, z]: Pt): Pt => [x * Math.cos(0.27) - z * Math.sin(0.27), -(x * Math.sin(0.27) + z * Math.cos(0.27)) * Math.sin(0.7)];

for (const [id, load] of Object.entries(ROOMS)) describe(`room: ${id}`, () => {
  let room: Recipe, crew: string[];
  beforeAll(async () => { room = (await load()).default; crew = Object.keys(room.plan.posts); });

  it('has a post for everybody who works there', () => {
    const ev = id.replace(/^event-/, ''), staff = id.startsWith('event-') ? content.events.specials.find((e) => e.id === ev)?.staff ?? content.events.weekly!.staff : content.departments.find((d) => d.id === id)!.staff;
    expect(room.id).toBe(id);
    expect([...crew].sort()).toEqual(staff.map((s) => s.id).sort());
  });

  it('nobody stands in front of anybody else, and everybody is in the picture', () => {
    const all: [string, Pt][] = [...crew.map((c) => [c, room.plan.posts[c].at] as [string, Pt]), ...(room.plan.visit ?? []).map((p, i) => [`card ${i + 1}`, p] as [string, Pt])];
    const bad: string[] = [];
    all.forEach(([a, p], i) => {
      const [x, y] = onScreen(p);
      if (x < -1.5 || x > 9.6 || y < -6.9) bad.push(`${a} at the edge (${x.toFixed(1)}, ${y.toFixed(1)})`);
      for (const [b, o] of all.slice(0, i)) { const [u, v] = onScreen(o); if (Math.abs(x - u) < 1.6 && Math.abs(y - v) < 1.4) bad.push(`${a} over ${b}: ${Math.abs(x - u).toFixed(2)} across, ${Math.abs(y - v).toFixed(2)} up`); }
    });
    const [jx, jy] = onScreen(room.plan.queue.at(room.plan.queue.len).slice(0, 2) as Pt);
    for (const [a, p] of all) { const [x, y] = onScreen(p); if (Math.abs(x - jx) < 1.5 && Math.abs(y - jy) < 1.1) bad.push(`${a} at the judging spot`); }
    expect(bad).toEqual([]);
  });

  it.runIf(!id.startsWith('event-'))('an incident never hides anybody at work or in the line', () => {
    const { posts, queue, spots, cap, visit } = room.plan, bad: string[] = [];
    expect(spots).toHaveLength(SPOTS.length);
    // the middle of the body, a little over a unit up
    const body = (p: Pt): Pt => { const [x, y] = onScreen(p); return [x, y + 1.1]; };
    const all: [string, Pt][] = [...(visit ?? []).map((p) => ['a visitor', body(p)] as [string, Pt]), ...crew.map((c) => [c, body(posts[c].at)] as [string, Pt]), ...Array.from({ length: cap[3] }, (_, i) => [`soul ${i}`, body(queue.at(queue.len - (i ? 1.6 + (i - 1) * 1.4 : 0)).slice(0, 2) as Pt)] as [string, Pt])];
    // the icon is a good two units wide, so its middle keeps two away, and one and a bit from the edges
    spots!.forEach(([x, y, z], i) => { const [u, v] = onScreen([x, z]), h = v + y * Math.cos(0.7); if (u < -1.6 || u > 9.2) bad.push(`spot ${i} hangs over the edge`); for (const [n, [a, b]] of all) if (Math.hypot(u - a, h - b) < 2.2) bad.push(`spot ${i} on ${n}: ${Math.hypot(u - a, h - b).toFixed(2)}`); });
    expect(bad).toEqual([]);
  });

  it('nobody overlaps or walks through furniture, at any level, walking or not', () => {
    for (const level of [1, 2, 3] as OfficeLevel[]) {
      for (const some of [[], ...crew.map((c) => [c]), crew.slice(0, 2)]) expect(audit(room.plan, { level, crew: people(some) }, true, 12).bad, `level ${level} [${some}]`).toEqual([]);
      const full = { level, crew: people(crew), cards: CARDS, premium: 'cerberus', pet: 'folio' };
      expect(audit(room.plan, full, false, 60, () => false).bad, `level ${level} at their posts`).toEqual([]);
      const { bad, strolled, sim } = audit(room.plan, full, true, 120, () => true); // as if every walk were drawn already
      expect(bad, `level ${level} walking`).toEqual([]);
      expect(sim.served).toBeGreaterThan(3);
      expect([...strolled].sort(), 'everybody has a round to walk').toEqual([...crew].sort());
      expect(sim.souls.length).toBeGreaterThan(room.plan.cap[level] - 3);
    }
  }, 60_000);

  it('keeps whoever has no drawn walk at their post', () => {
    const sim = new Sim(room.plan, { level: 2, crew: people(crew) }, { walks: () => false });
    const at = JSON.stringify(sim.crew.map((w) => [w.x, w.z]));
    for (let i = 0; i < 3600; i++) sim.update();
    expect(JSON.stringify(sim.crew.map((w) => [w.x, w.z]))).toBe(at);
    expect(ANIMS.bev.walk).toBeUndefined(); // the day this fails, Bev starts her round by herself
  });

  it('hides nobody\'s face behind the stamp, its crane, the furniture or a colleague', () => {
    const ctx = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    for (const level of [1, 2, 3] as OfficeLevel[]) expect(coveredHeads(room, level).filter((c) => c.share > .04), `level ${level}`).toEqual([]); // 2 of 49 points: a hair, not a face
  }, 60_000);

  it('builds at every level, with a picture for every frame', () => {
    const ctx = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => undefined), set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const p = new Painter([null, null, null, null, null, null]);
    room.look.signs?.(p);
    const boxes = Object.entries(p.cells);
    boxes.forEach(([a, [x, y, w, h]], i) => {
      expect(x + w <= 1024 && y + h <= 1024, `${a} fits the sheet`).toBe(true);
      for (const [b, [u, v, q, r]] of boxes.slice(0, i)) expect(x < u + q && u < x + w && y < v + r && v < y + h, `${a} painted over ${b}`).toBe(false);
    });
    for (const level of [1, 2, 3] as OfficeLevel[]) for (const premium of [false, true]) {
      const foot = room.plan.layout({ level, crew }), k = new Kit(level, foot, depthFor(premium), () => true);
      room.look.build(k);
      for (const [cell] of k.signs) expect(p.cells[cell], `picture ${cell}`).toBeDefined();
      const g = k.b.geometry(), pos = g.attributes.position.array;
      expect(pos.every(Number.isFinite)).toBe(true);
      expect(pos.length / 3).toBeLessThan(130_000);
      const head = new Builder(); room.look.ram(head, level);
      for (const part of room.look.parts?.(level, new Sim(room.plan, { level, crew: people(crew) })) ?? []) part.build(new Builder());
    }
    vi.restoreAllMocks();
    expect(DEPTH).toBeLessThan(W);
  });
});

describe('office simulation', () => {
  it('an empty office waits for the player instead of judging by itself', () => {
    const { sim } = audit(plan, { level: 1, crew: [] }, false, 60);
    expect(sim.served).toBe(0);
    expect(sim.souls).toHaveLength(plan.cap[1]);
  });

  it('plays a burst of taps without falling behind, and keeps the golden one', () => {
    const sim = new Sim(plan, { level: 2, crew: people(['dave']) });
    let golden = 0, tapped = 0;
    const step = (n: number) => { for (let i = 0; i < n; i++) { sim.update(); for (const e of sim.ev) if (e.type === 'stamp' && e.tapped) { tapped++; if (e.golden) golden++; } sim.ev.length = 0; } };
    for (let i = 0; i < 40; i++) { sim.tap(i === 39); step(2); } // 30 taps a second, faster than anyone can judge
    step(90);
    expect(golden).toBe(1);
    expect(tapped).toBeGreaterThan(4);
    const after = tapped;
    step(60);
    expect(tapped).toBe(after); // caught up within a second and a half
  });

  it('puts the Now Serving face at the front of the line', () => {
    const sim = new Sim(plan, { level: 1, crew: [] }, { faces: ['m-01'] });
    sim.setFront('a-07');
    sim.update();
    expect(sim.souls[0].face).toBe('a-07');
    sim.tap();
    sim.setFront('f-02'); // the store turns the card at the moment of the tap
    sim.update();
    expect([sim.souls[0].face, sim.souls[1].face]).toEqual(['a-07', 'f-02']);
    for (let i = 0; i < 60; i++) sim.update();
    expect(sim.souls[0].face).toBe('f-02');
  });

  it('hiring, equipping and levelling up mid-shift keep the others where they are', () => {
    const sim = new Sim(plan, { level: 1, crew: people(['dave']) });
    for (let i = 0; i < 600; i++) sim.update();
    const dave = sim.crew[0];
    sim.ev.length = 0;
    sim.set({ level: 2, crew: people(STAFF), cards: CARDS, premium: 'cerberus', pet: 'pumpkat' });
    expect(sim.crew[0]).toBe(dave);
    expect(sim.walkers().map((w) => w.id)).toEqual([...STAFF, 'c-a', 'c-b', 'cerberus', 'pumpkat']);
    expect(sim.ev.some((e) => e.type === 'relayout' && e.levelUp)).toBe(true);
    sim.set({ level: 1, crew: [] }); // an Audit clears the staff
    for (let i = 0; i < 300; i++) sim.update();
    expect(sim.walkers()).toEqual([]);
  });

  it('keeps everyone still under reduced motion until the player stamps', () => {
    const sim = new Sim(plan, { level: 3, crew: people(STAFF), premium: 'cerberus', pet: 'folio' }, { still: true });
    const at = JSON.stringify(sim.walkers().map((w) => [w.x, w.z]));
    for (let i = 0; i < 1800; i++) sim.update();
    expect(JSON.stringify(sim.walkers().map((w) => [w.x, w.z]))).toBe(at);
    expect(sim.served).toBe(0);
    sim.tap();
    for (let i = 0; i < 60; i++) sim.update();
    expect(sim.served).toBe(1);
  });
});

describe('drawn clips, with any number of frames', () => {
  const elf = 'xm-elf';
  afterEach(() => { delete ANIMS[elf]; });

  it('event staff walk, laugh and work as soon as the manifest says they can', async () => {
    const room = (await ROOMS['event-christmas']()).default, state: SimState = { level: 2, crew: [elf, 'xm-nick'].map((id) => ({ id, art: id })) };
    const play = () => {
      const sim = new Sim(room.plan, state), seen = new Set<string>(); let longest = 0, now = 0;
      for (let i = 0; i < 90 / STEP; i++) {
        if (i % 40 === 0) sim.tap();
        sim.update();
        const w = sim.crew[0]; now = w.react ? now + STEP : 0; longest = Math.max(longest, now);
        for (const c of sim.crew) if (c.moving) seen.add(c.id);
      }
      return { seen: [...seen], longest };
    };
    expect(play().seen).toEqual([]);
    ANIMS[elf] = { work: 24, happy: 24, walk: 24 };
    const { seen, longest } = play();
    expect(seen).toEqual([elf]); // the others, without a drawn walk, never glide
    expect(longest).toBeGreaterThan(1.8); // 24 frames of laughing are not squeezed into half a second
  });

  it('keeps short reactions and barks as long as they were, whatever is drawn', () => {
    expect([reactTime('dave', 'happy'), reactTime('dave', 'true'), reactTime('folio', 'bark'), reactTime('v-einherjar', 'happy'), reactTime('ny-baby', 'true')]).toEqual([0.5, 0.95, 1.1, 0.5, 0.95]);
  });

  it('plays a long loop at 10 frames a second, everybody somewhere else in it, and a short one as before', () => {
    const at = (t: number) => [0, 1, 2, 3, 4].map((slot) => workFrame(24, 0, t, slot));
    for (let t = 0; t < 5; t += 0.05) { const f = at(t).sort((a, b) => a - b); f.forEach((x, i) => expect((f[(i + 1) % 5] - x + 24) % 24).toBeGreaterThanOrEqual(3)); }
    expect(new Set(Array.from({ length: 24 }, (_, i) => workFrame(24, 0, i / 10 + 0.01, 2))).size).toBe(24);
    expect(workFrame(8, 1, 99, 3)).toBe(5);
    expect(workFrame(0, 1, 1, 1)).toBe(0);
  });

  it('takes fewer frames of each clip when a full room would not fit the sheet', () => {
    const crew = ['t1', 't2', 't3', 't4', 't5'];
    expect(frameCap(['dave', 'seraphine', 'gary', 'auditor', 'bev', 'ferro', 'petra', 'cerberus', 'folio'])).toBe(24);
    expect(frameCap(['ny-baby', 'ny-resolution', 'ny-party', 'ny-firework', 'ny-time', 'bev', 'cerberus', 'folio'])).toBe(24);
    for (const id of crew) ANIMS[id] = { work: 24, happy: 24, true: 24, walk: 24 };
    expect(frameCap(crew)).toBe(16);
    for (const id of crew) delete ANIMS[id];
  });

  it('has every file the manifest promises', () => {
    for (const [id, clips] of Object.entries(ANIMS)) for (const [c, n] of Object.entries(clips)) for (let i = 0; i < n; i++) if (!existsSync(`public/art/anim/${id}/${c}_${i}.webp`)) expect.fail(`${id}/${c}_${i}`);
  });
});
