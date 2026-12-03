import { memo, useMemo, useState } from 'react';
import { useGame } from '../../store/game';
import { content } from '../../data';
import Decimal from 'break_infinity.js';
import { upgradeLevelsLeft, progressOf, isDone, dailyVoucherReward, AD_SKIP_VOUCHERS, DAILY_KC_MIN, DAILY_KC_SECONDS, type DailyProgressView } from '../../engine/dailies';
import { formatNumber } from '../../engine/format';
import { t } from '../../i18n';
import { KarmaIcon, VoucherIcon, SealIcon, EventVoucherIcon } from '../icons/Currency';
import type { DailyDef } from '../../engine/content';
import { Badge } from '../components/Badge';
import { ScreenHeader } from '../components/ScreenHeader';
import { AdButton } from '../components/AdButton';
import { InviteSheet } from '../overlays/InviteSheet';
import { AllianceCard } from '../components/AllianceCard';
import { CaseCard } from '../components/CaseCard';
import { DailyHub } from '../components/DailyHub';
import { PrizePopup } from './EventScreen';
import { LOGIN_REWARDS, loginClaimable } from '../../engine/login';
import { BEGINNER_DAYS, beginnerActive, beginnerDay, beginnerProgress, beginnerClaimable, type BeginnerReward, type BeginnerView } from '../../engine/retention';
import { findCard } from '../../engine/content';
import { Character } from '../characters/Character';
import { RARITY_LABEL } from '../components/CardTile';

function fillText(def: DailyDef): string {
  return def.text.replace('{n}', String(def.target));
}

function TaskRow({ taskId, view }: { taskId: string; view: DailyProgressView }) {
  const claimDaily = useGame((s) => s.claimDaily);
  const skipDaily = useGame((s) => s.skipDaily);
  // A primitive selector (a formatted string) so the tick loop only re-renders a row when the
  // reward it shows actually changes. Mirrors claimDaily() in engine/dailies.ts.
  const rewardKc = useGame((s) => formatNumber(Decimal.max(new Decimal(DAILY_KC_MIN), s.rates.kcPerSec.mul(DAILY_KC_SECONDS))));
  const def = content.dailies.find((d) => d.id === taskId);
  const task = view.dailies.tasks.find((t) => t.id === taskId);
  if (!def || !task) return null;

  const progress = progressOf(view, def);
  const done = isDone(view, def);
  const text = fillText(def);
  const pct = (Math.min(progress, def.target) / def.target) * 100;
  const rewardVouchers = dailyVoucherReward(view, taskId);
  // A task the player can no longer finish (every upgrade bought) is written off for free.
  const levelsLeft = useGame((s) => upgradeLevelsLeft(s.state, content));
  const writeOffDaily = useGame((s) => s.writeOffDaily);
  const unfinishable = def.kind === 'upgrades' && !done && levelsLeft < def.target - progress;

  return (
    <div className="card daily-row">
      <p>{text}</p>
      <div className="bar"><div className="bar-fill" style={{ width: pct + '%' }} /></div>
      <div className="daily-meta">
        <span className="mono sub">{progress}/{def.target}</span>
        {!task.claimed && (
          <span className="mono sub daily-reward">
            <span className="visually-hidden">{t('tasks.reward')}</span>
            <span className="amt">+{rewardVouchers} <VoucherIcon size={14} /><span className="visually-hidden">{t('tasks.vouchers')}</span></span>
            <span className="amt">+{rewardKc} <KarmaIcon size={14} /><span className="visually-hidden">{t('tasks.karmaCredits')}</span></span>
          </span>
        )}
      </div>
      <div className="modal-actions">
        {task.claimed ? (
          <span className="mono claimed-label">{t('tasks.claimed')}</span>
        ) : (
          <button className="btn btn-primary" aria-label={t('tasks.claimAria', { text })} disabled={!done} onClick={() => claimDaily(taskId)}>
            {t('tasks.claim')}
          </button>
        )}
        {view.dailies.skipTokens > 0 && !done && !task.claimed && (
          <button className="btn btn-ghost" aria-label={t('tasks.skipAria', { text })} onClick={() => skipDaily(taskId)}>
            {t('tasks.skip')}
          </button>
        )}
        {unfinishable && !task.claimed && (
          <button className="btn btn-ghost" aria-label={t('tasks.writeOffAria', { text })} onClick={() => writeOffDaily(taskId)}>
            {t('tasks.writeOff')}
          </button>
        )}
        {!done && !task.claimed && !unfinishable && (
          <AdButton placement="daily-skip" taskId={taskId} label={t('tasks.skipAdAria', { text })} text={t('tasks.skipAd', { n: AD_SKIP_VOUCHERS })} />
        )}
      </div>
    </div>
  );
}

