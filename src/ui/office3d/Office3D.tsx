import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGame } from '../../store/game';
import type { GameState } from '../../engine/state';
import { premiumOnDuty, petOnDuty } from '../../engine/premium';
import { t } from '../../i18n';
import { onStamp as onStampEvent } from '../stampEvents';
import { visitingCards } from '../components/LivingOffice';
import { MAX_STRIKES, office3d, office3dSupported, type OfficeState } from './office';
import { ROOMS } from './rooms';
import type { OfficeView } from './view';
import './Office3D.css';

/** `off`: the flat office, centre seal. `loading`: the flat office behind the new layout. `live`: the 3D room. */
export type Office3dStatus = 'off' | 'loading' | 'live';
export interface Office3dHandle {
  status: Office3dStatus;
  room: string | null;
  /** Bumped to try again with a fresh canvas. */
  attempt: number;
  live(): void;
  /** Back to the flat office. `retry` puts up a fresh canvas at once; without it this counts against 3D for the app run. */
  fail(retry: boolean): void;
  /** Where the i-th incident goes in this room, in percent; null while the painting is up. */
  spot(i: number): [number, number] | null;
  view: React.MutableRefObject<OfficeView | null>;
}

/** `room` null: this place has no 3D room, so the painting stays. */
export function useOffice3d(room: string | null): Office3dHandle {
  const [status, setStatus] = useState<Office3dStatus>(() => (office3dSupported() ? 'loading' : 'off'));
  const [attempt, setAttempt] = useState(0);
  const view = useRef<OfficeView | null>(null);
  // Another room starts over from its painting.
  const [was, setWas] = useState(room);
  if (was !== room) { setWas(room); setStatus(office3dSupported() ? 'loading' : 'off'); }
  const live = useCallback(() => setStatus('live'), []);
  const fail = useCallback((retry: boolean) => {
    if (!retry) office3d.strikes++;
    setStatus(retry ? 'loading' : 'off');
    if (retry) setAttempt((n) => n + 1);
  }, []);
  const now = room ? (was === room ? status : 'loading') : 'off';
  const spot = useCallback((i: number) => view.current?.spot(i) ?? null, []);
  return { status: now, room, attempt, live, fail, spot, view };
}

/** A context lost sooner than this after coming up is a phone that cannot hold one, not an app that was in the background. */
const STABLE_MS = 10_000;
const visible = () => new Promise<void>((ok) => {
  if (!document.hidden) { ok(); return; }
  const on = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', on); ok(); } };
  document.addEventListener('visibilitychange', on);
});
const LEVEL_KEYS = { 2: 'office3d.level2', 3: 'office3d.level3' } as const;
const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * A living office. It only shows what the store has already done: it never pays, and a tap on the
 * soul under the big stamp goes through the same `onStamp` as the seal.
 */
