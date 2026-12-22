import { useState } from 'react';
import { useGame } from '../../store/game';
import type { GameState } from '../../engine/state';
import { formatNumber } from '../../engine/format';
import { t } from '../../i18n';
import { LivingOffice } from './LivingOffice';
import { Office3D, useOffice3d } from '../office3d/Office3D';
import { deptOffice, roomFor } from '../office3d/office';
import { soulCard } from './soulFace';
import { OfficeIncidents } from './OfficeIncidents';
import { emitStamp } from '../stampEvents';
import { useCombo, ComboLabel } from '../hooks/useCombo';
import * as haptics from '../../platform/haptics';
import './StampFx.css';

interface Float { id: number; x: number; text: string; golden?: boolean }
interface Ink { id: number; x: number; y: number; rot: number }
interface Spark { id: number; dx: number; dy: number }

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const faceId = (line: string) => /([a-z]-\d\d)\.webp$/.exec(soulCard(line).faces[0] ?? '')?.[1] ?? null;
const DEPT_ART = new Set(['intake', 'heaven', 'hell', 'reincarnation', 'limbo', 'valhalla']);

function deptSceneUrl(deptId: GameState['activeDept']) {
  const file = DEPT_ART.has(deptId) ? deptId : 'intake';
  return `${import.meta.env.BASE_URL}art/depts/${file}.webp`;
}

/** Shrinks a line of the seal until it sits inside the dashed ring: "PROCESSED" is short, "ดำเนินการแล้ว" is not. */
const RING = 67;
function fitRing(el: SVGTextElement | null) {
  if (!el) return;
  const fit = () => {
    el.style.fontSize = '';
    const w = el.getComputedTextLength?.() ?? 0; // no text metrics in tests
    if (w > RING) el.style.fontSize = `${(parseFloat(el.getAttribute('font-size')!) * RING) / w}px`;
  };
  fit();
  void document.fonts?.ready.then(fit); // the first seal is drawn before its typeface has loaded
}

/**
 * The stamp's seal, without the button around it. The title screen shows the same seal as
 * artwork, so the drawing lives here once and the button is one of its two callers.
 */
export function StampSeal({ className, size = 120 }: { className?: string; size?: number }) {
  return (
    <svg className={className} viewBox="0 0 120 120" width={size} height={size} aria-hidden="true">
      <circle cx="60" cy="60" r="54" fill="var(--red)" stroke="var(--ink)" strokeWidth="4" />
      <circle cx="60" cy="60" r="42" fill="none" stroke="var(--surface)" strokeWidth="3" strokeDasharray="6 5" />
      <text ref={fitRing} x="60" y="56" textAnchor="middle" fill="var(--surface)" fontFamily="var(--font-display)" fontSize="18">{t('stamp.processed')}</text>
      <text ref={fitRing} x="60" y="76" textAnchor="middle" fill="var(--surface)" fontFamily="var(--font-mono)" fontSize="12">{t('stamp.form')}</text>
    </svg>
  );
}

/**
 * Ambient motion per department scene: each glow sits on a light painted in that scene
 * ([left %, top %, size %]) and dims and brightens on its own beat; `beam` adds Heaven's
 * window shaft. Positions were read off the 768px art.
 */
type SceneFx = { kind: 'dust' | 'sparkle' | 'ember'; glows: [number, number, number][]; beam?: boolean };
const SCENE_FX: Record<string, SceneFx> = {
  // three pendant bulbs
  intake: { kind: 'dust', glows: [[23, 20, 22], [51, 24.5, 22], [90, 29, 22]] },
  // window, then the three ring lamps
  heaven: { kind: 'sparkle', beam: true, glows: [[73, 15, 34], [23, 18, 18], [51, 27, 18], [91, 33, 18]] },
  // three lanterns, the furnace mouth, the four wall grilles
  hell: { kind: 'ember', glows: [[23, 20, 20], [51, 24, 20], [90, 29, 20], [27, 33, 26], [9, 8, 14], [34, 8, 14], [56, 8, 14], [94, 8.5, 14]] },
  reincarnation: { kind: 'sparkle', glows: [] },
  limbo: { kind: 'dust', glows: [] },
  valhalla: { kind: 'ember', glows: [] },
};
/** [left %, delay s, duration s], fixed so re-renders keep the same particles. */
const PARTICLES: [number, number, number][] = [
  [8, 0, 7], [19, 2.4, 8.5], [31, 1.1, 6.5], [44, 3.6, 9], [57, 0.6, 7.5], [66, 4.2, 8],
  [74, 1.8, 6.8], [83, 3, 9.5], [92, 0.3, 7.2], [38, 5, 8.2],
];

