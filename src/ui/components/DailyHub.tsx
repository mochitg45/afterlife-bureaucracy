import { useEffect, useState, type CSSProperties } from 'react';
import { t } from '../../i18n';
import { useGame } from '../../store/game';
import { formatNumber } from '../../engine/format';
import { allianceWeek } from '../../engine/alliance';
import {
  AD_CHEST_TIERS, RIVALRY_MIN_STAMPS, adChestToday, chestClaimable, chestTier, paperAdUsed, paperAllowed, paperPicks, paperToday,
  rivalryWinner, type PaperKind, type Side,
} from '../../engine/extras';
import { pickRivalry, type Totals } from '../../platform/rivalry';
import { VoucherIcon } from '../icons/Currency';
import { AdButton } from './AdButton';
import './DailyHub.css';

const art = (p: string) => `${import.meta.env.BASE_URL}art/${p}.webp`;
/** One newsprint photo per headline (index = paper.headline.N). */
const PAPER_ART = ['story/in-queue', 'chars/dave', 'ui/place-hell', 'chars/seraphine', 'ui/place-limbo', 'ui/rush-form-red', 'souls/a-02', 'chars/gary-break'];
const COUPON_ART: Record<PaperKind, string> = { vouchers: 'perks/requisition', treats: 'ui/br-pets', souls: 'depts/icons/intake', boost: 'perks/overtime' };
const TEAM_ART: Record<Side, string> = { heaven: 'chars/seraphine', hell: 'chars/gary' };

function useNow(ms: number): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(id); }, [ms]);
  return now;
}

/** The Daily Departed: a headline and three bonuses; one pick, a second after a rewarded ad. */
export function PaperCard() {
  const now = useNow(30_000);
  const paper = useGame((s) => s.state.paper);
  const entitlements = useGame((s) => s.state.entitlements);
  const pick = useGame((s) => s.pickPaper);
  const [got, setGot] = useState('');
  const [fresh, setFresh] = useState<PaperKind | null>(null);
  const ed = paperToday(now);
  const state = { paper, entitlements };
  const picks = paperPicks(state, now);
  const left = paperAllowed(state, now) - picks.length;
  return (
    <section className="card dh-paper" data-coach="paper">
      <header className="dh-mast">
        <span className="dh-mast-name">{t('paper.name')}</span>
        <span className="dh-mast-date mono"><i aria-hidden="true">✦</i>{new Date(now).toLocaleDateString()}<i aria-hidden="true">✦</i></span>
      </header>
      <div className="dh-story">
        <img className="dh-photo" src={art(PAPER_ART[ed.headline] ?? PAPER_ART[0])} alt="" draggable={false} />
        <h3 className="dh-headline">{t(`paper.headline.${ed.headline}`)}</h3>
        <span className="dh-columns" aria-hidden="true" />
      </div>
      {/* With the second-pick ad still on offer, the ad button below says what is left; no 'all set' yet. */}
      {(left > 0 || !(!paperAdUsed(state, now) && paperAllowed(state, now) < 2)) && <p className="dh-status">{left > 0 ? t('paper.pick', { n: left }) : t('paper.done')}</p>}
      <div className="dh-options">
        {ed.options.map((k: PaperKind) => {
          const taken = picks.includes(k);
          return (
            <button key={k} type="button" className={'dh-option' + (taken ? ' taken' : '') + (fresh === k ? ' fresh' : '')} disabled={taken || left <= 0}
              onClick={() => { const r = pick(k); if (r) { setFresh(k); setGot(t(`paper.got.${k}`, { souls: formatNumber(r.souls) })); } }}>
              <img src={art(COUPON_ART[k])} alt="" draggable={false} />
              <strong>{t(`paper.opt.${k}`)}</strong>
              <span className="sub">{t(`paper.optSub.${k}`)}</span>
              {taken && <span className="dh-taken" aria-hidden="true">{t('event.claimed')}</span>}
            </button>
          );
        })}
      </div>
      {!paperAdUsed(state, now) && paperAllowed(state, now) < 2 && picks.length > 0 && <AdButton placement="paper-extra" label={t('paper.ad')} />}
      {got && <p className="dh-got" role="status">{got}</p>}
    </section>
  );
}

