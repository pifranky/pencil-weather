import { describe, expect, it } from 'vitest';
import { DECK, SUITS } from './cards';
import type { PanelRank } from './cards';
import { cards, checkDown, deal, ready } from './fixtures';
import { MAX_HANDS, TOTAL_TOKENS, activePlayer, apply, createGame, legalActions, visibleSky } from './game';
import type { Action, GameState, HandRecord } from './game';
import { adjacentRanks, changePanel, dealTerrain, otherPlayer, panelAt, panelCount } from './map';
import type { Panel, Player } from './map';
import { Random, hashSeed } from './random';

const ordinarySky = '7s Jc 4s 9d Kc';
const flushSky = '7s Js 4s 9d Kc';
const rainbowSky = '7s 8s Js 2d Kc';
const sharedSky = '7c 8d 9c Ts Jh';

function ground(state: GameState, update: Partial<Panel> = {}, rank: PanelRank = 7): GameState {
  return { ...state, panels: changePanel(state.panels, rank, { terrain: 'diamonds', ...update }) };
}

function last(state: GameState): HandRecord {
  return state.history[state.history.length - 1];
}

function bet(state: GameState, amount: number): GameState {
  return apply(state, { type: 'bet', player: activePlayer(state)!, amount });
}

function call(state: GameState): GameState {
  return apply(state, { type: 'call', player: activePlayer(state)! });
}

function own(state: GameState, player: Player, ranks: readonly PanelRank[]): GameState {
  let panels = state.panels;
  for (const rank of ranks) panels = changePanel(panels, rank, { owner: player });
  return { ...state, panels };
}

function tokens(state: GameState, north: number, south: number): GameState {
  return { ...state, tokens: { north, south }, supply: TOTAL_TOKENS - north - south - state.pot };
}

describe('setup and dealing', () => {
  it('rejects any terrain deal with more than five of a suit and uses the first legal redraw', () => {
    expect(dealTerrain(DECK)).toBeNull();
    let seed = '';
    let expected = null;
    for (let index = 0; !expected; index += 1) {
      seed = `redraw-${index}`;
      const random = new Random(hashSeed(seed));
      if (dealTerrain(random.shuffle(DECK)) === null) expected = dealTerrain(random.shuffle(DECK));
    }
    const state = createGame(seed);
    expect(state.panels).toEqual(expected);
    for (const suit of SUITS) expect(state.panels.filter((panel) => panel.terrain === suit).length).toBeLessThanOrEqual(5);
    expect(createGame(seed)).toEqual(state);
    expect(new Set(state.deck).size).toBe(52);
  });

  it('lets North and then South pick their homes on separate rows', () => {
    const start = createGame('home');
    expect(legalActions(start)).toEqual([2, 3, 4, 5].map((panel) => ({ type: 'home', player: 'north', panel })));
    expect(() => apply(start, { type: 'home', player: 'north', panel: 6 })).toThrow(RangeError);
    const south = apply(start, { type: 'home', player: 'north', panel: 2 });
    expect(legalActions(south)).toEqual([10, 11, 12, 13].map((panel) => ({ type: 'home', player: 'south', panel })));
    const setup = apply(south, { type: 'home', player: 'south', panel: 10 });
    expect(setup.panels.filter((panel) => panel.home).map((panel) => [panel.rank, panel.owner])).toEqual([[2, 'north'], [10, 'south']]);
    expect(setup.tokens).toEqual({ north: 10, south: 10 });
    expect(setup.phase.kind).toBe('ready');
    expect(start.panels.every((panel) => panel.owner === null)).toBe(true);
  });

  it('harvests at most three tokens including the base harvest, then antes', () => {
    let state = ready();
    for (const rank of [2, 3, 4, 5] as const) state = ground(state, { owner: 'north', river: true }, rank);
    state = ground(state, { owner: 'south', river: true }, 13);
    state = deal(state, 'Ah Qh', '2h 3c', ordinarySky);
    expect(state.tokens).toEqual({ north: 12, south: 11 });
    expect(state.supply).toBe(TOTAL_TOKENS - 25);
    expect(state.pot).toBe(2);
  });

  it.each(['As', '3s'])('opens the sky on %s and lets the non-dealer choose on an ownership tie', (first) => {
    const state = deal({ ...ready(), dealer: 'north' }, 'Ah Qh', '2h 3c', `${first} Jc 4s 9d Kc`);
    expect(state.phase).toEqual({ kind: 'open-sky', player: 'south' });
    expect(visibleSky(state)).toEqual([...cards(`${first} Jc`), null]);
    expect(legalActions(state)).toHaveLength(10);
    expect(legalActions(state)).not.toContainEqual({ type: 'contest', player: 'south', panel: 3 });
    expect(legalActions(state)).not.toContainEqual({ type: 'contest', player: 'south', panel: 13 });
    const contested = apply(state, { type: 'contest', player: 'south', panel: 8 });
    expect(contested.hand?.panel).toBe(8);
    expect(visibleSky(contested)).toEqual(cards(`${first} Jc 4s`));
  });

  it('opens the sky to the player with fewer panels even when they are dealer', () => {
    const base = own({ ...ready(), dealer: 'south' }, 'north', [2, 4]);
    const state = deal(base, 'Ah Qh', '2h 3c', 'As Jc 4s 9d Kc');
    expect(activePlayer(state)).toBe('south');
    expect(() => apply(state, { type: 'contest', player: 'north', panel: 7 })).toThrow(RangeError);
    const locked = apply(state, { type: 'contest', player: 'south', panel: 7 });
    expect(activePlayer(locked)).toBe('north');
  });
});

