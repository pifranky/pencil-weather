import { DECK, rankOf } from './cards';
import type { Card, PanelRank, Pocket } from './cards';
import { PLAYERS, changePanel, dealTerrain, homesFor, otherPlayer, panelAt, panelCount } from './map';
import type { Panel, Player, Seats } from './map';
import { Random, hashSeed } from './random';
import { scoreHand } from './score';
import type { WeatherScore } from './score';
import { applyWeather, spendWeather, weatherTargets } from './weather';
import type { WeatherChoice, WeatherEvent } from './weather';

export const MAX_HANDS = 13;
export const WINNING_PANELS = 7;
export const HARVEST_CAP = 3;
export const STARTING_TOKENS = 10;
export const TOTAL_TOKENS = PLAYERS.length * (STARTING_TOKENS + MAX_HANDS * HARVEST_CAP);

export const STREETS = ['Forecast', 'Noon', 'Dusk'] as const;
export type Street = (typeof STREETS)[number];

export interface Betting {
  readonly kind: 'betting';
  readonly player: Player;
  readonly street: Street;
  readonly toCall: number;
  readonly checked: boolean;
  readonly raises: number;
}

export interface Outcome {
  readonly winner: Player | null;
  readonly reason: 'panels' | 'ante' | 'year';
}

export type Phase =
  | { readonly kind: 'home' | 'open-sky'; readonly player: Player }
  | { readonly kind: 'ready' | 'review' }
  | Betting
  | { readonly kind: 'weather'; readonly player: Player; readonly choice: WeatherChoice }
  | { readonly kind: 'finished'; readonly outcome: Outcome };

export interface Hand {
  readonly pockets: Seats<Pocket>;
  readonly sky: readonly Card[];
  readonly panel: PanelRank | null;
  readonly fogged: boolean;
}

export interface HandRecord {
  readonly number: number;
  readonly ground: Panel;
  readonly winner: Player | null;
  readonly scores: Seats<WeatherScore> | null;
  readonly pot: number;
  readonly weather: WeatherEvent;
}

export interface GameState {
  readonly seed: string;
  readonly randomState: number;
  readonly panels: readonly Panel[];
  readonly tokens: Seats<number>;
  readonly supply: number;
  readonly pot: number;
  readonly dealer: Player;
  readonly deck: readonly Card[];
  readonly hand: Hand | null;
  readonly phase: Phase;
  readonly history: readonly HandRecord[];
}

export type Action =
  | { readonly type: 'deal' }
  | { readonly type: 'home' | 'contest' | WeatherChoice; readonly player: Player; readonly panel: PanelRank }
  | { readonly type: 'check' | 'call' | 'fold'; readonly player: Player }
  | { readonly type: 'bet' | 'raise'; readonly player: Player; readonly amount: number };

export function createGame(seed: string): GameState {
  const random = new Random(hashSeed(seed));
  let panels = dealTerrain(random.shuffle(DECK));
  while (panels === null) panels = dealTerrain(random.shuffle(DECK));
  const deck = random.shuffle(DECK);
  const dealer = PLAYERS[random.int(2)];
  return {
    seed, randomState: random.state, panels, deck,
    tokens: { north: 0, south: 0 }, supply: TOTAL_TOKENS, pot: 0,
    dealer, hand: null, phase: { kind: 'home', player: 'north' }, history: [],
  };
}

export function activePlayer(state: GameState): Player | null {
  return 'player' in state.phase ? state.phase.player : null;
}

export function handNumber(state: GameState): number {
  const active = state.phase.kind === 'open-sky' || state.phase.kind === 'betting';
  return state.history.length + Number(active);
}

export function openSkyPicker(state: GameState): Player {
  const north = panelCount(state.panels, 'north');
  const south = panelCount(state.panels, 'south');
  if (north === south) return otherPlayer(state.dealer);
  return north < south ? 'north' : 'south';
}

export function harvestFor(panels: readonly Panel[], player: Player): number {
  const rivers = panels.filter((panel) => panel.owner === player && panel.river).length;
  return Math.min(1 + rivers, HARVEST_CAP);
}

function currentHand(state: GameState): Hand {
  if (!state.hand) throw new Error('A hand must be in progress.');
  return state.hand;
}

function contestedRank(state: GameState): PanelRank {
  const rank = currentHand(state).panel;
  if (rank === null) throw new Error('Choose a panel for the open sky first.');
  return rank;
}

