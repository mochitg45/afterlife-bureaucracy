import type { CSSProperties } from 'react';
import type { CardDef } from '../../engine/content';
import { Character } from '../characters/Character';
import { dupesForNextStar, MAX_STARS } from '../../engine/gacha';
import { t } from '../../i18n';

/** Short names for the event a card came from, shown as a tag on the tile. */
const EVENT_LABEL: Record<string, string> = {
  halloween: t('card.event.halloween'), christmas: t('card.event.christmas'), newyear: t('card.event.newyear'), valentine: t('card.event.valentine'), easter: t('card.event.easter'), summer: t('card.event.summer'),
};
import { Stars } from './Stars';

/** Shared with PersonnelScreen's Odds card so the two never drift apart. */
export const RARITY_LABEL: Record<CardDef['rarity'], string> = {
  temp: t('card.rarity.temp'),
  fulltime: t('card.rarity.fulltime'),
  senior: t('card.rarity.senior'),
  executive: t('card.rarity.executive'),
};

/** A small stable hash of the card id, so a badge always hangs at the same tilt and pin colour. */
function idHash(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h;
}

export interface CardTileProps {
  card: CardDef;
  /** Star rank to display when owned; ignored otherwise. */
  stars: number;
  owned: boolean;
  equipped?: boolean;
  onClick?: () => void;
  /** Shards banked toward the next star; omitted or at ★5, no progress line shows. */
  shards?: number;
  /** Portrait size in px; the 10-pull grid shrinks it so ten cards fit one phone screen. */
  size?: number;
  /** Promoted at ★5: a gold frame. */
  promoted?: boolean;
}

/** A single personnel card: portrait, name, rarity and (if owned) star rank. Unowned cards show
 * the blank "soul" silhouette instead of the card's own character, since the player hasn't met them yet. */
export function CardTile({ card, stars, owned, equipped = false, onClick, shards, size = 48, promoted = false }: CardTileProps) {
  const classes = ['tile', `rarity-${card.rarity}`, owned ? 'owned' : 'locked'];
  if (equipped) classes.push('equipped');
  if (promoted) classes.push('promoted');
  const h = idHash(card.id);
  // Badge pinned to the corkboard: tilt -3..+3 degrees and one of four pin colours, per card id.
  const style = { '--tilt': `${((h % 7) - 3) * 0.9}deg`, '--pin': `var(--pin-${h % 4})` } as CSSProperties;
  return (
    <button type="button" className={classes.join(' ')} style={style} onClick={onClick} aria-label={`${card.name}, ${card.title}`}>
      {equipped && <span className="tile-eq" aria-hidden="true">✓</span>}
      <Character id={owned ? card.character : 'soul'} art={owned ? card.id : undefined} mood="ok" size={size} />
      <span className="tile-name">{card.name}</span>
      <span className="tile-rarity sub">{RARITY_LABEL[card.rarity]}</span>
      {card.event && <span className="tile-event mono">{EVENT_LABEL[card.event] ?? t('card.event.weekly')}</span>}
      <Stars stars={owned ? stars : 0} className="tile-stars" />
      {owned && shards !== undefined && stars < MAX_STARS && stars >= 1 && (
        <span className="tile-shards sub">{shards}/{dupesForNextStar(card.rarity, stars)}</span>
      )}
    </button>
  );
}
