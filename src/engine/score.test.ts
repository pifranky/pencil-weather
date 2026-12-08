import { describe, expect, it } from 'vitest';
import { cards, pocket } from './fixtures';
import type { Panel } from './map';
import { HandValue } from './poker';
import { landscapePoints, scoreHand } from './score';

const marsh: Panel = {
  rank: 8, terrain: 'spades', owner: 'north', home: false, river: true, hearth: true, fog: false, frost: false,
};

describe('Weather Score', () => {
  it('counts terrain and River for each matching private card and Hearth for its owner', () => {
    const hand = pocket('9s 3s');
    expect(landscapePoints(hand, marsh, 'north')).toEqual({ terrain: 2, river: 2, hearth: 1, frost: 0, total: 5 });
    expect(landscapePoints(hand, marsh, 'south').total).toBe(4);
    expect(landscapePoints(hand, { ...marsh, owner: null }, 'north').hearth).toBe(0);
  });

  it('excludes sky cards from terrain and River', () => {
    const score = scoreHand(pocket('Ah Kd'), cards('2s 3s 4s 5s 6s'), marsh, 'south');
    expect(score.poker.category).toBe(HandValue.StraightFlush);
    expect(score.landscape).toEqual({ terrain: 0, river: 0, hearth: 0, frost: 0, total: 0 });
    expect(score.total).toBe(8);
  });

  it('removes every landscape bonus in Frost', () => {
    const score = scoreHand(pocket('9s 3s'), cards('2d 9c 5h Kd 7h'), { ...marsh, frost: true }, 'north');
    expect(score.landscape.frost).toBe(-5);
    expect(score.landscape.total).toBe(0);
    expect(score.total).toBe(HandValue.Pair);
  });

  it('awards a Weather Score tie by poker category and kickers', () => {
    const ground = { ...marsh, hearth: false };
    const sky = cards('9h 5h Ah 2d 7c');
    const pair = scoreHand(pocket('9s 3s'), sky, ground, 'north');
    const flush = scoreHand(pocket('Kh 4h'), sky, ground, 'south');
    expect(pair.total).toBe(5);
    expect(flush.total).toBe(5);
    expect(flush.key).toBeGreaterThan(pair.key);
    const board = cards('9d 9h 4d 2h 7c');
    expect(scoreHand(pocket('Ac Kc'), board, ground, 'north').key)
      .toBeGreaterThan(scoreHand(pocket('Qc Jc'), board, ground, 'south').key);
  });

  it('lets the landscape outrank the higher ordinary hand', () => {
    const sky = cards('9h 5h Ah 2d 7c');
    const pair = scoreHand(pocket('9s 3s'), sky, marsh, 'north');
    const flush = scoreHand(pocket('Kh 4h'), sky, marsh, 'south');
    expect(pair.poker.key).toBeLessThan(flush.poker.key);
    expect(pair.key).toBeGreaterThan(flush.key);
  });
});