describe('betting', () => {
  it('deals through all three streets, starting with the non-dealer on each', () => {
    let state = deal({ ...ready(), dealer: 'south' }, 'Ah Qh', '2h 3c', ordinarySky);
    for (const [index, street] of ['Forecast', 'Noon', 'Dusk'].entries()) {
      expect(state.hand?.sky).toHaveLength(3 + index);
      expect(state.phase).toMatchObject({ kind: 'betting', player: 'north', street, raises: 0 });
      state = apply(state, { type: 'check', player: 'north' });
      expect(activePlayer(state)).toBe('south');
      state = apply(state, { type: 'check', player: 'south' });
    }
    expect(last(state).scores).not.toBeNull();
    state = apply(state, { type: 'deal' });
    expect(state.dealer).toBe('north');
  });

  it('allows two raises per street and resets the count on a call', () => {
    let state = deal({ ...ready(), dealer: 'south' }, 'Ah Qh', '2h 3c', ordinarySky);
    state = bet(state, 3);
    state = apply(state, { type: 'raise', player: 'south', amount: 3 });
    state = apply(state, { type: 'raise', player: 'north', amount: 1 });
    expect(legalActions(state).map((action) => action.type)).toEqual(['fold', 'call']);
    expect(() => apply(state, { type: 'raise', player: 'south', amount: 1 })).toThrow(RangeError);
    expect(state.pot).toBe(15);
    state = call(state);
    expect(state.phase).toMatchObject({ street: 'Noon', player: 'north', raises: 0, toCall: 0 });
    expect(state.pot).toBe(16);
    expect(state.tokens).toEqual({ north: 3, south: 3 });
  });

  it('caps Frost bets at one and disallows raises in every street', () => {
    let state = deal(ground(ready(), { frost: true }), 'Ah Qh', '2h 3c', ordinarySky);
    for (const street of ['Forecast', 'Noon', 'Dusk']) {
      expect(state.phase).toMatchObject({ street });
      expect(legalActions(state).filter((action) => 'amount' in action).map((action) => action.amount)).toEqual([1]);
      state = bet(state, 1);
      expect(legalActions(state).map((action) => action.type)).toEqual(['fold', 'call']);
      state = call(state);
    }
    expect(panelAt(state.panels, 7).frost).toBe(false);
  });

  it('refunds an overmatched bet, then deals to showdown after a short call', () => {
    const base = tokens({ ...ground(ready()), dealer: 'south' }, 10, 1);
    let state = deal(base, '2h 3c', 'As Qs', flushSky);
    state = bet(state, 3);
    expect(legalActions(state).map((action) => action.type)).toEqual(['fold', 'call']);
    state = call(state);
    expect(state.hand?.sky).toHaveLength(5);
    expect(last(state)).toMatchObject({ pot: 4, winner: 'south' });
    expect(state.tokens).toEqual({ north: 9, south: 4 });
    expect(state.phase.kind).toBe('review');
  });

  it('keeps the fold and call options when the bettor wagers their full stack', () => {
    const base = tokens({ ...ready(), dealer: 'south' }, 2, 10);
    let state = deal(base, 'Ah Qh', '2h 3c', ordinarySky);
    expect(legalActions(state).filter((action) => 'amount' in action).map((action) => action.amount)).toEqual([1, 2]);
    state = bet(state, 2);
    expect(state.tokens.north).toBe(0);
    expect(legalActions(state).map((action) => action.type)).toEqual(['fold', 'call']);
    state = call(state);
    expect(last(state).pot).toBe(6);
    expect(state.hand?.sky).toHaveLength(5);
  });
});

