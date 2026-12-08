import { rankOf, suitIndex } from './cards';
import type { Card } from './cards';

export enum HandValue {
  HighCard,
  Pair,
  TwoPair,
  Trips,
  Straight,
  Flush,
  FullHouse,
  Quads,
  StraightFlush,
}

export const HAND_NAMES = [
  'High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush',
  'Full house', 'Four of a kind', 'Straight flush',
] as const;

export interface PokerHand {
  readonly category: HandValue;
  readonly kickers: readonly number[];
  readonly best: readonly Card[];
  readonly key: number;
}

const CATEGORY_SHIFT = 20;
const FIRST_RANK_SHIFT = 16;
const ACE_LOW_STRAIGHT = 0b1000000001111;

const rankCounts = new Uint8Array(1 << 13);
for (let mask = 1; mask < rankCounts.length; mask += 1) {
  rankCounts[mask] = rankCounts[mask >>> 1] + (mask & 1);
}

function highestRank(mask: number): number {
  return 33 - Math.clz32(mask);
}

function rankBit(rank: number): number {
  return 1 << (rank - 2);
}

function straightHigh(mask: number): number {
  const runs = mask & (mask >>> 1) & (mask >>> 2) & (mask >>> 3) & (mask >>> 4);
  if (runs) return highestRank(runs) + 4;
  return (mask & ACE_LOW_STRAIGHT) === ACE_LOW_STRAIGHT ? 5 : 0;
}

function packRanks(mask: number, count: number): number {
  let packed = 0;
  for (let index = 0; index < count; index += 1) {
    const rank = highestRank(mask);
    packed |= rank << (FIRST_RANK_SHIFT - index * 4);
    mask ^= rankBit(rank);
  }
  return packed;
}

/** Ranks five to seven distinct cards. Category and kickers sort as a single number. */
export function pokerKey(cards: readonly Card[]): number {
  let ranks = 0;
  let pairs = 0;
  let trips = 0;
  let quads = 0;
  let hearts = 0;
  let diamonds = 0;
  let clubs = 0;
  let spades = 0;

  for (const card of cards) {
    const bit = rankBit(rankOf(card));
    quads |= trips & bit;
    trips |= pairs & bit;
    pairs |= ranks & bit;
    ranks |= bit;
    switch (suitIndex(card)) {
      case 0: hearts |= bit; break;
      case 1: diamonds |= bit; break;
      case 2: clubs |= bit; break;
      case 3: spades |= bit; break;
    }
  }

  // At most one suit can have five cards in a seven-card hand.
  const flush = (rankCounts[hearts] >= 5 && hearts)
    || (rankCounts[diamonds] >= 5 && diamonds)
    || (rankCounts[clubs] >= 5 && clubs)
    || (rankCounts[spades] >= 5 && spades) || 0;
  const straightFlush = flush ? straightHigh(flush) : 0;
  if (straightFlush) return (HandValue.StraightFlush << CATEGORY_SHIFT) | (straightFlush << FIRST_RANK_SHIFT);

  if (quads) {
    const rank = highestRank(quads);
    return (HandValue.Quads << CATEGORY_SHIFT) | (rank << FIRST_RANK_SHIFT)
      | (highestRank(ranks & ~quads) << 12);
  }

  const trip = trips ? highestRank(trips) : 0;
  const otherPairs = trip ? pairs & ~rankBit(trip) : pairs;
  if (trip && otherPairs) {
    return (HandValue.FullHouse << CATEGORY_SHIFT) | (trip << FIRST_RANK_SHIFT)
      | (highestRank(otherPairs) << 12);
  }
  if (flush) return (HandValue.Flush << CATEGORY_SHIFT) | packRanks(flush, 5);

  const straight = straightHigh(ranks);
  if (straight) return (HandValue.Straight << CATEGORY_SHIFT) | (straight << FIRST_RANK_SHIFT);
  if (trip) {
    return (HandValue.Trips << CATEGORY_SHIFT) | (trip << FIRST_RANK_SHIFT)
      | (packRanks(ranks & ~trips, 2) >>> 4);
  }
  if (pairs) {
    const highPair = highestRank(pairs);
    const lowerPairs = pairs & ~rankBit(highPair);
    if (lowerPairs) {
      const lowPair = highestRank(lowerPairs);
      const kicker = highestRank(ranks & ~rankBit(highPair) & ~rankBit(lowPair));
      return (HandValue.TwoPair << CATEGORY_SHIFT) | (highPair << FIRST_RANK_SHIFT)
        | (lowPair << 12) | (kicker << 8);
    }
    return (HandValue.Pair << CATEGORY_SHIFT) | (highPair << FIRST_RANK_SHIFT)
      | (packRanks(ranks & ~pairs, 3) >>> 4);
  }
  return packRanks(ranks, 5);
}

export function handValue(key: number): HandValue {
  return (key >>> CATEGORY_SHIFT) as HandValue;
}

function bestRanks(category: HandValue, kickers: readonly number[]): readonly number[] {
  const [first, second, third] = kickers;
  switch (category) {
    case HandValue.Pair: return [first, ...kickers];
    case HandValue.TwoPair: return [first, first, second, second, third];
    case HandValue.Trips: return [first, first, ...kickers];
    case HandValue.FullHouse: return [first, first, first, second, second];
    case HandValue.Quads: return [first, first, first, ...kickers];
    case HandValue.Straight:
    case HandValue.StraightFlush:
      return first === 5 ? [5, 4, 3, 2, 14] : [first, first - 1, first - 2, first - 3, first - 4];
    default: return kickers;
  }
}

export function evaluatePoker(cards: readonly Card[]): PokerHand {
  const key = pokerKey(cards);
  const category = handValue(key);
  const kickers = [];
  for (let shift = FIRST_RANK_SHIFT; shift >= 0; shift -= 4) {
    const rank = (key >>> shift) & 15;
    if (rank) kickers.push(rank);
  }

  let available = [...cards];
  if (category === HandValue.Flush || category === HandValue.StraightFlush) {
    for (let suit = 0; suit < 4; suit += 1) {
      const suited = cards.filter((card) => suitIndex(card) === suit);
      if (suited.length >= 5) {
        available = suited;
        break;
      }
    }
  }
  const best = bestRanks(category, kickers).map((rank) => {
    const index = available.findIndex((card) => rankOf(card) === rank);
    return available.splice(index, 1)[0];
  });
  return { category, kickers, best, key };
}
