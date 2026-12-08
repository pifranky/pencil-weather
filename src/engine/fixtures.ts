import { DECK, card } from './cards';
import type { Card, PanelRank, Pocket, Rank, Suit } from './cards';
import { apply, createGame } from './game';
import type { GameState } from './game';
import { otherPlayer } from './map';

const suits: Record<string, Suit> = { h: 'hearts', d: 'diamonds', c: 'clubs', s: 'spades' };
const faces: Record<string, Rank> = { T: 10, J: 11, Q: 12, K: 13, A: 14 };

export function cards(notation: string): Card[] {
  return notation.split(' ').map(([rank, suit]) => card(faces[rank] ?? Number(rank) as Rank, suits[suit]));
}

export function pocket(notation: string): Pocket {
  const [first, second] = cards(notation);
  return [first, second];
}

export function ready(seed = 'fixture', north: PanelRank = 3, south: PanelRank = 13): GameState {
  return apply(apply(createGame(seed), { type: 'home', player: 'north', panel: north }), { type: 'home', player: 'south', panel: south });
}

/** Stack a first deal by specifying the only cards the game will reveal. */
export function deal(state: GameState, north: string, south: string, sky: string): GameState {
  const pockets = { north: pocket(north), south: pocket(south) };
  const lead = pockets[otherPlayer(state.dealer)];
  const follow = pockets[state.dealer];
  const prefix = [lead[0], follow[0], lead[1], follow[1], ...cards(sky)];
  if (new Set(prefix).size !== prefix.length) throw new Error('Duplicate fixture card');
  return apply({ ...state, deck: [...prefix, ...DECK.filter((card) => !prefix.includes(card))] }, { type: 'deal' });
}

export function checkDown(start: GameState): GameState {
  let state = start;
  while (state.phase.kind === 'betting') state = apply(state, { type: 'check', player: state.phase.player });
  return state;
}
