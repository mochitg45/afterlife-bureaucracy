import type { CSSProperties } from 'react';
import { memo, useCallback, useMemo, useRef, useState } from 'react';
import { useGame } from '../../store/game';
import { content } from '../../data';
import { findCard } from '../../engine/content';
import type { CardDef, Rarity } from '../../engine/content';
import { PITY_SENIOR, PITY_EXECUTIVE, PULL_COST, TEN_PULL_COST, ODDS, EXCHANGE_COST, EXCHANGE_CHANCE, equipSlots, keptCard } from '../../engine/gacha';
import { CardTile, RARITY_LABEL } from '../components/CardTile';
import { ScreenHeader } from '../components/ScreenHeader';
import { AdButton } from '../components/AdButton';
import { CardSheet } from '../overlays/CardSheet';
import { PremiumPanel } from '../components/PremiumPanel';
import { SetsPanel } from '../components/SetsPanel';
import { VoucherIcon } from '../icons/Currency';
import { t } from '../../i18n';
import './PersonnelScreen.css';

const RARITY_ORDER: Rarity[] = ['temp', 'fulltime', 'senior', 'executive'];

/** ODDS is a fraction (0.245); the odds card needs "24.5%" without float noise (0.245 * 100 !== 24.5 exactly). */
function pct(value: number): string {
  const tenths = Math.round(value * 1000) / 10;
  return (Number.isInteger(tenths) ? tenths.toString() : tenths.toFixed(1)) + '%';
}

/** The regular roster. Event cards live on their event's page and leave when it ends. */
const BASE_CARDS = content.cards.filter((c) => !c.event);
/** Event executives join the roster once won (they're kept), but stay hidden until then. */
const EVENT_EXECS = content.cards.filter((c) => c.event && keptCard(c));

/**
 * A grid of cards, which changes only when one is drawn, equipped or unequipped. Memoised
 * so the grid is not rebuilt by the tick loop behind it.
 */
const Collection = memo(function Collection({
  list,
  cards,
  cardShards,
  equipped,
  promoted,
  onCardClick,
}: {
  list: CardDef[];
  cards: Record<string, number>;
  cardShards: Record<string, number>;
  equipped: string[];
  promoted: string[];
  onCardClick: (cardId: string) => void;
}) {
  return (
    <div className="tile-grid" data-coach="collection">
      {list.map((card) => {
        const owned = card.id in cards;
        return (
          <CardTile
            key={card.id}
            card={card}
            stars={cards[card.id] ?? 0}
            owned={owned}
            equipped={equipped.includes(card.id)}
            promoted={promoted.includes(card.id)}
            onClick={owned ? () => onCardClick(card.id) : undefined}
            shards={cardShards[card.id] ?? 0}
          />
        );
      })}
    </div>
  );
});

