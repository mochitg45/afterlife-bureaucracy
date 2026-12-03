import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { useGame } from '../../store/game';
import { formatNumber } from '../../engine/format';
import { allianceWeek } from '../../engine/alliance';
import {
  AD_CHEST_TIERS, RIVALRY_MIN_STAMPS, adChestToday, chestClaimable, chestTier, paperAdUsed, paperAllowed, paperPicks, paperToday,
  rivalryWinner, type PaperKind, type Side,
} from '../../engine/extras';
import { pickRivalry, type Totals } from '../../platform/rivalry';
import { AdButton } from './AdButton';
import './DailyHub.css';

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
  const ed = paperToday(now);
  const state = { paper, entitlements };
  const picks = paperPicks(state, now);
  const left = paperAllowed(state, now) - picks.length;
  return (
    <section className="card dh-paper" data-coach="paper">
      <div className="dh-mast"><span>{t('paper.name')}</span><span className="mono">{new Date(now).toLocaleDateString()}</span></div>
      <h3 className="dh-headline">{t(`paper.headline.${ed.headline}`)}</h3>
      {/* With the second-pick ad still on offer, the ad button below says what is left; no 'all set' yet. */}
      {(left > 0 || !(!paperAdUsed(state, now) && paperAllowed(state, now) < 2)) && <p className="sub">{left > 0 ? t('paper.pick', { n: left }) : t('paper.done')}</p>}
      <div className="dh-options">
        {ed.options.map((k: PaperKind) => {
          const taken = picks.includes(k);
          return (
            <button key={k} type="button" className={'dh-option' + (taken ? ' taken' : '')} disabled={taken || left <= 0}
              onClick={() => { const r = pick(k); if (r) setGot(t(`paper.got.${k}`, { souls: formatNumber(r.souls) })); }}>
              <strong>{t(`paper.opt.${k}`)}</strong>
              <span className="sub">{t(`paper.optSub.${k}`)}</span>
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
  return (
    <section className="card dh-rivalry" data-coach="rivalry">
      <div className="dh-rv-head"><strong>{t('rivalry.title')}</strong><span className="sub">{t('rivalry.sub')}</span></div>
      <div className="dh-bar" role="img" aria-label={t('rivalry.aria', { heaven: Math.round(share), hell: 100 - Math.round(share) })}>
        <span className="dh-heaven" style={{ width: `${share}%` }}>{formatNumber(h)}</span>
        <span className="dh-hell">{formatNumber(d)}</span>
      </div>
      {!svc.available() && <p className="sub">{t('rivalry.offline')}</p>}
      {side ? (
        <p className="sub">{t('rivalry.yours', { side: t(`rivalry.side.${side}`), n: stamps })}{doubling ? ' · ' + t('rivalry.doubling') : ''}</p>
      ) : (
        <div className="dh-sides">
          {(['heaven', 'hell'] as Side[]).map((s) => (
            <button key={s} type="button" className={'btn dh-side-' + s} onClick={() => choose(s)}>{t('rivalry.join', { side: t(`rivalry.side.${s}`) })}</button>
          ))}
        </div>
      )}
      {side && <AdButton placement="rivalry-double" label={t('rivalry.ad')} />}
      {pending && past && paid === null && (
        <button type="button" className="btn btn-primary" onClick={() => setPaid(claim(rivalryWinner(past.heaven, past.hell)))}>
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
  const c = adChestToday({ adChest: chest }, now);
  const ready = chestClaimable({ adChest: chest }, now);
  const top = AD_CHEST_TIERS[AD_CHEST_TIERS.length - 1].ads;
  return (
    <section className="card dh-chest">
      <div className="dh-rv-head"><strong>{t('chest.title')}</strong><span className="sub">{t('chest.sub', { n: c.ads })}</span></div>
      <div className="dh-track">
        <span className="dh-fill" style={{ width: `${Math.min(100, (c.ads / top) * 100)}%` }} />
        {AD_CHEST_TIERS.map((tier, i) => (
          <button key={i} type="button" className={'dh-tier' + (c.opened.includes(i) ? ' opened' : ready.includes(i) ? ' ready' : '')}
            style={{ left: `${(tier.ads / top) * 100}%` }} disabled={!ready.includes(i)} onClick={() => { const tier = chestTier({ entitlements }, i, Date.now()); if (open(i)) setGot(t('chest.got', { v: tier.vouchers, t: tier.treats })); }}
            aria-label={t('chest.tier', { ads: tier.ads, v: chestTier({ entitlements }, i, now).vouchers, t: chestTier({ entitlements }, i, now).treats })}>
            {tier.ads}
          </button>
        ))}
      </div>
      <p className="sub">{t('chest.rewards')}</p>
      {got && <p className="dh-got" role="status">{got}</p>}
    </section>
  );
}

export function DailyHub() {
  return (<><PaperCard /><RivalryCard /><AdChestCard /></>);
}
