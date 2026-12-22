import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useGame } from '../../store/game';
import { createInitialState, type GameState } from '../../engine/state';
import { computeRates } from '../../engine/economy';
import { content } from '../../data';
import { StampButton } from '../components/StampButton';
import { pickTip } from '../overlays/Tips';
import { office3d } from './office';
import type { ViewOpts } from './view';

/** jsdom has no WebGL, so the scene itself is a stand-in; what is tested is when it is used and what it is told. */
const h = vi.hoisted(() => ({ fail: false, views: [] as { opts: ViewOpts; stamp: ReturnType<typeof vi.fn>; setState: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn> }[] }));
vi.mock('./view', () => ({
  OfficeView: {
    create: async (_c: HTMLCanvasElement, opts: ViewOpts) => {
      if (h.fail) throw new Error('no context');
      const v = { opts, stamp: vi.fn(), setState: vi.fn(async () => {}), setFront: vi.fn(), hold: vi.fn(), poke: vi.fn(), pick: () => 'stamp', dispose: vi.fn(), spot: () => null };
      h.views.push(v);
      return v;
    },
  },
}));

const save = (patch: Partial<GameState>) => ({ ...createInitialState({ wall: 0, mono: 0 }, content), ...patch });
function seed(patch: Partial<GameState> = {}) {
  const state = save(patch);
  useGame.setState({ state, rates: computeRates(state, content, 0), ready: true, lastCosmic: null });
}
const status = () => screen.getByTestId('stamp-scene').dataset.office;
const canvas = () => document.querySelector('canvas.office3d');
const clicks = () => useGame.getState().state.stats.clicks;
const stampPays = () => {
  const before = clicks();
  for (let i = 0; i < 3; i++) fireEvent.pointerDown(screen.getByRole('button', { name: /stamp/i }));
  expect(clicks()).toBe(before + 3);
};
const live = () => waitFor(() => expect(status()).toBe('live'));

beforeEach(() => {
  h.fail = false; h.views.length = 0;
  Object.assign(office3d, { live: null, strikes: 0, seen: {} });
  vi.stubGlobal('WebGL2RenderingContext', class {});
  document.elementFromPoint = () => canvas();
  HTMLCanvasElement.prototype.getBoundingClientRect = () => new DOMRect(0, 10, 300, 300); // on screen; jsdom lays nothing out
});
afterEach(() => { vi.unstubAllGlobals(); });

describe('Intake 3D office', () => {
  it('draws every department in its own 3D room, and lets go of the last one', async () => {
    const depts = ['intake', 'heaven', 'hell', 'limbo', 'reincarnation', 'valhalla'] as const;
    seed({ activeDept: 'intake' });
    render(<StampButton />);
    await live();
    for (const [i, dept] of depts.entries()) {
      if (i) act(() => seed({ activeDept: dept }));
      await waitFor(() => expect(h.views).toHaveLength(i + 1));
      await live();
      expect(h.views[i].opts.recipe.id).toBe(dept);
      if (i) expect(h.views[i - 1].dispose).toHaveBeenCalledTimes(1);
    }
    expect(document.querySelectorAll('canvas')).toHaveLength(1);
  });

  it('shows the scene each stamp the store paid, and never pays by itself', async () => {
    seed({ activeDept: 'intake' });
    render(<StampButton />);
    await live();
    stampPays();
    expect(h.views[0].stamp).toHaveBeenCalledTimes(3);
    const { state } = useGame.getState();
    act(() => h.views[0].opts.onIdleStamp());
    expect(useGame.getState().state).toBe(state);
    // a tap on the soul under the press is a stamp like any other
    fireEvent.click(canvas()!);
    expect(clicks()).toBe(state.stats.clicks + 1);
  });

  it.each([
    ['WebGL is missing', () => { vi.stubGlobal('WebGL2RenderingContext', undefined); }],
    ['the scene fails to start', () => { h.fail = true; }],
  ])('keeps the flat office and a paying stamp when %s', async (_why, breakIt) => {
    breakIt();
    seed({ activeDept: 'intake' });
    render(<StampButton />);
    stampPays();
    await waitFor(() => expect(status()).toBe('off'));
    expect(canvas()).toBeNull();
    expect(document.querySelector('.flat-office')).not.toBeNull();
    expect(screen.getByTestId('stamp-scene').style.backgroundImage).toContain('art/depts/intake.webp');
    stampPays();
  });

  it('goes flat for good when the phone is too slow', async () => {
    seed({ activeDept: 'intake' });
    const { unmount } = render(<StampButton />);
    await live();
    act(() => h.views[0].opts.onLost('slow'));
    expect(status()).toBe('off');
    expect(h.views[0].dispose).toHaveBeenCalled();
    stampPays();
    unmount();
    render(<StampButton />);
    expect(status()).toBe('off');
  });

  it('comes back after the app lost its context in the background', async () => {
    seed({ activeDept: 'intake' });
    render(<StampButton />);
    await live();
    const now = performance.now();
    vi.spyOn(performance, 'now').mockReturnValue(now + 60_000);
    act(() => h.views[0].opts.onLost('context'));
    expect(status()).toBe('loading');
    stampPays();
    vi.restoreAllMocks();
    await live();
    expect(h.views).toHaveLength(2);
    // lost again at once: this phone cannot hold it
    act(() => h.views[1].opts.onLost('context'));
    expect(status()).toBe('off');
    stampPays();
  });

  it('keeps a promotion earned on another tab until the room is seen', async () => {
    seed({ activeDept: 'intake', staff: { dave: 24 } });
    const first = render(<StampButton />);
    await live();
    expect(h.views[0].opts.state).toMatchObject({ level: 1, crew: [{ id: 'dave', art: 'dave' }] });
    first.unmount();
    act(() => seed({ activeDept: 'intake', staff: { dave: 25 } }));
    render(<StampButton />);
    await live();
    expect(h.views[1].opts.state.level).toBe(1);
    expect(await screen.findByRole('status')).toHaveTextContent('Promoted');
    expect(h.views[1].setState).toHaveBeenLastCalledWith(expect.objectContaining({ level: 2 }));
    // an audit empties the office: back to the first room, no fanfare
    act(() => seed({ activeDept: 'intake', staff: {} }));
    expect(h.views[1].setState).toHaveBeenLastCalledWith(expect.objectContaining({ level: 1, crew: [] }));
  });

  it('teaches the new office only while the 3D one is up', () => {
    const state = save({ activeDept: 'intake' });
    const others = content.onboarding.tips.map((t) => t.id).filter((id) => id !== 'office-3d');
    state.onboarding = { memosSeen: true, trainingStep: 3, tipsSeen: others };
    const tip = (office: boolean, dept: GameState['activeDept'] = 'intake') => pickTip({ ...state, activeDept: dept }, content, { tab: 'office', offlineClosed: true, office3d: office });
    expect(tip(true)?.id).toBe('office-3d');
    expect(tip(true)?.text).toMatch(/25.*120/);
    expect(tip(false)).toBeNull();
    expect(tip(true, 'hell')?.id).toBe('office-3d');
  });
});