/** Heaven vs Hell Week: pick a side, every office stamp pushes its shared bar. */
export function RivalryCard() {
  const now = useNow(60_000);
  const rivalry = useGame((s) => s.state.rivalry);
  const choose = useGame((s) => s.chooseSide);
  const claim = useGame((s) => s.claimRivalry);
  const [totals, setTotals] = useState<Totals | null>(null);
  const [past, setPast] = useState<Totals | null>(null);
  const [paid, setPaid] = useState<number | null>(null);
  const week = allianceWeek(now);
  const current = rivalry.week === week;
  const side = current ? rivalry.side : '';
  const stamps = current ? rivalry.stamps : 0;
  const svc = pickRivalry();
  useEffect(() => { let live = true; void svc.totals(week).then((x) => { if (live) setTotals(x); }); return () => { live = false; }; }, [week, side]);
  // A finished week only moves into pending on the next stamp; read it straight away here.
  const rolled = !current && rivalry.side && rivalry.stamps > 0 && rivalry.week ? { week: rivalry.week, side: rivalry.side, stamps: rivalry.stamps } : null;
  const pending = rivalry.pending && rivalry.pending.week < week ? rivalry.pending : rolled;
  useEffect(() => { if (!pending) return; let live = true; void svc.totals(pending.week).then((x) => { if (live) setPast(x); }); return () => { live = false; }; }, [pending?.week]);
  const h = (totals?.heaven ?? 0) + (side === 'heaven' ? stamps : 0);
  const d = (totals?.hell ?? 0) + (side === 'hell' ? stamps : 0);
  const share = h + d > 0 ? (h / (h + d)) * 100 : 50;
  const doubling = rivalry.doubleUntil > now && current;
  const lead = h > d ? 'heaven' : d > h ? 'hell' : 'even';
  return (
    <section className={'card dh-rivalry lead-' + lead + (side ? ' joined side-' + side : '') + (doubling ? ' doubling' : '')} data-coach="rivalry"
      style={{ '--rv-bg': `url(${art('ui/rivalry-bg')})` } as CSSProperties}>
      <div className="dh-rv-head"><strong>{t('rivalry.title')}</strong><span className="sub">{t('rivalry.sub')}</span></div>
      <div className="dh-tug">
        <img className="dh-tug-seal" src={art('depts/icons/heaven')} alt="" draggable={false} />
        <div className="dh-bar" role="img" aria-label={t('rivalry.aria', { heaven: Math.round(share), hell: 100 - Math.round(share) })}>
          <span className="dh-heaven" style={{ width: `${share}%` }}><b className="mono">{formatNumber(h)}</b></span>
          <span className="dh-hell"><b className="mono">{formatNumber(d)}</b></span>
          <i className="dh-knot" style={{ left: `${Math.min(90, Math.max(10, share))}%` }} aria-hidden="true" />
        </div>
        <img className="dh-tug-seal" src={art('depts/icons/hell')} alt="" draggable={false} />
      </div>
      {!svc.available() && <p className="sub dh-rv-note">{t('rivalry.offline')}</p>}
      {side ? (
        <div className={'dh-badge dh-badge-' + side} role="status">
          <img src={art(TEAM_ART[side as Side])} alt="" draggable={false} />
          <span>{t('rivalry.yours', { side: t(`rivalry.side.${side}`), n: stamps })}</span>
          {doubling && <em className="dh-x2">{t('rivalry.doubling')}</em>}
        </div>
      ) : (
        <div className="dh-sides">
          {(['heaven', 'hell'] as Side[]).map((s) => (
            <button key={s} type="button" className={'dh-team dh-side-' + s} onClick={() => choose(s)}>
              <img src={art(TEAM_ART[s])} alt="" draggable={false} />
              <span>{t('rivalry.join', { side: t(`rivalry.side.${s}`) })}</span>
            </button>
          ))}
        </div>
      )}
      {side && <AdButton placement="rivalry-double" label={t('rivalry.ad')} />}
      {pending && past && paid === null && (
        <button type="button" className="btn btn-primary dh-claim" onClick={() => setPaid(claim(rivalryWinner(past.heaven, past.hell)))}>
          {t('rivalry.claim', { side: t(`rivalry.side.${rivalryWinner(past.heaven, past.hell) === 'tie' ? 'tie' : rivalryWinner(past.heaven, past.hell)}`) })}
        </button>
      )}
      {paid !== null && <p className="dh-got" role="status">{paid > 0 ? t('rivalry.paid', { n: paid }) : t('rivalry.tooFew', { n: RIVALRY_MIN_STAMPS })}</p>}
    </section>
  );
}

/** Today's ad chest: every rewarded ad fills it; tiers open at 3, 6 and 10. */
export function AdChestCard() {
  const now = useNow(30_000);
  const chest = useGame((s) => s.state.adChest);
  const entitlements = useGame((s) => s.state.entitlements);
  const open = useGame((s) => s.openChest);
  const [got, setGot] = useState('');
  const [burst, setBurst] = useState(-1);
  const c = adChestToday({ adChest: chest }, now);
  const ready = chestClaimable({ adChest: chest }, now);
  const top = AD_CHEST_TIERS[AD_CHEST_TIERS.length - 1].ads;
  return (
    <section className={'card dh-chest' + (ready.length ? ' ready' : '') + (burst >= 0 ? ' opened' : '')}>
      <div className="dh-lid">
        <strong>{t('chest.title')}</strong>
        <span className="sub">{t('chest.sub', { n: c.ads })}</span>
        <i className="dh-lock" aria-hidden="true" />
      </div>
      <div className="dh-chest-body">
        <div className="dh-track">
          <span className="dh-rail"><span className="dh-fill" style={{ width: `${Math.min(100, (c.ads / top) * 100)}%` }} /></span>
          {AD_CHEST_TIERS.map((tier, i) => {
            const pay = chestTier({ entitlements }, i, now);
            const state = c.opened.includes(i) ? ' done' : ready.includes(i) ? ' ready' : '';
            return (
              <button key={i} type="button" className={'dh-tier' + state + (burst === i ? ' burst' : '')}
                style={{ left: `${(tier.ads / top) * 100}%` }} disabled={!ready.includes(i)}
                onClick={() => { const tier = chestTier({ entitlements }, i, Date.now()); if (open(i)) { setBurst(i); setGot(t('chest.got', { v: tier.vouchers, t: tier.treats })); } }}
                aria-label={t('chest.tier', { ads: tier.ads, v: pay.vouchers, t: pay.treats })}>
                <span className="dh-tier-seal"><img src={art('perks/box')} alt="" draggable={false} /><b className="mono">{tier.ads}</b></span>
                <span className="dh-tier-pay mono" aria-hidden="true">
                  <span>+{pay.vouchers}<VoucherIcon size={13} /></span>
                  <span>+{pay.treats}<img src={art('ui/br-pets')} alt="" /></span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="sub">{t('chest.rewards')}</p>
        {got && <p className="dh-got dh-paid" role="status">{got}</p>}
      </div>
    </section>
  );
}

export function DailyHub() {
  return (<><PaperCard /><RivalryCard /><AdChestCard /></>);
}
