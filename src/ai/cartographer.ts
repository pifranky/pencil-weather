import { DECK } from '../engine/cards';
import type { Card, Pocket } from '../engine/cards';
import { activePlayer, handNumber, legalActions, visibleSky } from '../engine/game';
import type { Action, Betting, GameState } from '../engine/game';
import { adjacentRanks, otherPlayer, panelAt } from '../engine/map';
import type { Panel, Player } from '../engine/map';
import { pokerKey } from '../engine/poker';
import { Random, hashSeed } from '../engine/random';
import { landscapePoints, weatherKey } from '../engine/score';

const SAMPLES = 256;

interface Observation {
  readonly player: Player;
  readonly hand: Pocket;
  readonly sky: readonly (Card | null)[];
}

/** Samples the opposing pocket and all hidden sky positions without replacement. */
function estimateEquities(view: Observation, panels: readonly Panel[], random: Random): readonly number[] {
  const known = new Set([...view.hand, ...view.sky]);
  const pool = DECK.filter((card) => !known.has(card));
  const opponent = otherPlayer(view.player);
  const opposingHand: [Card, Card] = [pool[0], pool[1]];
  const yours = [...view.hand];
  const theirs = [...opposingHand];
  const unknownSlots: number[] = [];
  for (let index = 0; index < 5; index += 1) {
    const card = view.sky[index];
    if (card == null) unknownSlots.push(index + 2);
    else yours[index + 2] = theirs[index + 2] = card;
  }
  const bonuses = panels.map((panel) => landscapePoints(view.hand, panel, view.player).total);
  const wins = panels.map(() => 0);

  for (let sample = 0; sample < SAMPLES; sample += 1) {
    // A partial Fisher–Yates draw. Each trial starts from a permutation of the same pool.
    for (let index = 0; index < unknownSlots.length + 2; index += 1) {
      const swap = index + random.int(pool.length - index);
      [pool[index], pool[swap]] = [pool[swap], pool[index]];
    }
    opposingHand[0] = theirs[0] = pool[0];
    opposingHand[1] = theirs[1] = pool[1];
    for (const [index, slot] of unknownSlots.entries()) yours[slot] = theirs[slot] = pool[index + 2];

    const ourPoker = pokerKey(yours);
    const theirPoker = pokerKey(theirs);
    for (let index = 0; index < panels.length; index += 1) {
      const theirBonus = landscapePoints(opposingHand, panels[index], opponent).total;
      const lead = weatherKey(ourPoker, bonuses[index]) - weatherKey(theirPoker, theirBonus);
      wins[index] += lead > 0 ? 1 : lead === 0 ? 0.5 : 0;
    }
  }
  return wins.map((count) => count / SAMPLES);
}

function pickWager(actions: readonly Action[], size: number): Action | undefined {
  return [...actions].reverse().find((action) => 'amount' in action && action.amount <= size);
}

function bet(state: GameState, phase: Betting, equity: number, random: Random, actions: readonly Action[]): Action {
  if (phase.toCall > 0) {
    const stack = state.tokens[phase.player];
    const call = Math.min(phase.toCall, stack);
    const effectivePot = state.pot - (phase.toCall - call);
    const potOdds = call / (effectivePot + call);
    const risk = 0.04 + (call / Math.max(1, stack)) * 0.10;
    if (equity < potOdds + risk) return { type: 'fold', player: phase.player };
    if (equity > 0.73) {
      const raise = pickWager(actions, equity > 0.86 ? 3 : 2);
      if (raise) return raise;
    }
    return { type: 'call', player: phase.player };
  }

  const bluffChance = phase.street === 'Dusk' ? 0.12 : 0.20;
  const bluff = equity > 0.10 && equity < 0.42 && random.next() < bluffChance;
  if (equity > 0.58 || bluff) {
    let size = 1;
    if (bluff || equity > 0.67) size = 2;
    if (equity > 0.79 || (bluff && random.next() < 0.45)) size = 3;
    const wager = pickWager(actions, size);
    if (wager) return wager;
  }
  return { type: 'check', player: phase.player };
}

export function chooseAction(state: GameState): Action {
  const actions = legalActions(state);
  if (actions.length === 0) throw new RangeError('The game has no legal actions.');
  if (actions.length === 1) return actions[0];

  const player = activePlayer(state);
  if (!player) return actions[0];
  const phase = state.phase;
  const choices = actions.filter((action) => 'panel' in action);
  const panels = choices.map((action) => panelAt(state.panels, action.panel));
  const opponent = otherPlayer(player);

  if (phase.kind === 'home') {
    const influence = panels.map((panel) => adjacentRanks(panel.rank).length + Number(panel.terrain === 'spades') * 0.25);
    return choices[influence.indexOf(Math.max(...influence))];
  }

  if (phase.kind === 'weather') {
    const values = panels.map((panel) => {
      if (phase.choice === 'flood') {
        if (panel.owner === player) return panel.home ? 6 : 4;
        return panel.owner === opponent ? 0 : 2;
      }
      return Number(panel.owner === opponent) * 5 + Number(panel.river) * 4 + Number(panel.hearth) * 2;
    });
    return choices[values.indexOf(Math.max(...values))];
  }

  if (!state.hand) return actions[0];
  const view: Observation = { player, hand: state.hand.pockets[player], sky: visibleSky(state) };
  // Neither the game seed nor the unseen cards steer the simulations or the bluff roll.
  const signature = [player, ...view.hand, ...view.sky, phase.kind, handNumber(state), state.pot, state.tokens[player]].join('/');
  const random = new Random(hashSeed(signature));
  if (phase.kind === 'open-sky') {
    const equities = estimateEquities(view, panels, random);
    const values = panels.map((panel, index) => {
      const equity = equities[index];
      const gain = panel.owner === opponent ? 0.20 : panel.owner === null ? 0.10 : 0;
      const defense = panel.owner === player ? (1 - equity) * 0.10 : 0;
      const river = panel.river ? 0.08 * equity : 0;
      return equity * (1 + gain) + river - defense;
    });
    return choices[values.indexOf(Math.max(...values))];
  }
  if (phase.kind === 'betting' && state.hand.panel !== null) {
    const [equity] = estimateEquities(view, [panelAt(state.panels, state.hand.panel)], random);
    return bet(state, phase, equity, random, actions);
  }
  return actions[0];
}