export function Office3D({ office, who, front = null, onIdleStamp, onStamp }: {
  office: Office3dHandle & { room: string };
  /** Level and crew, from the save; anything else here wins over who is equipped or on duty. */
  who: (s: GameState) => Pick<OfficeState, 'level' | 'crew'> & Partial<OfficeState>;
  /** The face of whoever is served next, when the game says so. */
  front?: string | null;
  /** The crew judged a soul by themselves: nothing is paid. */
  onIdleStamp?: () => void;
  onStamp: () => void;
}) {
  const { status, room, attempt, live, fail, view } = office;
  const canvas = useRef<HTMLCanvasElement>(null);
  // As a string, so the tick loop re-renders this only when somebody is hired, equipped or sent on duty.
  const key = useGame((s) => JSON.stringify({ cards: visitingCards(s.state.equipped), premium: premiumOnDuty(s.state)?.id, pet: petOnDuty(s.state)?.id, ...who(s.state) } satisfies OfficeState));
  const state = useMemo(() => JSON.parse(key) as OfficeState, [key]);
  // The furniture the player has seen. Hiring happens on another tab, so a promotion waits here until the room is in view.
  const [level, setLevel] = useState(() => (office3d.seen[room] ??= state.level));
  if (state.level < level) setLevel(office3d.seen[room] = state.level); // an audit sends the staff home
  const seen = useMemo<OfficeState>(() => ({ ...state, level: Math.min(level, state.level) as OfficeState['level'] }), [state, level]);
  const now = useRef({ state: seen, front });
  now.current = { state: seen, front };
  const idle = useRef(onIdleStamp);
  idle.current = onIdleStamp;

  useEffect(() => {
    let gone = false, mine: OfficeView | null = null, since = 0;
    // three.js and the scene are their own chunk: nothing is downloaded or parsed until an office is on screen; each room's recipe is one more small chunk.
    void visible().then(() => Promise.all([import('./view'), ROOMS[room]()])).then(([{ OfficeView }, { default: recipe }]) => gone || !canvas.current ? null : OfficeView.create(canvas.current, {
      ...now.current, recipe, reduced: reducedMotion(),
      onIdleStamp: () => idle.current?.(),
      onLost: (why) => {
        if (gone) return;
        if (why === 'slow') office3d.strikes = MAX_STRIKES; // it will not get faster: flat for the rest of this run
        fail(why === 'context' && performance.now() - since > STABLE_MS);
      },
    })).then((v) => {
      if (!v) return;
      if (gone) { v.dispose(); return; }
      mine = view.current = v;
      since = performance.now();
      // whatever changed while the art was loading
      void v.setState(now.current.state); v.setFront(now.current.front);
      office3d.live = room;
      live();
    }).catch(() => { if (!gone) fail(false); });
    return () => { gone = true; if (office3d.live === room) office3d.live = null; if (view.current === mine) view.current = null; mine?.dispose(); };
  }, [room, attempt, live, fail, view]);

  const [grown, setGrown] = useState<{ level: 2 | 3; key: number } | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => { void view.current?.setState(seen); }, [seen, view]);
  useEffect(() => {
    if (!inView || state.level <= level) return;
    setLevel(office3d.seen[room] = state.level);
    setGrown({ level: state.level as 2 | 3, key: Date.now() });
  }, [inView, state.level, level, room]);
  useEffect(() => {
    if (!grown) return;
    const timer = setTimeout(() => setGrown(null), 2600);
    return () => clearTimeout(timer);
  }, [grown]);
  useEffect(() => { view.current?.setFront(front); }, [front, view]);
  useEffect(() => onStampEvent((e) => view.current?.stamp(e.golden)), [view]);

  // No frames while nobody can see them: app in the background, scrolled away, or under a dialog.
  useEffect(() => {
    const el = canvas.current;
    if (status !== 'live' || !el) return;
    const hidden = () => view.current?.hold('hidden', document.hidden);
    const covered = () => {
      const r = el.getBoundingClientRect(), scene = el.closest('.stamp-scene');
      const spots = [[0.5, 0.2], [0.5, 0.5], [0.2, 0.4], [0.8, 0.6]].map(([x, y]) => [r.left + r.width * x, r.top + r.height * y]).filter(([, y]) => y > 0 && y < innerHeight);
      const open = spots.some(([x, y]) => scene?.contains(document.elementFromPoint(x, y)));
      view.current?.hold('covered', !open);
      setInView(open && !document.hidden);
    };
    hidden(); covered();
    document.addEventListener('visibilitychange', hidden);
    const timer = setInterval(covered, 400);
    return () => { document.removeEventListener('visibilitychange', hidden); clearInterval(timer); setInView(false); };
  }, [status, attempt, view]);

  const onTap = (e: React.MouseEvent) => {
    const v = view.current, r = e.currentTarget.getBoundingClientRect(), hit = v?.pick(e.clientX - r.left, e.clientY - r.top);
    if (hit === 'stamp') onStamp(); else if (hit) v?.poke(hit);
  };

  return (
    <>
      <canvas key={attempt} ref={canvas} className="office3d" data-live={status === 'live' || undefined} aria-hidden="true" onClick={onTap} />
      {grown && <div key={grown.key} className="office3d-grown" role="status">{t(LEVEL_KEYS[grown.level])}</div>}
    </>
  );
}