export function legalActions(state: GameState): readonly Action[] {
  const phase = state.phase;
  switch (phase.kind) {
    case 'home':
      return homesFor(phase.player).map((panel) => ({ type: 'home', player: phase.player, panel }));
    case 'open-sky':
      return state.panels.filter((panel) => !panel.home)
        .map((panel) => ({ type: 'contest', player: phase.player, panel: panel.rank }));
    case 'weather':
      return weatherTargets(state.panels, contestedRank(state), phase.player, phase.choice)
        .map((panel) => ({ type: phase.choice, player: phase.player, panel }));
    case 'ready':
    case 'review':
      return [{ type: 'deal' }];
    case 'finished':
      return [];
    case 'betting': {
      const { player, toCall, raises } = phase;
      const stack = state.tokens[player];
      const frost = panelAt(state.panels, contestedRank(state)).frost;
      const liveOpponent = state.tokens[otherPlayer(player)] > 0;
      const actions: Action[] = toCall > 0 ? [{ type: 'fold', player }, { type: 'call', player }] : [{ type: 'check', player }];
      const mayRaise = toCall > 0 && !frost && raises < 2;
      if (liveOpponent && (toCall === 0 || mayRaise)) {
        const limit = Math.min(frost ? 1 : 3, stack - toCall);
        for (let amount = 1; amount <= limit; amount += 1) {
          actions.push({ type: toCall > 0 ? 'raise' : 'bet', player, amount });
        }
      }
      return actions;
    }
  }
}

export function sameAction(first: Action, second: Action): boolean {
  if (first.type !== second.type) return false;
  if ('player' in first && (!('player' in second) || first.player !== second.player)) return false;
  if ('panel' in first) return 'panel' in second && first.panel === second.panel;
  if ('amount' in first) return 'amount' in second && first.amount === second.amount;
  return true;
}

function finish(state: GameState, winner: Player | null, reason: Outcome['reason']): GameState {
  return { ...state, phase: { kind: 'finished', outcome: { winner, reason } } };
}

function afterHand(state: GameState, winner: Player | null): GameState {
  if (winner && panelCount(state.panels, winner) >= WINNING_PANELS) return finish(state, winner, 'panels');
  if (state.history.length === MAX_HANDS) {
    const panelLead = panelCount(state.panels, 'north') - panelCount(state.panels, 'south');
    const lead = panelLead || state.tokens.north - state.tokens.south;
    return finish(state, lead === 0 ? null : lead > 0 ? 'north' : 'south', 'year');
  }
  return { ...state, phase: { kind: 'review' } };
}

function resolveHand(state: GameState, folded?: Player): GameState {
  const hand = currentHand(state);
  const rank = contestedRank(state);
  const ground = panelAt(state.panels, rank);
  let scores: HandRecord['scores'] = null;
  let winner: Player | null;
  if (folded) {
    winner = otherPlayer(folded);
  } else {
    scores = {
      north: scoreHand(hand.pockets.north, hand.sky, ground, 'north'),
      south: scoreHand(hand.pockets.south, hand.sky, ground, 'south'),
    };
    const lead = scores.north.key - scores.south.key;
    winner = lead === 0 ? null : lead > 0 ? 'north' : 'south';
  }

  let panels = spendWeather(state.panels, rank);
  const tokens = { ...state.tokens };
  let event: WeatherEvent = { kind: 'split' };
  let pot = 0;
  if (winner) {
    tokens[winner] += state.pot;
    panels = changePanel(panels, rank, { owner: winner });
    const weather = applyWeather(panels, rank, scores ? scores[winner].poker.category : null);
    panels = weather.panels;
    event = weather.event;
  } else {
    const share = Math.floor(state.pot / 2);
    tokens.north += share;
    tokens.south += share;
    pot = state.pot % 2;
  }

  const record: HandRecord = { number: state.history.length + 1, ground, winner, scores, pot: state.pot, weather: event };
  const settled: GameState = { ...state, panels, tokens, pot, history: [...state.history, record] };
  if (winner && panelCount(panels, winner) < WINNING_PANELS
    && (event.kind === 'flood' || event.kind === 'rainbow')
    && weatherTargets(panels, rank, winner, event.kind).length > 0) {
    return { ...settled, phase: { kind: 'weather', player: winner, choice: event.kind } };
  }
  return afterHand(settled, winner);
}

function revealSky(state: GameState, total: number): GameState {
  const hand = currentHand(state);
  const count = total - hand.sky.length;
  return {
    ...state, deck: state.deck.slice(count),
    hand: { ...hand, sky: [...hand.sky, ...state.deck.slice(0, count)] },
  };
}

function startBetting(state: GameState, street: Street): GameState {
  if (PLAYERS.some((player) => state.tokens[player] === 0)) return resolveHand(revealSky(state, 5));
  return { ...state, phase: { kind: 'betting', player: otherPlayer(state.dealer), street, checked: false, toCall: 0, raises: 0 } };
}

function lockPanel(state: GameState, rank: PanelRank): GameState {
  const panel = panelAt(state.panels, rank);
  return startBetting({ ...state, hand: { ...currentHand(state), panel: rank, fogged: panel.fog } }, 'Forecast');
}