describe('claim, split and weather', () => {
  it('claims by fold and leaves Fog with the private cards unrevealed', () => {
    let state = deal({ ...ground(ready(), { owner: 'south' }), dealer: 'south' }, 'Ah Qh', '2h 3c', ordinarySky);
    state = apply(bet(state, 1), { type: 'fold', player: 'south' });
    expect(last(state)).toMatchObject({ winner: 'north', scores: null, weather: { kind: 'fog' } });
    expect(panelAt(state.panels, 7)).toMatchObject({ owner: 'north', fog: true });
    expect(state.tokens).toEqual({ north: 12, south: 10 });
  });

  it('hides only the third sky card until showdown and spends Fog on its next use', () => {
    const base = ground(ready(), { fog: true });
    let state = deal(base, 'Ah Qh', '2h 3c', ordinarySky);
    expect(visibleSky(state)).toEqual([...cards('7s Jc'), null]);
    state = call(bet(state, 1));
    expect(visibleSky(state)).toEqual([...cards('7s Jc'), null, ...cards('9d')]);
    state = call(bet(state, 1));
    expect(visibleSky(state)).toEqual([...cards('7s Jc'), null, ...cards('9d Kc')]);
    state = checkDown(state);
    expect(visibleSky(state)).toEqual(cards(ordinarySky));
    expect(last(state).weather.kind).toBe('clear');
    expect(panelAt(state.panels, 7).fog).toBe(false);
  });

  it('keeps the third sky card hidden on a fold in Fog and draws new Fog after spending the old mark', () => {
    let state = deal(ground(ready(), { fog: true, frost: true }), 'Ah Qh', '2h 3c', ordinarySky);
    state = bet(state, 1);
    state = apply(state, { type: 'fold', player: activePlayer(state)! });
    expect(visibleSky(state)[2]).toBeNull();
    expect(panelAt(state.panels, 7)).toMatchObject({ fog: true, frost: false });
  });

  it('splits an odd pot, spends old marks and carries one token into the next ante', () => {
    const base = ground(ready(), { owner: 'south', river: true, hearth: true, fog: true, frost: true });
    let state = checkDown(deal({ ...base, pot: 1, supply: base.supply - 1 }, 'Ah 2h', 'Kd 3d', sharedSky));
    expect(last(state)).toMatchObject({ winner: null, pot: 3, weather: { kind: 'split' } });
    expect(state.pot).toBe(1);
    expect(state.tokens).toEqual({ north: 11, south: 12 });
    expect(panelAt(state.panels, 7)).toMatchObject({ owner: 'south', river: true, hearth: true, fog: false, frost: false });
    state = apply(state, { type: 'deal' });
    expect(state.pot).toBe(3);
  });

  it('turns a flush into a River', () => {
    const state = checkDown(deal(ground(ready()), 'As Qs', '2h 3c', flushSky));
    expect(last(state)).toMatchObject({ winner: 'north', weather: { kind: 'river' } });
    expect(panelAt(state.panels, 7)).toMatchObject({ owner: 'north', river: true });
  });

  it('offers flood choices on adjacent dry panels including homes', () => {
    let base = ground(ready(), { river: true });
    base = ground(base, { river: true }, 6);
    base = ground(base, { river: true }, 8);
    let state = checkDown(deal(base, 'As Qs', '2h 3c', flushSky));
    expect(state.phase).toEqual({ kind: 'weather', player: 'north', choice: 'flood' });
    expect(legalActions(state).map((action) => 'panel' in action && action.panel)).toEqual([3, 11]);
    state = apply(state, { type: 'flood', player: 'north', panel: 3 });
    expect(state.phase.kind).toBe('review');
    expect(last(state).weather).toEqual({ kind: 'flood', target: 3 });
    expect(panelAt(state.panels, 3)).toMatchObject({ river: true, home: true, owner: 'north' });
  });

  it('resolves a flood with full banks without waiting for a choice', () => {
    let base = ground(ready(), { river: true });
    for (const rank of adjacentRanks(7)) base = ground(base, { river: true }, rank);
    const state = checkDown(deal(base, 'As Qs', '2h 3c', flushSky));
    expect(state.phase.kind).toBe('review');
    expect(last(state).weather).toEqual({ kind: 'flood', target: null });
    expect(state.panels.filter((panel) => panel.river)).toHaveLength(5);
  });

  it('sweeps Fog and Frost with Wind only across shared edges', () => {
    let base = ground(ready(), { fog: true, frost: true });
    for (const rank of [2, ...adjacentRanks(7)] as const) {
      base = ground(base, { fog: true, frost: true, hearth: true, river: true }, rank);
    }
    const state = checkDown(deal(base, '6h 5c', 'Kh 3d', '7s 8h 9c Qd 2h'));
    expect(last(state).weather.kind).toBe('wind');
    for (const rank of adjacentRanks(7)) expect(panelAt(state.panels, rank)).toMatchObject({ fog: false, frost: false, hearth: true, river: true });
    expect(panelAt(state.panels, 7)).toMatchObject({ fog: false, frost: false });
    expect(panelAt(state.panels, 2)).toMatchObject({ fog: true, frost: true });
  });

  it('puts Frost on a panel won with trips', () => {
    const state = checkDown(deal(ground(ready()), '7c 7h', '2h 3c', ordinarySky));
    expect(last(state).weather.kind).toBe('frost');
    expect(panelAt(state.panels, 7).frost).toBe(true);
  });

  it('establishes a Hearth with a full house', () => {
    const state = checkDown(deal(ground(ready()), '7c 7h', '2h 3c', '7s Jc 4s Jd Kc'));
    expect(last(state).weather.kind).toBe('hearth');
    expect(panelAt(state.panels, 7)).toMatchObject({ hearth: true, owner: 'north' });
  });

  it('uplifts to Hills with quads and erases only the River', () => {
    const base = ground(ready(), { terrain: 'hearts', river: true, hearth: true });
    const state = checkDown(deal(base, '7c 7h', '2h 3c', '7s Jc 4s 7d Kc'));
    expect(last(state).weather.kind).toBe('uplift');
    expect(panelAt(state.panels, 7)).toMatchObject({ terrain: 'diamonds', river: false, hearth: true });
  });

  it('lets a straight flush take an extra non-home panel and win at seven', () => {
    let base = own(ground(ready()), 'north', [2, 4, 5, 6]);
    base = own(base, 'south', [8]);
    let state = checkDown(deal(base, '9s Ts', '2h 3c', rainbowSky));
    expect(state.phase).toEqual({ kind: 'weather', player: 'north', choice: 'rainbow' });
    expect(legalActions(state)).not.toContainEqual({ type: 'rainbow', player: 'north', panel: 7 });
    expect(legalActions(state)).not.toContainEqual({ type: 'rainbow', player: 'north', panel: 13 });
    state = apply(state, { type: 'rainbow', player: 'north', panel: 8 });
    expect(last(state).weather).toEqual({ kind: 'rainbow', target: 8 });
    expect(panelCount(state.panels, 'north')).toBe(7);
    expect(state.phase).toEqual({ kind: 'finished', outcome: { winner: 'north', reason: 'panels' } });
  });
});