/**
 * Eighty-odd badges that only ever change when an achievement unlocks. Memoised on the
 * unlocked-id set alone so the grid sits still through the ten-a-second tick loop.
 */
const AchievementGrid = memo(function AchievementGrid({ unlocked, expanded }: { unlocked: Set<string>; expanded: boolean }) {
  // Collapsed: the four most relevant — newest unlocked first, then the next to earn.
  const ordered = [...content.achievements.filter((a) => unlocked.has(a.id)).reverse(), ...content.achievements.filter((a) => !unlocked.has(a.id))];
  const shown = expanded ? content.achievements : ordered.slice(0, ACHIEVEMENTS_COLLAPSED);
  return (
    <div className="badge-grid">
      {shown.map((a) => {
        const isUnlocked = unlocked.has(a.id);
        return (
          <div key={a.id} className={'badge-tile' + (isUnlocked ? '' : ' locked')}>
            <Badge kind={a.badge} tier={a.tier} locked={!isUnlocked} />
            <span className="badge-name">{a.name}</span>
            <span className="sub badge-desc">{a.desc}</span>
          </div>
        );
      })}
    </div>
  );
});

const ACHIEVEMENTS_COLLAPSED = 4;

function BeginnerPrize({ reward }: { reward: BeginnerReward }) {
  if (reward.type === 'card') {
    const card = findCard(content, reward.card);
    return <span className="amt beginner-prize"><Character id="soul" art={card.id} mood="ok" size={22} /> {card.name} ({RARITY_LABEL[card.rarity]})</span>;
  }
  return <span className="amt beginner-prize">+{reward.amount} {reward.type === 'vouchers' ? <VoucherIcon size={14} /> : <SealIcon size={14} />}</span>;
}

/** Beginner Week: a new player's first seven days, one goal and one prize unlocking each day. */
function BeginnerWeek() {
  // Narrow slices, never the whole state: kc and souls change every tick and none of this reads them.
  const firstSeenWallClock = useGame((s) => s.state.firstSeenWallClock);
  const dailies = useGame((s) => s.state.dailies);
  const beginner = useGame((s) => s.state.beginner);
  const stats = useGame((s) => s.state.stats);
  const deptsUnlocked = useGame((s) => s.state.deptsUnlocked);
  const claim = useGame((s) => s.claimBeginner);
  const state: BeginnerView = { firstSeenWallClock, dailies, beginner, stats, deptsUnlocked };
  if (!beginnerActive(state)) return null;
  const today = beginnerDay(state);
  const next = BEGINNER_DAYS.find((d) => d.day === today + 1);
  return (
    <div className="card beginner" data-testid="beginner-week">
      <h3>{t('beginner.title')}</h3>
      <p className="sub">{t('beginner.note')}</p>
      {BEGINNER_DAYS.map((d) => {
        const done = state.beginner.claimed.includes(d.day);
        const locked = d.day > today;
        const progress = Math.min(d.target, beginnerProgress(state, d.goal));
        return (
          <div key={d.day} className={'beginner-row' + (done ? ' done' : '') + (locked ? ' locked' : '')}>
            <span className="mono beginner-day">{t('login.day', { n: d.day })}</span>
            <span className="beginner-goal">
              {locked ? t('beginner.locked') : t(`beginner.goal.${d.goal}`, { n: d.target.toLocaleString('en-US') })}
              {!locked && !done && <span className="mono sub"> {progress.toLocaleString('en-US')}/{d.target.toLocaleString('en-US')}</span>}
            </span>
            <BeginnerPrize reward={d.reward} />
            {done ? <span className="mono sub">{t('event.claimed')}</span>
              : locked ? <span className="mono sub" aria-label={t('beginner.locked')}>🔒</span>
              : <button className="btn btn-primary" disabled={!beginnerClaimable(state, d)} onClick={() => claim(d.day)}>{t('event.claim')}</button>}
          </div>
        );
      })}
      {next && <p className="beginner-tomorrow">{t('beginner.tomorrow')} <BeginnerPrize reward={next.reward} /></p>}
    </div>
  );
}

