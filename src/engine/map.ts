import { PANEL_RANKS, SUITS, suitOf } from './cards';
import type { Card, PanelRank, Suit } from './cards';

export const PLAYERS = ['north', 'south'] as const;
export type Player = (typeof PLAYERS)[number];
export type Seats<T> = Readonly<Record<Player, T>>;

export const PLAYER_NAMES: Seats<string> = { north: 'North', south: 'South' };
export const TERRAINS: Record<Suit, string> = {
  hearts: 'Meadow',
  diamonds: 'Hills',
  clubs: 'Forest',
  spades: 'Marsh',
};

export interface Panel {
  readonly rank: PanelRank;
  readonly terrain: Suit;
  readonly owner: Player | null;
  readonly home: boolean;
  readonly river: boolean;
  readonly fog: boolean;
  readonly frost: boolean;
  readonly hearth: boolean;
}

export function otherPlayer(player: Player): Player {
  return player === 'north' ? 'south' : 'north';
}

export function dealTerrain(deck: readonly Card[]): readonly Panel[] | null {
  const terrains = deck.slice(0, PANEL_RANKS.length).map(suitOf);
  if (SUITS.some((suit) => terrains.filter((terrain) => terrain === suit).length > 5)) return null;
  return PANEL_RANKS.map((rank, index) => ({
    rank, terrain: terrains[index], owner: null, home: false,
    river: false, fog: false, frost: false, hearth: false,
  }));
}

export function homesFor(player: Player): readonly PanelRank[] {
  return player === 'north' ? PANEL_RANKS.slice(0, 4) : PANEL_RANKS.slice(8);
}

export function panelAt(panels: readonly Panel[], rank: PanelRank): Panel {
  return panels[rank - 2];
}

export function changePanel(panels: readonly Panel[], rank: PanelRank, change: Partial<Omit<Panel, 'rank'>>): readonly Panel[] {
  return panels.map((panel) => panel.rank === rank ? { ...panel, ...change } : panel);
}

export function adjacentRanks(rank: PanelRank): readonly PanelRank[] {
  const index = rank - 2;
  const row = Math.floor(index / 4);
  const col = index % 4;
  return PANEL_RANKS.filter((candidate) => {
    const otherIndex = candidate - 2;
    return Math.abs(row - Math.floor(otherIndex / 4)) + Math.abs(col - (otherIndex % 4)) === 1;
  });
}

export function panelCount(panels: readonly Panel[], player: Player): number {
  return panels.filter((panel) => panel.owner === player).length;
}