describe('winning', () => {
  it('ends on the seventh claim even if the weather has a follow-up choice', () => {
    const base = own(ground(ready()), 'north', [2, 4, 5, 6, 8]);
    const state = checkDown(deal(base, '9s Ts', '2h 3c', rainbowSky));
    expect(state.phase).toEqual({ kind: 'finished', outcome: { winner: 'north', reason: 'panels' } });
    expect(panelCount(state.panels, 'north')).toBe(7);
    expect(legalActions(state)).toEqual([]);
  });

  it('loses at the ante if the harvest leaves a player without a token', () => {
    const base = { ...ready(), supply: 0, tokens: { north: 0, south: TOTAL_TOKENS } };
    const state = apply(base, { type: 'deal' });
    expect(state.phase).toEqual({ kind: 'finished', outcome: { winner: 'south', reason: 'ante' } });
    expect(state.pot).toBe(0);
    expect(state.hand).toBeNull();
  });

  it.each([
    [[2, 4] as const, [10] as const, 5, 20, 'north'],
    [[2] as const, [10] as const, 5, 20, 'south'],
    [[2] as const, [10] as const, 5, 5, null],
  ] as const)('settles hand thirteen by panels, tokens, then a shared map', (north, south, northTokens, southTokens, winner) => {
    let state = deal(ground(ready(), { frost: true }), 'Ah 2h', 'Kd 3d', sharedSky);
    state = tokens(own(own(state, 'north', north), 'south', south), northTokens, southTokens);
    const history: HandRecord[] = Array.from({ length: MAX_HANDS - 1 }, (_, index) => ({
      number: index + 1, ground: panelAt(state.panels, 7), winner: null, scores: null, pot: 2, weather: { kind: 'split' },
    }));
    state = checkDown({ ...state, history });
    expect(state.history).toHaveLength(MAX_HANDS);
    expect(state.phase).toEqual({ kind: 'finished', outcome: { reason: 'year', winner } });
    expect(legalActions(state)).toEqual([]);
  });

  it('scoring and transitions leave their source state intact', () => {
    const state = deal(ground(ready()), 'Ah Qh', '2h 3c', ordinarySky);
    const serialized = JSON.stringify(state);
    const action: Action = { type: 'bet', amount: 2, player: otherPlayer(state.dealer) };
    expect(apply(state, action)).toEqual(apply(JSON.parse(serialized) as GameState, action));
    expect(JSON.stringify(state)).toBe(serialized);
  });
});