export function PersonnelScreen({ onSettings }: { onSettings?: () => void }) {
  // Narrow subscriptions rather than the whole GameState: kc and souls move on every tick and
  // nothing on this screen reads them.
  const vouchers = useGame((s) => s.state.vouchers);
  const pity = useGame((s) => s.state.pity);
  const cards = useGame((s) => s.state.cards);
  const cardShards = useGame((s) => s.state.cardShards);
  const equipped = useGame((s) => s.state.equipped);
  const promoted = useGame((s) => s.state.promoted);
  const perks = useGame((s) => s.state.perks);
  const pull = useGame((s) => s.pull);
  const unequip = useGame((s) => s.unequip);
  const [sheetCardId, setSheetCardId] = useState<string | null>(null);
  const [tab, setTab] = useState<'cards' | 'sets' | 'premium'>('cards');
  const oddsRef = useRef<HTMLDivElement>(null);

  const slots = equipSlots({ perks }, content);
  // Event executives are always listed (locked until won during their event, tagged with it),
  // so players can see what each event's executive is worth chasing.
  const roster = useMemo(() => [...BASE_CARDS, ...EVENT_EXECS], []);

  // Stable across ticks so the memoised Collection below is not invalidated by a new closure.
  const onCollectionClick = useCallback((cardId: string) => setSheetCardId(cardId), []);

  return (
    <section className="screen personnel" style={{ '--personnel-bg': `url(${import.meta.env.BASE_URL}art/ui/personnel-bg.webp)` } as CSSProperties}>
      <ScreenHeader title={t('personnel.title')} onSettings={onSettings} />
      <header className="req-window">
        <div className="req-sign label">{t('personnel.vouchers')}</div>
        <div className="req-balance mono amt" role="img" aria-label={t('personnel.vouchersAria', { n: vouchers })}>
          <span className="req-stack" aria-hidden="true" />
          {vouchers} <VoucherIcon size={24} />
        </div>
        <div className="req-gauges">
          <div className="req-gauge">
            <p className="sub">{t('personnel.seniorIn', { n: PITY_SENIOR - pity.senior })}</p>
            <div className="req-meter" aria-hidden="true"><span style={{ width: `${Math.min(100, (pity.senior / PITY_SENIOR) * 100)}%` }} /></div>
          </div>
          <div className="req-gauge">
            <p className="sub">{t('personnel.execIn', { n: PITY_EXECUTIVE - pity.executive })}</p>
            <div className="req-meter exec" aria-hidden="true"><span style={{ width: `${Math.min(100, (pity.executive / PITY_EXECUTIVE) * 100)}%` }} /></div>
          </div>
        </div>
        <div className="req-forms" data-coach="pull">
          <button className="req-form" disabled={vouchers < PULL_COST} onClick={() => pull(1)} aria-label={t('personnel.drawOne', { cost: PULL_COST })}>
            <span className="req-count mono" aria-hidden="true">×1</span>
            <span className="amt req-cost">{PULL_COST} <VoucherIcon /></span>
          </button>
          <button className="req-form req-form-primary" disabled={vouchers < TEN_PULL_COST} onClick={() => pull(10)} aria-label={t('personnel.drawTen', { cost: TEN_PULL_COST })}>
            <span className="req-count mono" aria-hidden="true">×10</span>
            <span className="amt req-cost">{TEN_PULL_COST} <VoucherIcon /></span>
          </button>
        </div>
        <div className="req-extras">
          <AdButton placement="free-pull" label={t('personnel.freePull')} />
          <button
            className="btn btn-ghost"
            aria-label={t('personnel.seeOdds')}
            onClick={() => oddsRef.current?.scrollIntoView?.({ behavior: 'smooth' })}
          >
            {t('personnel.seeOdds')}
          </button>
        </div>
      </header>

      <div className="personnel-tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'cards'} className={'personnel-tab' + (tab === 'cards' ? ' active' : '')} onClick={() => setTab('cards')}>{t('premium.tabCards')}</button>
        <button role="tab" aria-selected={tab === 'sets'} className={'personnel-tab' + (tab === 'sets' ? ' active' : '')} onClick={() => setTab('sets')}>{t('set.tab')}</button>
        <button role="tab" aria-selected={tab === 'premium'} className={'personnel-tab premium' + (tab === 'premium' ? ' active' : '')} onClick={() => setTab('premium')}>★ {t('premium.tab')}</button>
      </div>

      {tab === 'premium' ? <PremiumPanel /> : tab === 'sets' ? <SetsPanel /> : <>
      <div className="section-head"><h3 className="nameplate">{t('personnel.equipped')}</h3></div>
      <div className="tile-grid desk-row" data-coach="equipped">
        {Array.from({ length: slots }, (_, i) => equipped[i]).map((cardId, i) =>
          cardId ? (
            <CardTile
              key={cardId}
              card={findCard(content, cardId)}
              stars={cards[cardId] ?? 1}
              owned
              equipped
              onClick={() => unequip(cardId)}
              shards={cardShards[cardId] ?? 0}
            />
          ) : (
            <div key={`empty-${i}`} className="tile empty sub desk-empty">{t('personnel.emptySlot')}</div>
          ),
        )}
      </div>

      <div className="section-head">
        <h3 className="nameplate">{t('personnel.collection')}</h3>
      </div>
      <div className="corkboard">
        <Collection list={roster} cards={cards} cardShards={cardShards} equipped={equipped} promoted={promoted} onCardClick={onCollectionClick} />
      </div>

      </>}

      {sheetCardId && <CardSheet cardId={sheetCardId} onClose={() => setSheetCardId(null)} />}

      <div className="card odds" ref={oddsRef} hidden={tab !== 'cards'}>
        <h3>{t('personnel.odds')}</h3>
        {RARITY_ORDER.map((r) => (
          <div key={r} className="odds-row">
            <span>{RARITY_LABEL[r]}</span>
            <span className="mono">{pct(ODDS[r])}</span>
          </div>
        ))}
        <p className="sub">{t('personnel.pitySenior', { n: PITY_SENIOR })}</p>
        <p className="sub">{t('personnel.pityExec', { n: PITY_EXECUTIVE })}</p>
        <h3>{t('personnel.exchange')}</h3>
        <p className="sub">{t('personnel.exchangeDesc', { n: EXCHANGE_COST })}</p>
        {(['temp', 'fulltime', 'senior'] as const).map((r) => (
          <div key={r} className="odds-row">
            <span>{t('personnel.exchangeRow', { from: RARITY_LABEL[r], to: RARITY_LABEL[RARITY_ORDER[RARITY_ORDER.indexOf(r) + 1]] })}</span>
            <span className="mono">{pct(EXCHANGE_CHANCE[r])}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
