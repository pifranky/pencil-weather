import { suitOf } from './cards';
import type { Card, Pocket } from './cards';
import type { Panel, Player } from './map';
import { evaluatePoker, handValue } from './poker';
import type { PokerHand } from './poker';

export interface LandscapePoints {
  readonly terrain: number;
  readonly river: number;
  readonly hearth: number;
  readonly frost: number;
  readonly total: number;
}

export interface WeatherScore {
  readonly poker: PokerHand;
  readonly landscape: LandscapePoints;
  readonly total: number;
  readonly key: number;
}

export function landscapePoints(hand: Pocket, panel: Panel, player: Player): LandscapePoints {
  const first = suitOf(hand[0]);
  const second = suitOf(hand[1]);
  const terrain = Number(first === panel.terrain) + Number(second === panel.terrain);
  const river = panel.river ? Number(first === 'spades') + Number(second === 'spades') : 0;
  const hearth = Number(panel.hearth && panel.owner === player);
  const points = terrain + river + hearth;
  const frost = panel.frost && points > 0 ? -points : 0;
  return { terrain, river, hearth, frost, total: points + frost };
}

/** Weather Score sorts first, with ordinary poker breaking an exact score tie. */
export function weatherKey(poker: number, landscape: number): number {
  return ((handValue(poker) + landscape) << 24) + poker;
}

export function scoreHand(hand: Pocket, sky: readonly Card[], panel: Panel, player: Player): WeatherScore {
  const poker = evaluatePoker([...hand, ...sky]);
  const landscape = landscapePoints(hand, panel, player);
  return { poker, landscape, total: poker.category + landscape.total, key: weatherKey(poker.key, landscape.total) };
}