/** The 7-day check-in strip: one cell a day, collected here. */
export function CheckIn() {
  const login = useGame((s) => s.state.login);
  const ready = useGame((s) => loginClaimable(s.state));
  const claim = useGame((s) => s.claimLogin);
  return (
    <div className="card" data-testid="check-in">
      <h3>{t('login.title')}</h3>
      <div className="login-strip">
        {LOGIN_REWARDS.map((r, i) => {
          // Cells before `day` are this week's collected ones; the one at `day` is next.
          const cls = i < login.day ? ' done' : i === login.day && ready ? ' today' : '';
          return (
            <div key={i} className={'login-cell' + cls}>
              <span className="mono">{t('login.day', { n: i + 1 })}</span>
              {r.type === 'vouchers' ? <VoucherIcon size={18} /> : r.type === 'seals' ? <SealIcon size={18} /> : <EventVoucherIcon pool="weekly" size={18} />}
              <span className="mono amt">{r.amount}</span>
            </div>
          );
        })}
      </div>
      <div className="modal-actions">
        {ready
          ? <button className="btn btn-primary" onClick={claim}>{t('login.claim')}</button>
          : <span className="mono claimed-label">{t('login.comeBack')}</span>}
      </div>
    </div>
  );
}

export function TasksScreen({ onSettings }: { onSettings?: () => void }) {
  // Three narrow subscriptions rather than the whole GameState: a tick changes kc and souls
  // on every fire, and none of this screen depends on either.
  const dailies = useGame((s) => s.state.dailies);
  const stats = useGame((s) => s.state.stats);
  const achievements = useGame((s) => s.state.achievements);
  // Fourth narrow subscription: a flipped device clock freezes the rollover for the rest of
  // the session, and a player staring at yesterday's tasks deserves to know why.
  const clockSuspect = useGame((s) => s.clockSuspect);
  const unlocked = useMemo(() => new Set(achievements), [achievements]);
  const { streak, bestStreak, skipTokens, tasks } = dailies;
  const view: DailyProgressView = { dailies, stats };
  const total = content.achievements.length;
  const [expanded, setExpanded] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const referralAvailable = useGame((s) => s.referralInfo.available);

  return (
    <section className="screen tasks">
      <ScreenHeader title={t('tasks.title')} onSettings={onSettings} />
      <DailyHub />
      {referralAvailable && (
        <div className="card">
          <h3>{t('tasks.invite')}</h3>
          <p className="sub">{t('tasks.inviteDesc')}</p>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={() => setInviteOpen(true)}>{t('tasks.invite')}</button>
          </div>
        </div>
      )}
      <InviteSheet open={inviteOpen} onClose={() => setInviteOpen(false)} />
      <AllianceCard />
      <BeginnerWeek />
      <CheckIn />
      <PrizePopup title={t('login.prizeTitle')} />
      <CaseCard />
      <div className="card" data-coach="tasks">
        <h3>{t('tasks.daily')}</h3>
        <p className="sub">{t('tasks.streak', { streak, best: bestStreak })}</p>
        <p className="sub">{t('tasks.skipTokens', { n: skipTokens })}</p>
        <p className="sub">{t('tasks.skipNote')}</p>
        {clockSuspect && (
          <p className="sub warn" role="status">{t('tasks.clockSuspect')}</p>
        )}
      </div>
      {tasks.map((t) => <TaskRow key={t.id} taskId={t.id} view={view} />)}

      <div className="section-head">
        <h3>{t('tasks.achievements')}</h3>
        <span className="sub mono">{achievements.length} / {total}</span>
      </div>
      <AchievementGrid unlocked={unlocked} expanded={expanded} />
      <button className="btn btn-ghost badge-toggle" aria-expanded={expanded} onClick={() => setExpanded((e) => !e)}>
        {expanded ? t('tasks.showLess') : t('tasks.showAll', { n: total })}
      </button>
    </section>
  );
}
