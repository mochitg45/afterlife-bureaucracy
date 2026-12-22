import { describe, expect, it } from 'vitest';
import { intakeCrew, intakeHired, LEVEL_AT, officeLevel, type OfficeLevel } from './office';
import { FpsGuard, QUALITY } from './quality';
import { QUEUE_CAP, Sim, STEP, type SimState } from './sim';

const STAFF = ['dave', 'seraphine', 'gary', 'auditor'];
const CARDS = [{ id: 'c-a', art: 'ferro', rarity: 'senior' }, { id: 'c-b', art: 'bev', rarity: 'executive' }];

describe('office level', () => {
  it('grows at the hiring thresholds and starts at 1 with nobody hired', () => {
    expect([0, 1, LEVEL_AT[2] - 1].map(officeLevel)).toEqual([1, 1, 1]);
    expect([LEVEL_AT[2], LEVEL_AT[3] - 1].map(officeLevel)).toEqual([2, 2]);
    expect([LEVEL_AT[3], 9999].map(officeLevel)).toEqual([3, 3]);
  });
  it('counts Intake staff only', () => {
    expect(intakeHired({ dave: 20, gary: 4, 'h-cherub': 500 })).toBe(24);
    expect(intakeCrew({ gary: 1, dave: 2, seraphine: 0, 'd-imp': 9 })).toEqual(['dave', 'gary']);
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
function audit(state: SimState, tapping: boolean, seconds: number) {
  const sim = new Sim(state, { seed: state.level * 100 + state.crew.length });
  const bad = new Set<string>();
  const min = { soul: 9, staff: 9, wall: 9 };
  for (let i = 0; i < seconds / STEP; i++) {
    if (tapping && sim.t % 20 < 10 && i % 10 === 0) sim.tap(i % 200 === 0); // six taps a second, ten seconds on, ten off
    sim.update();
    sim.ev.length = 0;
    if (i % 3) continue;
    const q = sim.souls;
    for (let a = 1; a < q.length; a++) for (let b = 0; b < a; b++) {
      const d = Math.hypot(q[a].x - q[b].x, q[a].z - q[b].z);
      min.soul = Math.min(min.soul, d);
      if (d < 0.9) bad.add('souls overlap');
    }
    for (const w of sim.walkers()) {
      if (!Number.isFinite(w.x + w.z)) bad.add(`${w.id} lost`);
      for (const [k, o] of Object.entries(sim.foot)) {
        if (w.kind === 'card' && k.startsWith('card')) continue;
        const d = Math.hypot(Math.max(o[0] - w.x, 0, w.x - o[2]), Math.max(o[1] - w.z, 0, w.z - o[3]));
        min.wall = Math.min(min.wall, d);
        if (d < 0.2) bad.add(`${w.id} in ${k}`);
      }
    }
    const people = [...sim.crew, ...sim.cards];
    for (let a = 1; a < people.length; a++) for (let b = 0; b < a; b++) {
      const d = Math.hypot(people[a].x - people[b].x, people[a].z - people[b].z);
      min.staff = Math.min(min.staff, d);
      if (d < 0.9) bad.add(`${people[a].id} on ${people[b].id}`);
    }
    for (const s of [...q, ...sim.leaving]) for (const [k, o] of Object.entries(sim.foot)) {
      if (k !== 'stairs' && k !== 'pit' && s.x > o[0] && s.x < o[2] && s.z > o[1] && s.z < o[3]) bad.add(`soul in ${k}`);
    }
  }
  return { sim, bad: [...bad], min };
}

describe('office simulation', () => {
  // every level with nobody, each single hire, and the crew filling up; then full with cards, Cerberus and a pet
  const crews = [[], ...STAFF.map((s) => [s]), STAFF.slice(0, 2), STAFF.slice(0, 3), STAFF];
  for (const level of [1, 2, 3] as OfficeLevel[]) {
    it(`level ${level}: nobody overlaps or walks through furniture`, () => {
      for (const crew of crews) for (const tapping of [false, true]) {
        for (const extra of crew.length === 4 ? [{}, { cards: CARDS, premium: 'cerberus', pet: 'folio' }] : [{}]) {
          const { bad, sim } = audit({ level, crew, ...extra }, tapping, crew.length === 4 ? 90 : 45);
          expect(bad, `level ${level} [${crew}] tapping=${tapping}`).toEqual([]);
          if (tapping || crew.length) expect(sim.served).toBeGreaterThan(3);
        }
      }
    }, 30_000);
  }

  it('an empty office waits for the player instead of judging by itself', () => {
    const { sim } = audit({ level: 1, crew: [] }, false, 60);
    expect(sim.served).toBe(0);
    expect(sim.souls).toHaveLength(QUEUE_CAP[1]);
  });

  it('plays a burst of taps without falling behind, and keeps the golden one', () => {
    const sim = new Sim({ level: 2, crew: ['dave'] });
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
    const sim = new Sim({ level: 1, crew: [] }, { faces: ['m-01'] });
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
    const sim = new Sim({ level: 1, crew: ['dave'] });
    for (let i = 0; i < 600; i++) sim.update();
    const dave = sim.crew[0];
    sim.ev.length = 0;
    sim.set({ level: 2, crew: STAFF, cards: CARDS, premium: 'cerberus', pet: 'pumpkat' });
    expect(sim.crew[0]).toBe(dave);
    expect(sim.walkers().map((w) => w.id)).toEqual([...STAFF, 'c-a', 'c-b', 'cerberus', 'pumpkat']);
    expect(sim.ev.some((e) => e.type === 'relayout' && e.levelUp)).toBe(true);
    sim.set({ level: 1, crew: [] }); // an Audit clears the staff
    for (let i = 0; i < 300; i++) sim.update();
    expect(sim.walkers()).toEqual([]);
  });

  it('keeps everyone still under reduced motion until the player stamps', () => {
    const sim = new Sim({ level: 3, crew: STAFF, premium: 'cerberus', pet: 'folio' }, { still: true });
    const at = JSON.stringify(sim.walkers().map((w) => [w.x, w.z]));
    for (let i = 0; i < 1800; i++) sim.update();
    expect(JSON.stringify(sim.walkers().map((w) => [w.x, w.z]))).toBe(at);
    expect(sim.served).toBe(0);
    sim.tap();
    for (let i = 0; i < 60; i++) sim.update();
    expect(sim.served).toBe(1);
  });
});