export function StampButton() {
  const stamp = useGame((s) => s.stamp);
  const rotateQueue = useGame((s) => s.rotateQueue);
  const clickPower = useGame((s) => s.rates.clickPower);
  const activeDept = useGame((s) => s.state.activeDept);
  const [floats, setFloats] = useState<Float[]>([]);
  const [pressed, setPressed] = useState(false);
  const [goldFlash, setGoldFlash] = useState(false);
  const [inks, setInks] = useState<Ink[]>([]);
  const [sparks, setSparks] = useState<Spark[]>([]);
  const { combo, hit } = useCombo();
  // Every department is a 3D room; whenever 3D is unavailable it keeps the painting.
  const office = useOffice3d(roomFor(activeDept));
  const front = useGame((s) => faceId(s.queueLine));
  const corner = office.status !== 'off';

  const onStamp = () => {
    const now = performance.now();
    const n = hit(!reducedMotion());
    const { golden } = stamp(n);
    rotateQueue();
    emitStamp({ golden, combo: n });
    if (golden) haptics.heavy(); else haptics.tap();
    setPressed(true);
    setTimeout(() => setPressed(false), 90);
    const id = now + Math.random();
    const paid = formatNumber(golden ? clickPower.mul(10) : clickPower);
    const f = { id, x: corner ? 3 + Math.random() * 12 : 30 + Math.random() * 40, text: golden ? `+${paid} ${t('stamp.golden')}` : '+' + paid, golden };
    setFloats((cur) => [...cur.slice(-6), f]);
    setTimeout(() => setFloats((cur) => cur.filter((x) => x.id !== id)), golden ? 1100 : 700);
    if (reducedMotion()) return;
    // ink impression on a ring around the stamp, never under it; in the 3D office, on the blotter beside the seal
    const ang = Math.random() * Math.PI * 2;
    const r = 34 + Math.random() * 10;
    const at = corner ? { x: 44 + Math.random() * 50, y: 20 + Math.random() * 60 } : { x: 50 + Math.cos(ang) * r, y: 50 + Math.sin(ang) * r };
    setInks((cur) => [...cur.slice(-7), { id, ...at, rot: Math.random() * 360 }]);
    if (golden) {
      setGoldFlash(true);
      setTimeout(() => setGoldFlash(false), 450);
      const burst = Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2 + Math.random() * 0.4;
        const d = 110 + Math.random() * 60;
        return { id: id + i / 100, dx: Math.cos(a) * d, dy: Math.sin(a) * d };
      });
      setSparks((cur) => [...cur, ...burst]);
      setTimeout(() => setSparks((cur) => cur.filter((x) => !burst.includes(x))), 900);
    }
  };

  const fx = SCENE_FX[activeDept] ?? SCENE_FX.intake;
  const inkMarks = inks.map((k) => <span key={k.id} className="ink-mark" style={{ left: `${k.x}%`, top: `${k.y}%`, transform: `translate(-50%, -50%) rotate(${k.rot}deg)` }} />);
  return (
    <div className="stamp-wrap">
      <div className={'stamp-scene' + (corner ? ' corner' : '')} data-testid="stamp-scene" data-office={office.status} style={{ backgroundImage: `url(${deptSceneUrl(activeDept)})` }}>
        {office.status !== 'live' && (
          <div className="flat-office">
            <div className={'scene-fx scene-' + fx.kind} aria-hidden="true">
              {fx.beam && <span className="fx-beam" />}
              {fx.glows.map(([x, y, size], i) => <span key={'g' + i} className="fx-lamp" style={{ left: `${x}%`, top: `${y}%`, width: `${size}%`, animationDelay: `${i * -1.3}s` }} />)}
              {PARTICLES.map(([x, delay, dur], i) => <span key={'p' + i} className="fx-dot" style={{ left: `${x}%`, animationDelay: `${delay}s`, animationDuration: `${dur}s` }} />)}
            </div>
            <LivingOffice dept={activeDept} />
          </div>
        )}
        {corner && <Office3D key={office.room} office={{ ...office, room: office.room! }} who={(s) => deptOffice(s, activeDept)} front={front} onIdleStamp={rotateQueue} onStamp={onStamp} />}
        <OfficeIncidents spot={office.status === 'live' ? office.spot : undefined} />
        {corner && <div className="blotter" aria-hidden="true">{inkMarks}</div>}
        <div className="stamp-fx" aria-hidden="true">
          {!corner && inkMarks}
          {sparks.map((p) => <span key={p.id} className="gold-spark" style={{ '--dx': p.dx + 'px', '--dy': p.dy + 'px' } as React.CSSProperties} />)}
          <ComboLabel combo={combo} />
        </div>
        {floats.map((f) => <span key={f.id} className={'float mono' + (f.golden ? ' gold' : '')} style={{ left: f.x + '%' }}>{f.text}</span>)}
        <button className={'stamp' + (pressed ? ' pressed' : '') + (goldFlash ? ' golden-flash' : '')} onPointerDown={onStamp} aria-label={t('stamp.aria')} data-coach="stamp">
          <StampSeal />
        </button>
        <div className="mono sub stamp-scene-pill">{t('stamp.perStamp', { amount: formatNumber(clickPower) })}</div>
      </div>
    </div>
  );
}