function dealHand(state: GameState): GameState {
  const dealer = state.history.length === 0 ? state.dealer : otherPlayer(state.dealer);
  const first = otherPlayer(dealer);
  const order = [first, dealer];
  const tokens = { ...state.tokens };
  const harvest = { north: harvestFor(state.panels, 'north'), south: harvestFor(state.panels, 'south') };
  let supply = state.supply;
  // Fund both base harvests first if the supply is short.
  for (let token = 1; token <= HARVEST_CAP; token += 1) {
    for (const player of order) {
      if (supply > 0 && token <= harvest[player]) {
        tokens[player] += 1;
        supply -= 1;
      }
    }
  }
  if (tokens.north < 1 || tokens.south < 1) {
    const winner = tokens.north === tokens.south ? null : tokens.north > 0 ? 'north' : 'south';
    return finish({ ...state, tokens, supply }, winner, 'ante');
  }

  tokens.north -= 1;
  tokens.south -= 1;
  const random = new Random(state.randomState);
  const deck = state.history.length === 0 ? state.deck : random.shuffle(DECK);
  const leading: Pocket = [deck[0], deck[2]];
  const trailing: Pocket = [deck[1], deck[3]];
  const pockets = first === 'north' ? { north: leading, south: trailing } : { north: trailing, south: leading };
  const sky = deck.slice(4, 7);
  const next: GameState = {
    ...state, tokens, supply, dealer, deck: deck.slice(7), randomState: random.state, pot: state.pot + 2,
    hand: { pockets, sky, panel: null, fogged: false },
  };
  const rank = rankOf(sky[0]);
  if (rank === 14 || panelAt(state.panels, rank).home) {
    return { ...next, phase: { kind: 'open-sky', player: openSkyPicker(next) } };
  }
  return lockPanel(next, rank);
}

function nextStreet(state: GameState, street: Street): GameState {
  if (street === 'Dusk') return resolveHand(state);
  if (street === 'Noon') return startBetting(revealSky(state, 5), 'Dusk');
  return startBetting(revealSky(state, 4), 'Noon');
}

export function apply(state: GameState, action: Action): GameState {
  if (!legalActions(state).some((legal) => sameAction(legal, action))) {
    throw new RangeError(`Illegal action: ${action.type}`);
  }

  switch (action.type) {
    case 'home': {
      const panels = changePanel(state.panels, action.panel, { owner: action.player, home: true });
      if (action.player === 'north') return { ...state, panels, phase: { kind: 'home', player: 'south' } };
      return {
        ...state, panels, phase: { kind: 'ready' },
        tokens: { north: STARTING_TOKENS, south: STARTING_TOKENS }, supply: state.supply - 2 * STARTING_TOKENS,
      };
    }
    case 'deal':
      return dealHand(state);
    case 'contest':
      return lockPanel(state, action.panel);
    case 'flood':
    case 'rainbow': {
      const panels = changePanel(state.panels, action.panel, action.type === 'flood' ? { river: true } : { owner: action.player });
      const record = state.history[state.history.length - 1];
      const weather = { kind: action.type, target: action.panel };
      const history = [...state.history.slice(0, -1), { ...record, weather }];
      return afterHand({ ...state, panels, history }, action.player);
    }
    case 'fold':
      return resolveHand(state, action.player);
    case 'check':
    case 'call':
    case 'bet':
    case 'raise':
      return betAction(state, action);
  }
}

function betAction(state: GameState, action: Extract<Action, { type: 'check' | 'call' | 'bet' | 'raise' | 'fold' }>): GameState {
  const phase = state.phase;
  if (phase.kind !== 'betting') throw new Error('No betting round in progress.');
  const player = action.player;
  const opponent = otherPlayer(player);
  if (action.type === 'check') {
    if (phase.checked) return nextStreet(state, phase.street);
    return { ...state, phase: { ...phase, player: opponent, checked: true } };
  }
  if (action.type === 'call') {
    const paid = Math.min(phase.toCall, state.tokens[player]);
    const excess = phase.toCall - paid;
    const tokens = { ...state.tokens, [player]: state.tokens[player] - paid, [opponent]: state.tokens[opponent] + excess };
    return nextStreet({ ...state, tokens, pot: state.pot + paid - excess }, phase.street);
  }
  if (action.type !== 'bet' && action.type !== 'raise') throw new Error('Expected a wager.');
  const cost = phase.toCall + action.amount;
  return {
    ...state, pot: state.pot + cost, tokens: { ...state.tokens, [player]: state.tokens[player] - cost },
    phase: { ...phase, player: opponent, toCall: action.amount, raises: phase.raises + Number(action.type === 'raise') },
  };
}

/** The public sky as seen at the table. The third card stays covered during an open-sky choice. */
export function visibleSky(state: GameState): readonly (Card | null)[] {
  if (!state.hand) return [];
  const reveal = state.phase.kind !== 'open-sky' && state.phase.kind !== 'betting' && Boolean(state.history.at(-1)?.scores);
  const covered = !reveal && (state.hand.fogged || state.phase.kind === 'open-sky');
  return state.hand.sky.map((card, index) => covered && index === 2 ? null : card);
}
