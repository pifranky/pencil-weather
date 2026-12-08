import { describe, expect, it } from 'vitest';
import { DECK } from '../engine/cards';
import { deal, ready } from '../engine/fixtures';
import { MAX_HANDS, TOTAL_TOKENS, apply, createGame, legalActions, sameAction, visibleSky } from '../engine/game';
import type { GameState } from '../engine/game';
import { changePanel, panelAt, panelCount } from '../engine/map';
import { chooseAction } from './cartographer';

describe('The Cartographer', () => {
  it('makes the same decision when all hidden information changes', () => {
    const base = ready('private', 3, 13);
    const state = deal({ ...base, dealer: 'north', panels: changePanel(base.panels, 7, { fog: true }) },
      '4h 3c', 'As Qs', '7s Js 4s 9d Kc');
    const hand = state.hand!;
    const [first, second, third, ...deck] = state.deck;
    const obscured: GameState = {
      ...state,
      seed: 'other hidden shuffle',
      randomState: state.randomState + 1,
      deck: [...deck.reverse(), ...hand.pockets.north, hand.sky[2]],
      hand: { ...hand, pockets: { north: [first, second], south: hand.pockets.south }, sky: [hand.sky[0], hand.sky[1], third] },
    };
    expect(visibleSky(state)).toEqual(visibleSky(obscured));
    expect(chooseAction(state)).toEqual(chooseAction(obscured));
  });

  it('finishes 200 seeded games with unique cards, conserved tokens and legal claims', { timeout: 60_000 }, () => {
    let folds = 0;
    let games = 0;
    for (let index = 0; index < 200; index += 1) {
      const seed = `cartographer-${index}`;
      let state = createGame(seed);
      let moves = 0;
      while (state.phase.kind !== 'finished') {
        const action = chooseAction(state);
        expect(legalActions(state).some((legal) => sameAction(legal, action)), seed).toBe(true);
        const homes = state.panels.filter((panel) => panel.home);
        state = apply(state, action);

        const hand = state.hand;
        const cards = hand ? [...state.deck, ...hand.pockets.north, ...hand.pockets.south, ...hand.sky] : [...state.deck];
        expect(cards.sort((a, b) => a - b), seed).toEqual(DECK);
        const balances = [state.tokens.north, state.tokens.south, state.pot, state.supply];
        expect(balances.every((amount) => Number.isInteger(amount) && amount >= 0), seed).toBe(true);
        expect(balances.reduce((sum, amount) => sum + amount, 0), seed).toBe(TOTAL_TOKENS);
        expect(state.history.length, seed).toBeLessThanOrEqual(MAX_HANDS);
        for (const home of homes) expect(panelAt(state.panels, home.rank), seed).toMatchObject({ owner: home.owner, home: true });
        if (hand?.panel != null) expect(panelAt(state.panels, hand.panel).home, seed).toBe(false);
        if (++moves > 260) throw new Error(`Too many moves for seed ${seed}`);
      }
      expect(state.history.length, seed).toBeGreaterThan(0);
      if (state.phase.outcome.reason === 'panels') expect(panelCount(state.panels, state.phase.outcome.winner!), seed).toBe(7);
      folds += state.history.filter((record) => record.weather.kind === 'fog').length;
      games += 1;
    }
    expect(games).toBe(200);
    expect(folds).toBeGreaterThan(0);
  });
});
