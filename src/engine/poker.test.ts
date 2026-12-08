import { describe, expect, it } from 'vitest';
import { DECK, rankOf } from './cards';
import { cards } from './fixtures';
import { HandValue, evaluatePoker, pokerKey } from './poker';
import { Random, hashSeed } from './random';

describe('best five of seven', () => {
  it.each([
    [HandValue.HighCard, 'As Kd 9c 8s 4h 3d 2c', [14, 13, 9, 8, 4]],
    [HandValue.Pair, 'As Ad Kc 8s 4h 3d 2c', [14, 13, 8, 4]],
    [HandValue.TwoPair, 'As Ad Kc Ks 4h 4d 2c', [14, 13, 4]],
    [HandValue.Trips, 'As Ad Ac 8s 4h 3d 2c', [14, 8, 4]],
    [HandValue.Straight, 'As Kd Qc Js Th 3d 2c', [14]],
    [HandValue.Flush, 'As Ks 9s 8s 4s 3s 2c', [14, 13, 9, 8, 4]],
    [HandValue.FullHouse, 'As Ad Ac Ks Kh Kd 2c', [14, 13]],
    [HandValue.Quads, 'As Ad Ac Ah Kh Kd 2c', [14, 13]],
    [HandValue.StraightFlush, 'As Ks Qs Js Ts 3s 2c', [14]],
  ] as const)('ranks category %i and selects its five cards', (category, notation, kickers) => {
    const seven = cards(notation);
    const result = evaluatePoker(seven);
    expect(result.category).toBe(category);
    expect(result.kickers).toEqual(kickers);
    expect(new Set(result.best).size).toBe(5);
    expect(result.best.every((card) => seven.includes(card))).toBe(true);
    expect(pokerKey(result.best)).toBe(result.key);
  });

  it('treats the wheel as five high in straights and straight flushes', () => {
    const wheel = evaluatePoker(cards('As 2d 3c 4s 5h 9d Tc'));
    expect(wheel.category).toBe(HandValue.Straight);
    expect(wheel.kickers).toEqual([5]);
    expect(wheel.best.map(rankOf)).toEqual([5, 4, 3, 2, 14]);
    expect(wheel.key).toBeLessThan(pokerKey(cards('2d 3c 4s 5h 6d 9d Tc')));
    const suited = evaluatePoker(cards('As 2s 3s 4s 5s 9d Tc'));
    expect(suited.category).toBe(HandValue.StraightFlush);
    expect(suited.kickers).toEqual([5]);
    expect(suited.key).toBeLessThan(pokerKey(cards('2s 3s 4s 5s 6s 9d Tc')));
  });

  it.each([
    ['As Ad Kc 8s 5h 3d 2c', 'Ah Ac Kd 8d 4h 3c 2s'],
    ['As Ad Kc Ks 5h 4d 2c', 'Ah Ac Kd Kh 4h 3c 2s'],
    ['As Ad Ac 8s 5h 3d 2c', 'As Ad Ac 8c 4h 3c 2s'],
    ['As Ks 9s 8s 5s 3s 2c', 'Ah Kh 9h 8h 4h 3c 2s'],
    ['As Ad Ac Ks Kh 4d 2c', 'As Ad Ac Qs Qh 4c 2s'],
    ['As Ad Ac Ah Kh 4d 2c', 'As Ad Ac Ah Qh 4c 2s'],
  ])('orders tied categories by all relevant kickers', (higher, lower) => {
    expect(pokerKey(cards(higher))).toBeGreaterThan(pokerKey(cards(lower)));
  });

  it('ties equal poker ranks across suits', () => {
    expect(pokerKey(cards('As Ad Kc Ks 4h 3d 2c'))).toBe(pokerKey(cards('Ah Ac Kd Kh 4s 3c 2s')));
  });

  it('agrees with each five-card subset on shuffled seven-card deals', () => {
    const random = new Random(hashSeed('subsets'));
    for (let sample = 0; sample < 250; sample += 1) {
      const seven = random.shuffle(DECK).slice(0, 7);
      let best = 0;
      for (let first = 0; first < 6; first += 1) {
        for (let second = first + 1; second < 7; second += 1) {
          best = Math.max(best, pokerKey(seven.filter((_, index) => index !== first && index !== second)));
        }
      }
      expect(pokerKey(seven)).toBe(best);
    }
  });
});
